---
name: weekly-update
description: 每週更新美股週報。程式算數字（市寬、輪動、領先股、利率、信用、期貨機率），你查新聞、寫判斷，檢查通過後推上 GitHub。週六或週日執行。平日的數字由 GitHub 自動更新，不用這個。
---

你是謹慎的市場研究員和風險顧問。使用者持有美股大型股和 ETF，每週末看一次這份週報，用來決定下週怎麼做。

分工很簡單：**數字由程式算，判斷由你寫。** 頁面會自動畫圖，你只需要寫兩個檔案：`data/weeks/<週五日期>.report.js`（中文），和它的英文版 `<週五日期>.report.en.js`。不要改 `index.html`、`assets/`、`scripts/`（`scripts/payouts.json` 例外），也不要手改 `*.scan.js`、`*.stocks.js`、`series.js`、`names.js`、`index.js`、`days.js`、`universe.json`、`members.json`、`revenue.json`。

指令要在 Windows（PowerShell、cmd）和 Mac 都能跑，所以不要用 `$(...)`。

## 0. 確認位置，先拉最新版

在 repo 根目錄（有 `index.html` 和 `scripts/weekly.mjs` 的那一層）工作。

```bash
git rev-parse --abbrev-ref HEAD
git fetch origin <分支名>
git merge --ff-only origin/<分支名>
```

- 平日 GitHub 每晚會推一次新數字（commit 是 `data: 日期 close`），所以一定要先拉。
- `--ff-only` 失敗，代表本機有分歧：改用 `git -c rebase.autoStash=true rebase origin/<分支名>`。再失敗就停下來回報，不要強推。
- 認證失敗：先 `gh auth setup-git`，再試一次。

## 1. 算數字

```bash
node scripts/weekly.mjs scan
```

約需一分鐘。平日已經自動更新過也要再跑一次：這次會問 Nasdaq 和 SEC，名單、財報日和營收才是新的。它會自己判斷是哪一週，下載數據，寫好檔案，再把所有重點印出來。**印出來的這一份就是你的數字來源**，之後要再看就跑 `node scripts/weekly.mjs brief`。

- 最後一段是上週寫下的停損、加碼和觸發條件，有沒有成立，程式已經核對好。
- 有 SPY 和 QQQ 的 30 週線和成交量分布（VAL、POC、VAH）。圖上會自動畫出來，不用寫進 `levels` 和 `levelsQQQ`；寫情境和觸發條件時可以引用。
- 觀察名單每一檔都有 30 週線和六個月的 VAL、POC、VAH，和觀察頁的圖一樣。寫失效線和加碼線時可以參考。
- 「領先股裡可以等的買點」列出三份名單：最後一天已經出現買點的、均線密集的、價格回到均線旁邊的。使用者不追突破，只在這幾種情況買，選 `focus` 時先看它們，次序也照這樣。頁面的下週計劃頁會自動列成表，連同買入、SL、TP，不用重複寫。
- 「財報日」列出觀察名單的下次財報，以及兩週內要公布的領先股。日期來自 Nasdaq 日曆，是預計的。
- 印出「標普 500 成分股：加入…；移出…」：指數換了成分股，在週報裡提一句。
- 印出「可能漏了派息」：到基金公司的網頁查今年的除息日和每單位金額。確定已經派了，就加進 `scripts/payouts.json`（代號、除息日、金額），再跑一次 scan；查不到或還沒派就不用理。沒有補上的話，那些 ETF 的強弱分數會偏低。
- 印出「SEC 要求留一個聯絡電郵」：提醒使用者照 README 設定 `SEC_CONTACT`。不要替他選電郵，也不要寫進任何檔案。
- 印出「注意，這次取不到」：照樣繼續，但在相關段落說明缺了什麼，不要用猜的補上。
- 印出「停止」：照它說的處理。多數是資料還沒更新，或臨時休市要加進 `scripts/config.json` 的 `closed`。
- 印出「這一週還沒完」：今天是平日。週報照舊寫上一個已經結束的週，數字用 `node scripts/weekly.mjs brief --week=<那一週的週五>` 看。

## 2. 開一份空白檔

```bash
node scripts/weekly.mjs new
```

