# 給 AI 助手

這個 repo 是一份靜態的美股分析。`index.html` 直接從硬碟打開，數據在 `data/`，由 `scripts/weekly.mjs` 產生：平日由 GitHub 更新數字，週末由使用者跑 `/weekly-update` 完整更新和寫文字。

- 使用者要更新週報：照 `.agents/skills/weekly-update/skill.md` 做。
- 使用者問某一週的內容：讀 `data/weeks/<週五日期>.report.js`（文字）和 `node scripts/weekly.mjs brief --week=<日期>`（數字）。

改頁面或程式時要守的幾點：

- 頁面必須能用 `file://` 打開：只能用一般的 `<script src>`，不能用 `fetch`、ES module 或外部網址的檔案。數據檔都是 `WEEKLY.xxx(...)` 包住的 JSON。
- `*.stocks.js` 和 `names.js`：大市和輪動兩頁一打開就載入，其他頁點開一檔股票時才載入。`stocks.js` 要有頁面上提到的每一檔股票。行業和主題裡的領先股數目，必須和 `scan.js` 的表格一致。
- 頁面有中文和英文。程式裡的中文字一律包在 `$t('…')`，數值用 `{0}`、`{1}` 代入，英文寫在 `assets/en.js` 的 `page`；來自數據的名稱用 `$n()`。加了新文字就要加英文，切到英文把每個分頁看一次。
- 程式只用 Node 內建功能，不加套件。
- 綠色只代表漲，紅色只代表跌。數據用藍色。例外是價格的均線，每張圖都用同一套顏色：10 日黑（深色模式是白）、20 日藍、50 日綠、30 週橙、200 日紫，除了藍色，都在 `assets/app.css` 的 `--ma10`、`--ma50`、`--wk30`、`--ma200`。
- 數據直接向來源下載（Yahoo、Nasdaq、State Street、SEC、財政部、FRED、Cboe），不用別人整理好的資料庫。
- 某個來源取不到時，寫進 `missing`，讓頁面和終端機都說出來，不要用舊數字或猜測補上。只有股票名單、財報日、ETF 比重和營收增長可以沿用上次，並且要註明「沿用上次」。
- 平日的更新是 `.github/workflows/daily.yml`，跑 `scan --daily`：不問 Nasdaq（不回應 GitHub 的機器）和 SEC，股票名單讀 `universe.json`，營收讀 `revenue.json`，財報日用上次的。推上去之後，最後一步先看 GitHub 有沒有自己重建頁面，一分鐘內沒有才叫 Pages 重建：兩個一起跑會取消一個，commit 旁邊會留下紅色交叉。GitHub 的定時工作常常遲幾小時或跳過，所以由中午到半夜每半小時排一次（UTC，不用 `timezone`）；`wait` 這個工作令最先開始的等到 18:30，其餘結束。
- 收市後幾小時內 Yahoo 的最高、最低價還不是最終的：`readYahoo` 會用開市價和收市價補正，`record` 每次都重新判斷上一個交易日的買點。
- 還沒結束的一週，`scan.js` 有 `part: 1`，每天整份重寫；`quick: 1` 是平日的那一種，週末的完整掃描一定會取代它。`new`、`english`、`check` 都不碰還沒結束的一週。
- 最新一週沒有週報時，頁面用上一份：`assets/app.js` 的 `carried` 留下計劃、價位、條件、觀察名單和之後的行事曆，拿走只講那一週的文字，`x.carry` 是那份週報的日期。總覽這時顯示 `assets/tabs.js` 的 `today`。
- 逐日的數字：`series.js` 的 `d` 有 11 個板塊站上 20 日線的比例（用 ETF 代號做名稱），`scan.js` 的 `rrgd` 是最近十天的每日輪動圖，`d1` 是一日漲跌。
- `data/universe.json` 和 `data/members.json` 的格式不要改（每行五欄），使用者另一個程式會從 GitHub 讀這兩個檔。
- 總覽的日線圖讀 `data/days.js`：SPY 和 QQQ 五年的每一天，連同每個價位的成交量。只有總覽會載入。格式、成交量分布和 30 週線的算法都在 `assets/volume.js`，頁面和 `scripts/` 共用同一份。
- 股票和 ETF 的走勢圖讀 `data/prices/`：每檔兩年日線，按代號分到 48 個檔案（`Volume.shelf`），點開時只載入那一個。日線用 `assets/volume.js` 的 `pack` 和 `unpack` 壓縮。這批檔案只留最近兩年，所以愈舊的週，圖能往前看的日子愈少。
- 成交量分布跟著圖上的日子，在頁面上用日線估算（`Volume.rough`），估算的要標「約數」。觀察名單和領先股另外讀 `data/weeks/日期.charts.js`：`scripts/lib/calc.mjs` 的 `stockProfile` 用小時線算好最近六個月，圖剛好是那六個月就直接用，其他範圍拿它修正估算（`Volume.known`）。
- 可以拖動和縮放的圖都共用一套：`assets/tabs.js` 的 `stretch` 決定顯示哪一段，記在 `App.views`；手勢在 `assets/app.js`；`Charts.twins` 讓同一段的圖一起動。個股的圖都用 `daily`，不要另外寫一種。
- 放大圖的交易計劃：規則全部在 `assets/plan.js`，頁面和 `scripts/` 共用。`assets/tabs.js` 的 `planOf` 把規則、週報的失效線和加碼線、使用者改過的數字合在一起，`planBox` 是圖下面那一塊，圖上的標籤和拖動在 `Charts.days` 和 `assets/app.js`。使用者改過的數字只存在瀏覽器，不要寫進 repo。
- 使用者不追突破，只在回檔到均線、或均線密集時買。規則參考 Martin Luk 的回檔買法：他用 9、21、50 日 EMA，等股價跌回來再轉強才買，停損放在當天低點，不超過半個日波幅，每筆風險是戶口的 0.3%。他的名字只記在這裡，頁面、README、更新紀錄和週報都不要寫，直接寫買入點就好。改交易計劃的規則前要先用歷史數據試過，結果寫在頁尾「交易計劃的測試」，好壞都寫。
- `scan.js` 每檔領先股的 `av` 是它和 10、20、50 日線的位置（`Plan.short`）：`[均線相距, 離下面最近一條多遠, 三條排好, 密集, 當天出現買點]`，用來篩「均線密集」「回到均線」和「出現買點」。波動極小的（多數是被收購）是 `null`。
- 「出現買點」（`Plan.turn`）是最後一天照前一天的計劃走到了：盤中跌到買入價，收市站回上面。條件在 `Plan.met`，回測用的 `Plan.trade` 也是同一套，改了要一起重算 `av`。
- `tradingview/buy_points.pine` 是同一套規則的 TradingView 版本，改了 `assets/plan.js` 的規則要一起改。下週計劃頁的「複製給 TradingView」在 `assets/tabs.js` 的 `tv`，交易所來自 `scan.js` 每檔領先股的 `x`。使用者的 TradingView 帳戶也存了一份，名稱是「Buy points」：改了這個檔，要用 TradingView 的工具更新那一份，再請他重新建立警報，因為警報會一直用建立時的版本。
- `node scripts/weekly.mjs tv` 印出 TradingView 觀察清單「Weekly buy points」的代號（`scripts/lib/brief.mjs` 的 `waiting`）。它要和下週計劃頁的 `chances` 選出同一批股票，改了一邊就要改另一邊。
- 下週計劃頁最上面的表是 `assets/tabs.js` 的 `chances` 和 `buys`。表和放大圖的計劃都用 `kept`（該週 `charts.js` 的日線）算，兩邊的數字必須一樣。
- 「買點的成績」讀 `data/record.js`：每行是一次買點 `[日期, 代號, 均線密集, 買入, 停損, 賣出日或空白, 到過幾個停利, 結果 R]`。`scripts/lib/build.mjs` 的 `record` 每次掃描接著寫：已經賣出的不再改，還拿著的重算。買賣規則是 `Plan.turn` 和 `Plan.follow`，改了規則就要刪掉這個檔重新補算，並在更新紀錄寫明。
- 財報日在 `scan.js` 的 `earn`：`{to: 日曆查到哪一天, d: {日期: '代號< 代號> 代號'}}`，`<` 是盤前，`>` 是盤後，只留頁面上有的股票。頁面用 `reports` 讀，圖上是 `Charts.days` 的 `event`。取不到就沿用上次的。
- 頁面上凡是列出股票或 ETF 的地方，都用 `App.see` 做成可以點開，並把那份名單放進 `App.order`，左右鍵才會跟著名單走。放大的視窗是 `App.card`，三種內容：領先股、其他股票、ETF。
- `days.js` 不要刪。Yahoo 只保留 60 天的五分鐘線，過了就補不回來；`scan` 會保留已有的，再接著寫。
- 總覽的日線圖要加另一檔：改 `scripts/lib/build.mjs` 的 `CHARTS`，價位寫在週報的 `levels代號`。頁面由 `data/index.js` 的 `days` 知道 `days.js` 有哪幾檔。
- `index.html` 裡的 `?v=` 是版本號，`scan` 和 `check` 會自動更新，讓瀏覽器馬上拿到新檔。不要手改，但要一起提交。
- `data/members.json` 記下指數成分股的加入和移出日期，由 `scan` 每週接著寫。來源只公布今天的名單，所以刪了補不回來。
- 計算的定義寫在 `scripts/lib/calc.mjs` 開頭和頁尾「數據來源與定義」，改了要兩邊一起改。
- 頂部也跟著深淺色轉，色帶的兩種顏色和 SPY 線在 `assets/app.css` 開頭的 `--few`、`--many`、`--spy`。
- 改完執行 `node scripts/weekly.mjs check`，再打開頁面看過每個分頁，深色和淺色都看。
