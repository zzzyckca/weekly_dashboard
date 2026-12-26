# 給 AI 助手

這個 repo 是一份靜態的美股週報。`index.html` 直接從硬碟打開，數據在 `data/`，由 `scripts/weekly.mjs` 產生。

- 使用者要更新週報：照 `.agents/skills/weekly-update/skill.md` 做。
- 使用者問某一週的內容：讀 `data/weeks/<週五日期>.report.js`（文字）和 `node scripts/weekly.mjs brief --week=<日期>`（數字）。

改頁面或程式時要守的幾點：

- 頁面必須能用 `file://` 打開：只能用一般的 `<script src>`，不能用 `fetch`、ES module 或外部網址的檔案。數據檔都是 `WEEKLY.xxx(...)` 包住的 JSON。
- `*.stocks.js` 和 `names.js` 只有輪動頁會載入，其他頁不要依賴它們。行業和主題裡的領先股數目，必須和 `scan.js` 的表格一致。
- 頁面有中文和英文。程式裡的中文字一律包在 `$t('…')`，數值用 `{0}`、`{1}` 代入，英文寫在 `assets/en.js` 的 `page`；來自數據的名稱用 `$n()`。加了新文字就要加英文，切到英文把每個分頁看一次。
- 程式只用 Node 內建功能，不加套件。
- 綠色只代表漲，紅色只代表跌。數據用藍色。
- 某個來源取不到時，寫進 `missing`，讓頁面和終端機都說出來，不要用舊數字或猜測補上。
- 計算的定義寫在 `scripts/lib/calc.mjs` 開頭和頁尾「數據來源與定義」，改了要兩邊一起改。
- 改完執行 `node scripts/weekly.mjs check`，再打開頁面看過每個分頁，深色和淺色都看。
