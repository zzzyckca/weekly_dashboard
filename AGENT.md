# 給 AI 助手

這個 repo 是一份靜態的美股週報。`index.html` 直接從硬碟打開，數據在 `data/`，由 `scripts/weekly.mjs` 產生。

- 使用者要更新週報：照 `.agents/skills/weekly-update/skill.md` 做。
- 使用者問某一週的內容：讀 `data/weeks/<週五日期>.report.js`（文字）和 `node scripts/weekly.mjs brief --week=<日期>`（數字）。

改頁面或程式時要守的幾點：

- 頁面必須能用 `file://` 打開：只能用一般的 `<script src>`，不能用 `fetch`、ES module 或外部網址的檔案。數據檔都是 `WEEKLY.xxx(...)` 包住的 JSON。
- `*.stocks.js` 和 `names.js`：大市和輪動兩頁一打開就載入，其他頁點開一檔股票時才載入。`stocks.js` 要有頁面上提到的每一檔股票。行業和主題裡的領先股數目，必須和 `scan.js` 的表格一致。
- 頁面有中文和英文。程式裡的中文字一律包在 `$t('…')`，數值用 `{0}`、`{1}` 代入，英文寫在 `assets/en.js` 的 `page`；來自數據的名稱用 `$n()`。加了新文字就要加英文，切到英文把每個分頁看一次。
- 程式只用 Node 內建功能，不加套件。
- 綠色只代表漲，紅色只代表跌。數據用藍色。例外是價格的均線，每張圖都用同一套顏色：20 日藍、50 日綠、30 週橙、200 日紫，後三種在 `assets/app.css` 的 `--ma50`、`--wk30`、`--ma200`。
- 數據直接向來源下載（Yahoo、Nasdaq、State Street、SEC、財政部、FRED、Cboe），不用別人整理好的資料庫。
- 某個來源取不到時，寫進 `missing`，讓頁面和終端機都說出來，不要用舊數字或猜測補上。只有股票名單和營收增長可以沿用上次，並且要註明「沿用上次」。
- 總覽的日線圖讀 `data/days.js`：SPY 和 QQQ 五年的每一天，連同每個價位的成交量。只有總覽會載入。格式、成交量分布和 30 週線的算法都在 `assets/volume.js`，頁面和 `scripts/` 共用同一份。
- 持倉和領先股的走勢圖讀 `data/weeks/日期.charts.js`。圖是固定的六個月，不能拖動或縮放。日線用 `assets/volume.js` 的 `pack` 和 `unpack` 壓縮，成交量分布由 `scripts/lib/calc.mjs` 的 `stockProfile` 用小時線算好。
- 其他股票和 ETF 的走勢圖讀 `data/prices/`：每檔兩年日線，按代號分到 48 個檔案（`Volume.shelf`），點開時只載入那一個。成交量分布在頁面上用日線估算（`Volume.rough`），圖上要註明是估算。這批檔案只留最近兩年，所以約八個月前的週，圖會愈來愈短。
- 頁面上凡是列出股票或 ETF 的地方，都用 `App.see` 做成可以點開，並把那份名單放進 `App.order`，左右鍵才會跟著名單走。放大的視窗是 `App.card`，三種內容：領先股、其他股票、ETF。
- `days.js` 不要刪。Yahoo 只保留 60 天的五分鐘線，過了就補不回來；`scan` 會保留已有的，再接著寫。
- 日線圖要加另一檔：改 `scripts/lib/build.mjs` 的 `CHARTS`，價位寫在週報的 `levels代號`。
- `index.html` 裡的 `?v=` 是版本號，`scan` 和 `check` 會自動更新，讓瀏覽器馬上拿到新檔。不要手改，但要一起提交。
- `data/members.json` 記下指數成分股的加入和移出日期，由 `scan` 每週接著寫。來源只公布今天的名單，所以刪了補不回來。
- 計算的定義寫在 `scripts/lib/calc.mjs` 開頭和頁尾「數據來源與定義」，改了要兩邊一起改。
- 頂部也跟著深淺色轉，色帶的兩種顏色和 SPY 線在 `assets/app.css` 開頭的 `--few`、`--many`、`--spy`。
- 改完執行 `node scripts/weekly.mjs check`，再打開頁面看過每個分頁，深色和淺色都看。
