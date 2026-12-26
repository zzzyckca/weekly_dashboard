# US Stocks Weekly / 美股週報

[English](#english) | [中文](#中文)

## English

A weekly look at the US stock market: the index, sector rotation, leading stocks, rates and credit, an AI bubble score, holdings, and a plan for next week.

### View it

Online: <https://zzzyckca.github.io/weekly_dashboard/>. It updates a minute or two after each push.

Or download this repo and double-click `index.html`. Nothing to install, no server, and it works offline. Windows and Mac are the same.

If another computer made the update, run `git pull` first, then refresh the page.

The menu at the top right switches between Chinese and English, and the browser remembers your choice.

### Update it

Every Saturday or Sunday, open Claude Code in this folder and run:

```
/weekly-update
```

It calculates the numbers, writes the week's analysis in Chinese and English, checks it, and pushes to GitHub.

Without Claude you can still update the numbers:

```
node scripts/weekly.mjs scan
```

This only needs Node 18 or later, with no `npm install`. Charts and tables are updated; only the written analysis stays empty.

### Change holdings or the watch list

Edit `data/watchlist.json`. Names with `holding: true` get advice in the report; the others are only tracked. The next scan picks them up.

### Files

| Where | What | Written by |
| --- | --- | --- |
| `index.html`, `assets/` | The page | Only when the design changes |
| `data/weeks/DATE.scan.js` | All numbers for the week | `scan` |
| `data/weeks/DATE.stocks.js` | Every stock in each industry, sector and theme that week | `scan` |
| `data/weeks/DATE.report.js` | The week's analysis in Chinese | Claude |
| `data/weeks/DATE.report.en.js` | The same analysis in English | Claude |
| `assets/en.js` | English for the page's texts and ETF names | Only when a name is added |
| `data/series.js` | Ten years of weekly and three years of daily history | `scan` |
| `data/index.js` | One line per week | `scan` and `check` |
| `data/names.js` | Company names by symbol | `scan` |
| `data/watchlist.json` | Holdings and watch list | You |
| `scripts/config.json` | Theme lists, Fed meeting dates, unscheduled market closures | You; add the new meeting dates once a year |
| `.agents/skills/weekly-update/skill.md` | The steps and writing style of `/weekly-update` | Edit it to change how reports are written |

### Commands

| Command | What it does |
| --- | --- |
| `node scripts/weekly.mjs scan` | Downloads the data and calculates the week that just closed |
| `node scripts/weekly.mjs scan --week=2026-12-25` | Calculates one week again |
| `node scripts/weekly.mjs brief` | Prints the key numbers again |
| `node scripts/weekly.mjs new` | Starts an empty analysis file |
| `node scripts/weekly.mjs english` | Starts the English file, with the Chinese text in each place |
| `node scripts/weekly.mjs check` | Checks the Chinese and English files and updates the index |

### If something goes wrong

The program's messages are in Chinese.

- **"美股日線只到…" (daily prices only go up to…)**: the source is not updated yet, usually about two hours after the close. Run it again later.
- **"美股日線缺…這一天" (daily prices are missing a day)**: if the market was closed unexpectedly, add the date to `closed` in `scripts/config.json`. If not, wait for the source to fill it in.
- **"這次取不到…" (could not get… this time)**: a free source is down. The other numbers are updated as usual, and running `scan` again later fills the gap.
- **The page says it cannot read the analysis file**: usually a missing comma or quote. `check` shows the line.
- **The GitHub price source stops**: the program switches to Yahoo and downloads stocks one by one. It takes a few minutes, and the sector contribution and revenue columns are missing.

### Data sources

US daily prices: GitHub [jiaren19/market-data](https://github.com/jiaren19/market-data) (from Yahoo). ETFs and futures: Yahoo Finance. Sector ETF holdings and weights: State Street. Yields and credit spreads: US Treasury and FRED. Put/call: Cboe. Industry groups: Nasdaq. All free, with no account or key.

Historical statistics and personal research notes, not investment advice.

---

## 中文

每週一次的美股分析：大盤、板塊輪動、領先股、利率與信用、AI 泡沫評分、持倉和下週計劃。

### 看

線上版：<https://zzzyckca.github.io/weekly_dashboard/>，每次推上 GitHub 之後一兩分鐘更新。

下載這個 repo，雙擊 `index.html` 也可以。不用安裝，不用伺服器，沒有網路也看得到。Windows 和 Mac 都一樣。

其他電腦更新了，就先 `git pull`，再重新整理頁面。

右上角的選單可以切換中文和英文，瀏覽器會記住你的選擇。

### 更新

每週六或週日，在這個資料夾開 Claude Code，執行：

```
/weekly-update
```

它會先算數字，再寫這一週的分析（中文和英文），檢查後推上 GitHub。

不用 Claude，也可以只更新數字：

```
node scripts/weekly.mjs scan
```

只需要 Node 18 或以上，不用 `npm install`。圖表和表格都會更新，只有文字分析的部分會是空的。

### 改持倉或觀察名單

改 `data/watchlist.json`。`holding: true` 的，週報會寫處理方式；其餘只看表現。下一次掃描就會有數字。

### 檔案

| 位置 | 內容 | 誰寫 |
| --- | --- | --- |
| `index.html`、`assets/` | 頁面 | 改版才動 |
| `data/weeks/日期.scan.js` | 該週的所有數字 | `scan` |
| `data/weeks/日期.stocks.js` | 該週每個行業、板塊、主題裡的每一檔股票 | `scan` |
| `data/weeks/日期.report.js` | 該週的文字分析 | Claude |
| `data/weeks/日期.report.en.js` | 同一份分析的英文版 | Claude |
| `assets/en.js` | 頁面文字和 ETF 名稱的英文 | 加新名稱才動 |
| `data/series.js` | 十年每週、三年每日的長線數據 | `scan` |
| `data/index.js` | 每週一行的目錄 | `scan` 和 `check` |
| `data/names.js` | 股票代號對公司名 | `scan` |
| `data/watchlist.json` | 持倉和觀察名單 | 你 |
| `scripts/config.json` | 主題股名單、Fed 會議日期、臨時休市 | 你，每年年底補一次會議日期 |
| `.agents/skills/weekly-update/skill.md` | `/weekly-update` 的步驟和寫法 | 想改週報風格就改這裡 |

### 指令

| 指令 | 做什麼 |
| --- | --- |
| `node scripts/weekly.mjs scan` | 下載數據，算出剛收市的一週 |
| `node scripts/weekly.mjs scan --week=2026-12-25` | 重算某一週 |
| `node scripts/weekly.mjs brief` | 再印一次重點 |
| `node scripts/weekly.mjs new` | 開一份空白的文字檔 |
| `node scripts/weekly.mjs english` | 開英文檔，每一段先放中文 |
| `node scripts/weekly.mjs check` | 檢查中文和英文的文字檔，更新目錄 |

### 出問題的時候

- **「美股日線只到…」**：資料源還沒更新，通常收市後兩小時左右才有。晚一點再跑。
- **「美股日線缺…這一天」**：如果當天臨時休市，把日期加進 `scripts/config.json` 的 `closed`；不是休市就等資料源補上。
- **「這次取不到…」**：某個免費來源暫時連不上。其他數字照常更新，之後重跑 `scan` 會補回。
- **頁面說讀不到文字檔**：多數是 JSON 少了逗號或引號。執行 `check` 會指出哪一行。
- **GitHub 的美股日線停了**：程式會自動改用 Yahoo 逐檔下載，需要幾分鐘，會少了市值貢獻和營收兩欄。

### 數據來源

美股日線：GitHub [jiaren19/market-data](https://github.com/jiaren19/market-data)（來自 Yahoo）。ETF 和期貨：Yahoo Finance。板塊 ETF 的持股和比重：State Street。利率與信用利差：美國財政部、FRED。Put/Call：Cboe。行業分類：Nasdaq。全部免費，不用帳號或金鑰。

歷史統計和個人研究筆記，不是投資建議。
