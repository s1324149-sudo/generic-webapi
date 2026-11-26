# 気分ごはん診断

気分や食べたいものを選ぶと、OpenAI APIが東京都内の飲食店候補をJSONで提案するWebアプリです。

## 起動方法

1. 依存パッケージをインストールします。

   ```bash
   npm install
   ```

2. プロジェクト直下の `.env.local` にOpenAI APIキーを設定します。

   ```env
   OPENAI_API_KEY=your_openai_api_key_here
   PORT=8080
   ```

3. サーバーを起動します。

   ```bash
   npm start
   ```

4. `http://localhost:8080` を開き、「診断をはじめる」を選びます。診断画面を直接開く場合は `http://localhost:8080/mood-food.html` です。

## 診断の流れ

気分は自由入力し、料理ジャンル、予算、東京のエリア、同行者を選んで送信します。回答を `POST /api/restaurants` に送り、AIがJSON形式で3件の候補を生成します。アプリはJSONを `JSON.parse()` して内容を検証し、地図検索リンクと一緒に表示します。

プロンプトと出力形式は `prompt-restaurants.md` にあります。店舗情報は変わるため、候補を表示する際に営業状況、営業時間、メニュー、価格を地図や店舗の公式情報で確認するよう案内します。

## ファイル構成

```text
server.js                 APIサーバーとOpenAI連携
prompt-restaurants.md     飲食店候補のJSON生成プロンプト
public/index.html         アプリのトップページ
public/mood-food.html     気分入力フォームと候補表示
public/mood-food.css      アプリのスタイル
```
