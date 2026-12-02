const express = require('express');
const fs = require('fs');
// API Key などの環境変数は .env.local から読み込む
require('dotenv').config({ path: '.env.local' });

const app = express();
const PORT = process.env.PORT || 8080;

app.use(express.json());
app.use(express.static('public'));

const MODEL = 'gpt-6-luna';
const OPENAI_API_ENDPOINT = 'https://api.openai.com/v1/chat/completions';

// 入力された気分と条件に合わせた東京都内の飲食店候補を生成します。
app.post('/api/restaurants', async (req, res) => {
    try {
        const { mood, genre, budget, area, scene } = req.body || {};
        const excludeNames = req.body?.excludeNames ?? [];
        const normalizedMood = typeof mood === 'string' ? mood.trim() : '';
        if (!normalizedMood || normalizedMood.length > 240) {
            return res.status(400).json({ error: '気分は1〜240文字で入力してください。' });
        }
        if (!Array.isArray(excludeNames)
            || excludeNames.length > 30
            || excludeNames.some((name) => typeof name !== 'string' || !name.trim() || name.length > 120)) {
            return res.status(400).json({ error: '候補の指定が正しくありません。最初からやり直してください。' });
        }
        const choices = {
            genre: ['和食', 'ラーメン・麺', '肉料理', '寿司・海鮮', 'アジア・エスニック', 'おまかせ'],
            budget: ['1,500円くらいまで', '1,500〜3,000円', '3,000〜5,000円', '予算は気にしない'],
            area: ['新宿・中野', '渋谷・原宿', '東京・銀座', '上野・浅草', '池袋', 'エリアはおまかせ'],
            scene: ['ひとりで', '友達と', 'デートで', '家族と'],
        };
        const answers = { mood: normalizedMood, genre, budget, area, scene };
        for (const [key, allowed] of Object.entries(choices)) {
            if (!allowed.includes(answers[key])) {
                return res.status(400).json({ error: '診断の回答が正しくありません。最初からやり直してください。' });
            }
        }
        const uniqueExcludedNames = [...new Set(excludeNames.map((name) => name.trim()))];
        const restaurantPrompt = fs.readFileSync('prompt-restaurants.md', 'utf8');
        const finalPrompt = fillTemplate(restaurantPrompt, {
            ...answers,
            excludeNames: uniqueExcludedNames.length ? uniqueExcludedNames.join('\n') : 'なし',
        });

        const result = await callOpenAI(finalPrompt);
        const validRecommendations = Array.isArray(result)
            && result.length === 3
            && result.every((restaurant) => restaurant && ['name', 'area', 'genre', 'budget', 'reason', 'tryThis']
                .every((key) => typeof restaurant[key] === 'string'));
        if (!validRecommendations) {
            throw new Error('The generated restaurant recommendations did not match the required JSON structure.');
        }

        res.json({ title: '今日の気分ごはん', data: result });
    } catch (error) {
        console.error('Restaurant API Error:', error);
        res.status(500).json({ error: 'おすすめを作れませんでした。少し待ってからもう一度お試しください。' });
    }
});

// プロンプト内の ${key} を values の値で置換する
function fillTemplate(template, variables) {
    return template.replace(/\$\{(\w+)\}/g, (match, key) => {
        return Object.prototype.hasOwnProperty.call(variables, key)
            ? String(variables[key])
            : match; // 対応する値がなければそのまま残す
    });
}

async function callOpenAI(prompt) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
        throw new Error('OPENAI_API_KEY environment variable is not set');
    }

    const response = await fetch(OPENAI_API_ENDPOINT, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
            model: MODEL,
            messages: [
                { role: 'system', content: prompt }
            ],
            max_completion_tokens: 4000,
            response_format: { type: "json_object" }
        })
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error?.message || 'OpenAI API error');
    }

    const data = await response.json();
    const responseText = data.choices[0].message.content;
    return extractArray(responseText);
}

// LLM が返した JSON 文字列をパースし、最初に見つかった配列を取り出す
function extractArray(responseText) {
    let parsedData;
    try {
        parsedData = JSON.parse(responseText);
    } catch (parseError) {
        throw new Error('Failed to parse LLM response: ' + parseError.message);
    }

    const arrayData = Object.values(parsedData).find(Array.isArray);
    if (!arrayData) {
        throw new Error('No array found in the LLM response object.');
    }
    return arrayData;
}

// APIパスの打ち間違いや古いクライアントにもJSON形式で応答します。
app.use('/api', (req, res) => {
    res.status(404).json({ error: 'API endpoint not found. Reload the app and try again.' });
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`OpenAI model: ${MODEL}`);
});