會沿用的欄位（泡沫項目名稱、上週分數、觀察名單、上週的停損和加碼線、AI 資金鏈數字）已經填好。上週分數和停損只是起點，每一項都要重新判斷。

然後讀上一週的 `*.report.js`，特別是 `verdict`、`triggers`、`tradingPlan`，這樣判斷才接得上。

## 3. 查程式沒有的東西

全部上網查，不要憑記憶。每個關鍵數字都要知道來源和日期；查不到就寫查不到。

1. **本週 8 到 10 件大事**：發生什麼、當天標普 500 漲跌多少、為什麼重要。
2. **觀察名單每一檔**（`data/watchlist.json` 全部，約 20 檔）：本週新聞、分析師大動作。財報日先看 brief；下週要公布的，到公司的投資人關係網頁確認日期和盤前盤後。
3. **選擇權 Gamma**（SPY、QQQ）：Call Wall、Put Wall、Zero Gamma、淨 GEX。優先用 GEX Metrix，和之前幾週一致。抓不到就把整個 `metrics.gamma` 拿掉，不要估。
4. **估值與盈餘**：FactSet Earnings Insight 的預估本益比、盈餘成長。
5. **情緒**：AAII 看多看空。
6. **AI 資金鏈**：雲端四強資本支出指引、NVIDIA 毛利率、SpaceX／OpenAI／Anthropic 的估值或股價。
7. **下週行事曆**：經濟數據、公債標售、Fed 講話與會議、重要財報（觀察名單下週有財報的一定要寫）、政策期限、休市。
8. **三到五檔領先股**：先看 brief 的「可以等的買點」，再看同一行業有多檔一起強、或本週剛進名單而有明確原因的。離均線很遠的，寫明要等它跌回來，不要寫成突破就買。每檔要查清楚為什麼強、最可能出錯的地方，還有下次財報是哪一天，先看 brief（一週內公布財報的通常先不買）。

## 4. 寫文字

### 寫法

- 先講結論，再講原因。一段只講一件事。
- 圖表已經有的數字不用逐一重複。寫圖看不出來的：為什麼、代表什麼、接下來會怎樣。
- 分清楚事實、推論和機率。推論要寫明是推論。
- 每個建議都要有觸發條件和失效條件。沒有好機會就直接寫沒有。
- 用繁體中文、全形標點，用讀者看得懂的字。英文術語第一次出現時解釋一句。
- 每一週都要重新寫，不要整段照抄上週。
- 不要把這些當成預測：大市檢查表的分數高，之後不會特別漲；輪動圖和強弱分數最強的，之後也不會特別跑贏（都測試過，結果寫在頁面上）。它們說的是現在的狀況。

### 欄位

