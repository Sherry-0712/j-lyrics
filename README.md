# J-Lyrics — 透過日本歌曲學日文

響應式 Web App（Next.js App Router + TypeScript），手機、平板、桌面各有專屬的操作方式。

## 功能

| 區塊 | 內容 |
| --- | --- |
| 歌詞學習 | 假名三種模式（完整／互動／進階）、JLPT N5～N1 標色、點單字或文法看解說（桌面側欄／平板滑出／手機底部抽屜）、標記已學習 |
| YouTube 跟唱 | 貼 YouTube 連結、手動對時（播放時每句按一下空白鍵、±0.1 秒微調）；播放時唱到的句子亮起、自動捲到中間、背景跟著換色；點時間跳到該句 |
| 逐句學習 | 一次一句：原文 → 假名 → 翻譯 → 查字 → 學會；有對時的歌可「播放這句／重複這句」 |
| 單字本 | 每首歌的單字本（一字一筆、列出所有出現句）、全站單字本、接觸與熟悉分開統計 |
| 上傳歌詞 | 貼上或開 TXT → AI 分句、標假名、翻譯、標 JLPT 單字與文法 → 檢查修改 → 存到我的歌曲。沒有 AI 或免費額度用完時，自動改用瀏覽器內的免費分析（kuromoji.js：假名、分詞、原形、常見文法；翻譯需自己補） |
| 個人化 | 學習儀表板、依自評程度與已熟悉單字推薦歌曲、間隔重複複習（單字＋文法）、單字測驗 |

學習進度、收藏、對時和上傳的歌都存在使用者自己的瀏覽器（localStorage），所以目前**不需要資料庫**。

## 在自己電腦上執行

需要 Node.js 20.9 以上。

```bash
npm install
cp .env.example .env.local   # 要用 AI 分析時，填入 ANTHROPIC_API_KEY
npm run dev                  # http://localhost:3000
npm test                     # 34 個資料與邏輯測試
npm run typecheck
npm run build
```

## 放上 GitHub

1. 在 GitHub 右上角「＋」→ New repository，名稱例如 `j-lyrics`，選 Private，**不要**勾選 README、.gitignore 或 license（保持空的）。
2. 在專案資料夾執行（把 `你的帳號` 換掉）：

```bash
git init
git add .
git commit -m "J-Lyrics: first version"
git branch -M main
git remote add origin https://github.com/你的帳號/j-lyrics.git
git push -u origin main
```

`.env.local` 已被 `.gitignore` 排除，API key 不會被推上去。之後每次修改：`git add . && git commit -m "說明" && git push`。

## 部署到 Vercel

1. 用 GitHub 帳號登入 https://vercel.com → Add New… → Project → 選 `j-lyrics` → Import。
2. Framework 會自動偵測為 Next.js，其他設定不用改。
3. 展開 Environment Variables，依需要加入：

| 名稱 | 必填 | 說明 |
| --- | --- | --- |
| `GEMINI_API_KEY` | 擇一，免費 | 在 https://aistudio.google.com 建立。免費方案有每日次數上限，送出的內容會被 Google 用於改善產品 |
| `ANTHROPIC_API_KEY` | 擇一，付費 | 在 https://console.anthropic.com 建立。兩個都填時優先用這個 |
| `ANALYZE_ACCESS_CODE` | 建議 | 自訂一組存取碼；上傳頁要輸入它才能呼叫 AI，避免陌生人用掉你的額度 |
| `GEMINI_MODEL` / `ANTHROPIC_MODEL` | 否 | 預設 `gemini-flash-latest`／`claude-sonnet-5-5` |

兩個 AI 金鑰都不填也可以：上傳時會在使用者的瀏覽器裡用 kuromoji.js 免費分析（字典約 12 MB，從 jsDelivr 載入一次後由瀏覽器快取）。
| `NEXT_PUBLIC_SITE_URL` | 否 | 正式網址，用於 sitemap |

