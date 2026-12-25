# 美股週報

每週一次的美股分析：大盤、板塊輪動、領先股、利率與信用、AI 泡沫評分、持倉和下週計劃。

## 看

下載這個 repo，雙擊 `index.html`。不用安裝，不用伺服器，沒有網路也看得到。Windows 和 Mac 都一樣。

其他電腦更新了，就先 `git pull`，再重新整理頁面。

## 更新

每週六或週日，在這個資料夾開 Claude Code，執行：

```
/weekly-update
```

它會先算數字，再寫這一週的分析，檢查後推上 GitHub。

不用 Claude，也可以只更新數字：

```
node scripts/weekly.mjs scan
```

只需要 Node 18 或以上，不用 `npm install`。圖表和表格都會更新，只有文字分析的部分會是空的。

## 改持倉或觀察名單

改 `data/watchlist.json`。`holding: true` 的，週報會寫處理方式；其餘只看表現。下一次掃描就會有數字。

## 檔案

| 位置 | 內容 | 誰寫 |
| --- | --- | --- |
| `index.html`、`assets/` | 頁面 | 改版才動 |
| `data/weeks/日期.scan.js` | 該週的所有數字 | `scan` |
| `data/weeks/日期.stocks.js` | 該週每個行業、板塊、主題裡的每一檔股票 | `scan` |
| `data/weeks/日期.report.js` | 該週的文字分析 | Claude |
| `data/series.js` | 十年每週、三年每日的長線數據 | `scan` |
| `data/index.js` | 每週一行的目錄 | `scan` 和 `check` |
| `data/names.js` | 股票代號對公司名 | `scan` |
| `data/watchlist.json` | 持倉和觀察名單 | 你 |
| `scripts/config.json` | 主題股名單、Fed 會議日期、臨時休市 | 你，每年年底補一次會議日期 |
| `.agents/skills/weekly-update/skill.md` | `/weekly-update` 的步驟和寫法 | 想改週報風格就改這裡 |

## 指令

| 指令 | 做什麼 |
| --- | --- |
| `node scripts/weekly.mjs scan` | 下載數據，算出剛收市的一週 |
| `node scripts/weekly.mjs scan --week=2026-12-25` | 重算某一週 |
| `node scripts/weekly.mjs brief` | 再印一次重點 |
| `node scripts/weekly.mjs new` | 開一份空白的文字檔 |
| `node scripts/weekly.mjs check` | 檢查文字檔，更新目錄 |

## 出問題的時候

- **「美股日線只到…」**：資料源還沒更新，通常收市後兩小時左右才有。晚一點再跑。
- **「美股日線缺…這一天」**：如果當天臨時休市，把日期加進 `scripts/config.json` 的 `closed`；不是休市就等資料源補上。
- **「這次取不到…」**：某個免費來源暫時連不上。其他數字照常更新，之後重跑 `scan` 會補回。
- **頁面說讀不到文字檔**：多數是 JSON 少了逗號或引號。執行 `check` 會指出哪一行。
- **GitHub 的美股日線停了**：程式會自動改用 Yahoo 逐檔下載，需要幾分鐘，會少了市值貢獻和營收兩欄。

## 數據來源

美股日線：GitHub [jiaren19/market-data](https://github.com/jiaren19/market-data)（來自 Yahoo）。ETF 和期貨：Yahoo Finance。板塊 ETF 的持股和比重：State Street。利率與信用利差：美國財政部、FRED。Put/Call：Cboe。行業分類：Nasdaq。全部免費，不用帳號或金鑰。

歷史統計和個人研究筆記，不是投資建議。