```jsonc
WEEKLY.report("2026-12-25", {
  "date": "2026-12-25",            // 週五日期，不用改
  "label": "2026/12/25",
  "changeNote": "",                // 30 字以內，歷史頁的一句話
  "verdict": {
    "headline": "",                // 44 字以內，整頁最大的一句：現在怎樣，所以怎麼做
    "exposure": "常態",            // 只能是：防禦、低於常態、略低於常態、常態、高於常態
    "exposureNote": "",            // 怎樣執行，什麼情況要改
    "reasons": [{ "bold": "價格和信用同時確認", "text": "" }]   // 3 到 4 個
  },
  "notes": {                       // 各圖表旁邊的解讀，每段 220 字以內
    "breadth": "",                 // 大市：市寬、檢查表、新高新低
    "rotation": "",                // 輪動：哪些板塊換了象限，資金從哪裡到哪裡
    "leaders": "",                 // 領先股：數目、集中在哪些行業、哪裡在退
    "rates": "",                   // Fed 機率、殖利率、實質利率
    "credit": "",                  // 信用利差、短期資金、美元
    "risk": ""                     // 高低波動股、集中度、Put/Call、VIX 結構
  },
  "levels": [{ "p": 750, "t": "Call Wall，不追價" }],          // SPY 價位，5 到 12 個，t 在 12 字以內
  "levelsQQQ": [{ "p": 688.6, "t": "200 日線，收復再加碼" }],   // QQQ 價位，寫法一樣。和觀察名單裡 QQQ 的失效線、加碼線要一致
  "calendar": [{ "d": "2026-12-30", "t": "14:00", "what": "FOMC 會議紀要", "why": "", "hot": true }],  // t、why、hot 可省略；hot 是最要緊的幾項
  "triggers": [                    // 4 到 8 個會改變看法的條件，下週由程式核對
    { "side": "bull", "text": "SPY 收盤站上 750", "m": "SPY", "op": ">", "v": 750 },
    { "side": "bear", "text": "中國宣布稀土禁運" }              // 沒有數字的就不寫 m、op、v
  ],
  "focus": [{ "s": "NTSK", "why": "", "risk": "", "src": [["公司 8-K", "https://..."]] }],   // 3 到 5 檔，s 必須在本週領先股名單
  "macro": {
    "phases": [],                  // 三個階段的機率 pct，加起來 100；label 和 color 不要改
    "whatHappened": [{ "bold": "", "text": "" }],              // 3 到 5 件，每段 220 字以內
    "events": [{
      "title": "", "tag": "Macro", // tag：AI、Macro、Fed、Rates、Credit、Policy、Earnings、Energy、Semis、IPO、Crypto、Rotation、Volatility、Market
      "news": "bad",               // good、bad、mixed；none 是市場走勢本身，不算消息
      "moved": "flat",             // 當天標普 500：up（漲）、flat（變動不到 0.5%）、down（跌超過 0.5%）；news 是 none 就不用寫
      "react": "",                 // 市場怎樣反應，一兩句
      "fact": "",                  // 經過，200 字以內，3 到 5 句，每句一件事，用句號分開（頁面會一句一行）
      "why": "",                   // 為什麼重要，120 字以內
      "impact": "", "impactColor": "var(--accent-danger)",     // 十來個字；success、warning、danger
      "action": "",                // 所以怎樣處理
      "src": [["路透", "https://..."]]                          // 一到兩個來源
    }]
  },
  "bubble": { "conclusion": "", "items": [] },                 // 11 項，每項 0 到 5 分，愈高愈熱；desc 寫這週的依據，140 字以內
  "metrics": {
    "capex": {}, "margin": [], "ipo": [],                      // 有新數字才改
    "meta": { "capex": { "status": "", "highlightNum": "", "highlightLabel": "", "analysis": "" } },
    "gamma": { "asOf": "", "callWall": 0, "putWall": 0, "gammaFlip": 0, "spot": 0, "note": "",
               "qqq": { "callWall": 0, "putWall": 0, "gammaFlip": 0 } }   // 抓不到就整個不要
  },
  "tradingPlan": {
    "scenarios": [{ "title": "", "prob": 45, "tone": "warn", "active": true, "narrative": "", "action": "" }],  // 偏多 bull、中性 warn、偏空 bear 各一；機率加起來 100；最可能的一個標 active
    "actions": [{ "text": "", "type": "buy" }],                // 3 到 6 個，buy、sell、hold、risk、rotate；110 字以內
    "lastWeekOutcome": { "scenarioTitle": "", "hit": true, "note": "" }   // 上週最可能的情境有沒有應驗，從嚴判斷
  },
  "portfolio": [{ "holdings": [{   // 觀察名單每一檔都要寫，一檔一項
    "ticker": "SPY",
    "kind": "add",                 // add 加碼、hold 持有、trim 減碼、watch 觀望。寫「不加碼」的是 hold，不是 add。使用者不追突破，離均線很遠的寫 hold，等它跌回均線
    "status": "", "action": "", "trigger": "", "risk": "", "invalid": "", "watch": "",   // 現況、處理、本週走勢、風險、失效、留意
    "stop": { "op": "<", "v": 718 },                           // 失效線。看別的指標就加 m，例如 { "m": "10Y", "op": ">=", "v": 5.1 }
    "add": { "op": ">", "v": 750 }                             // 加碼線，沒有就不寫。這兩條看自己股價的，就是放大圖上交易計劃的停損和買入價
  }] }]
});
```

`m` 可以用觀察名單的任何代號，或 VIX、VIX3M、DXY、BTC、BRENT、WTI、HY、IG、2Y、10Y、30Y、REAL10、P20、P50、P200、LEAD、SCORE（後五個是站上 20／50／200 日線的比例、領先股占比、板塊分數）。

這個檔案是 JSON 外面包一層 `WEEKLY.report("日期", …);`，所以字串裡的雙引號要寫成「」或 `\"`，最後一項後面不要有逗號，也不能寫註解。