4. Deploy。完成後會得到 `https://j-lyrics-xxx.vercel.app`。
5. 之後只要 `git push` 到 main，Vercel 會自動重新部署；推到其他分支會產生預覽網址。
6. 修改環境變數後，要到 Deployments → 最新一筆 → Redeploy 才會生效。

## 什麼時候需要 Supabase

想做以下任一項時再接：登入、跨裝置同步進度、使用者之間分享上傳的歌、由網站管理者在後台新增歌曲。

程式已預留介面：進度透過 `lib/progress/repository.ts` 的 `ProgressRepository`，個人歌庫透過 `lib/library.ts` 的 `LibraryRepository`。接 Supabase 時新增一個雲端實作，在 `components/providers/` 換掉即可，畫面不用改。

## 目錄

```
app/                         路由
  songs/[slug]/              內建歌曲：歌詞、study、vocab、sync（靜態產生）
  my/song?id=…&view=…        使用者上傳的歌（只在瀏覽器裡，所以在前端解析）
  upload/ me/ review/ quiz/ vocab/ library/
  api/analyze/route.ts       AI 歌詞分析（伺服器端呼叫 Anthropic API）
components/
  lyrics/                    歌詞一句的呈現、完整歌詞頁（含跟唱）
  panel/                     單字／文法解說面板
  player/                    YouTube 官方 IFrame 播放器
  sync/ upload/ study/ vocab/ review/ me/ library/ home/ songs/ song/
  providers/                 設定與進度、內容（內建＋個人歌庫）、解說面板狀態
lib/                         不依賴 React 的邏輯，全部有測試
  catalog.ts                 內建歌曲＋個人歌曲合併後的查詢介面
  difficulty.ts recommend.ts 難度公式、推薦
  srs.ts quiz.ts             複習排程、測驗出題
  youtube.ts lineSyntax.ts   連結解析與目前句子、歌詞編輯格式
  analyzer/                  分析介面、AI 分析器、結果檢查（不改原文、重用字典）
  progress/ library.ts       學習進度、個人歌庫
data/                        內建歌曲與字典 JSON
tests/
```

## 新增內建歌曲

在 `data/songs/` 新增 JSON，並在 `data/songs/index.ts` 登記。最快的做法：先在網站「上傳歌詞」做好標註，再照同樣格式寫進檔案。

```json
{ "r": "{帰|かえ}り{道|みち}", "w": "kaerimichi" }   // 單字：原文＋假名，w 指向 words.json
{ "r": "で" }                                          // 助詞、標點
{ "sp": true }                                         // 歌詞中的空格
{ "r": "{運命|さだめ}", "w": "unmei", "ateji": true }  // 歌詞讀音和字典讀音不同
```

文法：`{ "id": "noni", "from": 1, "to": 1 }`（token 位置，含頭含尾，不可重疊）。YouTube：在網站的「YouTube 對時」頁對好後，展開「給網站管理者」複製 JSON，把 `youtubeId`、`offsetMs` 和各句 `startMs` 填進檔案，所有訪客就都能跟唱。`npm test` 會檢查所有連結是否正確。

## 歌曲難度

單字平均等級 50%、文法平均等級 30%、特殊表達（當て字、口語縮約、文語）20%，得到 1.0～5.0 分，對應 入門／初級／中級／中高級／高級。推薦時，使用者熟悉的單字越多，那首歌對他就越簡單。權重在 `lib/difficulty.ts` 與 `lib/recommend.ts` 開頭。

## 版權與公開

- 內建示範歌：《春が来た》《ふるさと》為公有領域唱歌；《帰り道のメロディー》為原創示範歌詞。
- 使用者上傳的歌詞只存在他自己的瀏覽器，不會上傳到伺服器保存（AI 分析時會送到 Anthropic API 處理一次）。
- 影片一律透過 YouTube 官方播放器嵌入，不下載、不轉存。
- `app/robots.ts` 目前禁止搜尋引擎收錄。正式公開、加入流行歌曲之前，需要先處理歌詞授權。