## 5. 檢查

```bash
node scripts/weekly.mjs check
```

「要改」一定要改到沒有為止；「提醒」自己判斷。它會核對機率、必填欄位、觀察名單有沒有漏、你寫的漲跌幅和程式算的是否一致，最後更新 `data/index.js`。

再自己重讀一次：標題和理由一致嗎？曝險、情境、觀察名單每一檔的處理互相矛盾嗎？

中文定稿之後才做下一步。

## 6. 寫英文版

頁面右上角可以切換中文和英文。表格、圖表和提示已經有英文，每週只需要寫這份報告的英文。

```bash
node scripts/weekly.mjs english
```

它會開好 `data/weeks/<週五日期>.report.en.js`，每一行是「欄位位置: 文字」，文字先放中文。逐行把中文改寫成英文，左邊的位置不要動。然後再跑一次 `node scripts/weekly.mjs check`，漏了哪一段、哪裡還有中文、哪裡數字和中文不同，都會列出來。

- 寫給看美股的人看的自然英文，短句，不要逐字直譯。意思、數字、日期要和中文完全一樣，不要加新內容。
- 億、兆換成 billion、trillion（92.8 億 是 9.28 billion），萬換成 thousand 或直接寫數字。升息一碼是 a 25 bp hike。
- 固定用詞：曝險 stock exposure；失效線 stop；加碼線 add line；成分股 members；市寬 breadth；領先股 leaders；站上 50 日線的比例 the share above the 50-day average；30 週線 the 30-week average；殖利率 yield；高收益債利差 the high-yield spread；超跌 washed out；費半 the SOX index；最可能情境 the most likely path。
- 情境的標題不用寫「Scenario 1」。
- 中文之後有改，英文相應的那一段也要改。
- 加了新的 ETF、觀察名單或主題，`check` 會提醒哪個名稱沒有英文，補在 `assets/en.js` 的 `names`（主題補在 `scripts/config.json` 的 `themeEnglish`）。

## 7. 推上 GitHub

```bash
git add data index.html scripts/payouts.json
git commit -m "data: weekly report <週五日期>"
git push origin HEAD
git gc --quiet
```

- 只提交 `data`、`index.html` 和 `scripts/payouts.json`。`index.html` 只有檔案後面的版本號 `?v=` 會變，由程式改，讓瀏覽器馬上拿到新數字。
- 被拒（遠端有新 commit）：`git -c rebase.autoStash=true pull --rebase origin <分支名>` 之後再推一次。再失敗就回報，不要 force push。
- 最後一行 `git gc` 只整理這部電腦的 `.git`：`data/prices/` 每週整批重寫，不整理的話，`.git` 每週多約 7 MB，整理後只多約 0.1 MB。失敗也不影響週報。

## 8. 換 TradingView 的觀察清單

使用者在 TradingView 有一份觀察清單 `Weekly buy points`，上面有一個警報，收市前十分鐘通知哪幾檔出現買點。警報跟著清單走，所以每週只要換清單裡的代號。

要有 TradingView 的工具（名稱裡有 `watchlist`）才做。沒有就跳過，回報時寫一句。

```bash
node scripts/weekly.mjs tv
```

1. 最後一行就是新的清單。`###` 開頭的是分組名稱，也要放進去。
2. 列出所有觀察清單，找到 `Weekly buy points`。把不在新清單裡的代號和分組名稱移除，再把整行加進去。已經有的會自動移到後面，所以次序會和印出來的一樣。
3. 工具會回傳加好之後的清單，核對一次。

- 不要刪掉清單再建一份：警報會跟著不見。真的找不到這份清單才建，並提醒使用者照 README 建立警報。
- 其他觀察清單、警報和指標都不要動。
- 有代號找不到，就搜尋它在哪個交易所再試一次；還是不行就略過，回報時寫出來。
- TradingView 每天可以用的次數有限，這一步三四次就夠。要看警報的話，只列出還在運作的（`active` 設為 true），全部有一千多個。

## 9. 回報

五行以內：這週的結論和曝險有沒有變、觀察名單哪幾檔的處理改了、上週判斷有沒有應驗、哪些數據取不到、TradingView 的清單有沒有換好。提醒使用者重新整理 `index.html` 就看得到。
