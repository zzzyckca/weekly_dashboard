# US Stocks Weekly / 美股週報

[English](#english) | [中文](#中文)

## English

A look at the US stock market: the index, sector rotation, leading stocks, rates and credit, an AI bubble score, a watchlist, and a plan for next week. The numbers are updated after every trading day, the written analysis once a week.

### View it

Online: <https://zzzyckca.github.io/weekly_dashboard/>. It follows a minute or two after each update.

Or download this repo and double-click `index.html`. Nothing to install, no server, and it works offline. Windows and Mac are the same.

If GitHub or another computer made the update, run `git pull` first, then refresh the page.

The menu at the top right switches between Chinese and English, and the browser remembers your choice.

The overview has a daily chart with two tabs, SPY and QQQ, each with its key levels and a volume profile with VAH, POC and VAL. The lines are the 10-day (black, white in the dark theme), 20-day (blue), 50-day (green), 30-week (orange) and 200-day (purple) averages. Buttons choose one month to five years. Drag the chart to move it, click it and scroll to zoom (two fingers on a phone), and double-click to go back. The volume profile follows the days on screen. **Full screen** opens the chart over the whole window: the left and right arrow keys change the week, and Esc closes it.

On the overview, market, rotation, leaders and watchlist pages, click any stock or ETF to see its chart and numbers up close. On the rotation page, open a sector, an industry or a theme first to see its stocks. The chart has up to two years and works like the one on the overview, except that it zooms without a click first. The left and right arrow keys go to the next one in the list and keep the same stretch of time, also in full screen. Esc closes it.

The enlarged chart has a trade plan: an entry, a stop (SL) and two targets (TP1, TP2), drawn after the last day and listed below. It waits for a pullback and never chases a breakout. The entry is the nearest of the 10, 20 and 50-day averages below the price, and the stop is half an average daily range away, 5% at most. If the three averages sit close together, the entry is the highest of them and the stop goes below all three. Otherwise a stock under its 50-day average has no plan. For a symbol of the watchlist, the stop and add line of the week's report are used where it has them.

Type in another price, or drag its tag on the chart. Fill in the most you want to lose to get the number of shares. Your changes stay in that browser, and **Reset** brings the rules back. Followed blindly over eleven years the rules came out about even, so a plan only settles what a mistake costs. It is not investment advice.

The next-week page starts with **Buy points to wait for**: every leader that is close to such an entry, with its entry, SL, TP1, TP2 and next earnings date in one table. **Buy point** marks the ones that got there on the last day: they dipped to the entry and closed back above it. Stocks whose prices you changed are listed too, and one button copies the symbols. [Alerts on TradingView](#alerts-on-tradingview) tells you when one of them gets there.

The history page keeps score: every buy point since November 2025, traded by the rules of the page, with its result in R (the distance from entry to stop). New ones are added with every update.

Earnings dates are also on the enlarged charts and on the leaders and watchlist pages, with a warning in the last week before the report. They are the expected dates of Nasdaq's calendar.

The charts on the market page and the rotation map can be dragged and zoomed too. The rotation map and the table of sectors above their 20-day average can be shown by week or by day.

The button at the top right switches between light and dark.

### Update it

**Weekdays: nothing to do.** At about 7 p.m. New York time GitHub downloads the new prices, works everything out again and updates the online page. During the week the page opens with what the day did: which leaders came to a buy point, and which stops, add lines and conditions of the last report were reached. The text and the plan stay the last report's until you write a new one.

**Weekends:** every Saturday or Sunday, open Claude Code in this folder and run:

```
/weekly-update
```

It fetches what GitHub did during the week, downloads everything once more, writes the week's analysis in Chinese and English, checks it, and pushes to GitHub. With TradingView connected to Claude, it also changes the watchlist behind the [alert](#alerts-on-tradingview).

Without Claude you can still update the numbers:

```
node scripts/weekly.mjs scan
```

This only needs Node 18 or later, with no `npm install`. Charts and tables are updated; the written analysis stays the last one.

### The weekday job on GitHub

It is `.github/workflows/daily.yml`. It needs no key and no password, and costs nothing for a public repo.

- **Try it**: on GitHub, open **Actions**, choose **Daily update** on the left, then **Run workflow**. With **Dry run** ticked it only downloads and calculates, and changes nothing. After a few minutes the run's page says which sources answered.
- **Update now**: the same button with **Dry run** unticked. The page changes a few minutes later. It works from a phone too.
- **It aims for 18:30 New York time**, when the day's numbers are in. GitHub often starts such jobs hours late and skips some, so one is due every half hour from noon until midnight. The first to start in the two hours before waits for 18:30, one that starts later does the work at once, and the others end.
- **It leaves out Nasdaq and the SEC**, which are for the weekend: Nasdaq does not answer GitHub's machines. The stock list, earnings dates and revenue are the last full scan's.
- **When it fails**, the next run tries again. If the last one of the night fails too, GitHub sends you an email. The page keeps the last numbers and says so after a few days.
- **To stop it**: on the same page, **⋯**, then **Disable workflow**.

### Revenue needs a contact address

Do this once on each computer. The SEC asks every program for a contact email, and refuses GitHub's no-reply addresses. Pick one of yours and set it.

Windows:

```
setx SEC_CONTACT "you@example.com"
```

Mac:

```
echo 'export SEC_CONTACT="you@example.com"' >> ~/.zshrc
```

Then open a new terminal window. The address stays on that computer, is not written into the repo, and is only sent to the SEC. Without it everything else still works, and revenue growth is carried over from the week before.

### Change the watchlist

Edit `data/watchlist.json`: one line for each symbol, with a name. The next scan adds its numbers, and the next report says what to do with it: add, hold, trim or watch, with a stop and an add line. The page sorts the list by symbol, or by any heading you click.

### Alerts on TradingView

[`tradingview/buy_points.pine`](tradingview/buy_points.pine) tells you ten minutes before the close which stocks are at a buy point by the rules of the page, each with its entry, SL, TP1 and TP2. It places no orders.

**One alert for the whole list.** With TradingView Premium or above, an alert on a watchlist follows the list when its symbols change, so you create it only once:

1. Save the script in the Pine Editor as **Buy points** and make a watchlist named **Weekly buy points**. With TradingView connected to Claude, Claude can do both for you.
2. Open any US stock on a 5-minute chart and add **Buy points**. Leave its symbols empty.
3. Open the watchlist. In its menu, choose **Add alert on the list**, then the condition **Buy points** and **Any alert() function call**.

After that, `/weekly-update` puts the new symbols into the list each week. Claude Code has TradingView when you are logged in with the claude.ai account you connected it to. In between, ask Claude to update the TradingView list; `node scripts/weekly.mjs tv` prints the symbols.

**One alert for up to 40 stocks**, on any plan: press **Copy for TradingView** on the next-week page, paste the symbols into the settings of the indicator on a 5-minute chart of SPY, and create an alert with the same condition. This one keeps the symbols it was made with, so after pasting new ones, delete it and create it again.

The alert goes by the prices of that minute, so now and then it differs from the page, which uses the close. On a daily chart the script marks every buy point of the stock on the chart.

### Files

| Where | What | Written by |
| --- | --- | --- |
| `index.html`, `assets/` | The page | Only when the design changes. `scan` and `check` set the version number in `index.html` |
| `data/weeks/DATE.scan.js` | All numbers for the week | `scan` |
| `data/weeks/DATE.stocks.js` | Every stock in each industry, sector and theme that week | `scan` |
| `data/weeks/DATE.charts.js` | Six months of daily prices and the volume profile of each leader and watchlist symbol that week | `scan` |
| `data/weeks/DATE.report.js` | The week's analysis in Chinese | Claude |
| `data/weeks/DATE.report.en.js` | The same analysis in English | Claude |
| `assets/en.js` | English for the page's texts and ETF names | Only when a name is added |
| `data/series.js` | Ten years of weekly and three years of daily history | `scan` |
| `data/days.js` | Five years of SPY and QQQ day by day, with the volume at each price. Keep it: Yahoo only has fine detail for the last 60 days | `scan` |
| `data/prices/` | Two years of daily prices of every stock and ETF on the pages, about 1,900, in 48 files. The page loads only the file it needs. Written anew by every scan | `scan` |
| `data/record.js` | Every buy point so far and what became of it. Keep it: finished ones are not worked out again | `scan` |
| `data/index.js` | One line per week | `scan` and `check` |
| `data/names.js` | Company names by symbol | `scan` |
| `data/universe.json` | The stock list of the last full scan, used on weekdays and when Nasdaq cannot be reached | `scan` |
| `data/revenue.json` | Revenue growth from the last full scan, used on weekdays | `scan` |
| `data/members.json` | Who joined and left the S&P 500 and the Nasdaq 100, and when. Keep it: the sources only publish today's list | `scan` |
| `data/watchlist.json` | Watchlist | You |
| `.github/workflows/daily.yml` | The weekday job on GitHub | Only when its time or steps change |
| `scripts/payouts.json` | ETF payouts that Yahoo has missed. One that Yahoo adds later is no longer used | `/weekly-update`, when one turns up |
| `scripts/config.json` | Theme lists, Fed meeting dates, unscheduled market closures | You; add the new meeting dates once a year |
| `.agents/skills/weekly-update/skill.md` | The steps and writing style of `/weekly-update` | Edit it to change how reports are written |

### Commands

| Command | What it does |
| --- | --- |
| `node scripts/weekly.mjs scan` | Downloads the data and calculates up to the last trading day that has closed |
| `node scripts/weekly.mjs scan --daily` | What GitHub runs on weekdays: without Nasdaq and the SEC, and nothing at all when the day is done already |
| `node scripts/weekly.mjs scan --week=2026-12-25` | Calculates one week again |
| `node scripts/weekly.mjs scan --dry` | A trial run: downloads and calculates, writes nothing, and says which sources answered |
| `node scripts/weekly.mjs brief` | Prints the key numbers again |
| `node scripts/weekly.mjs new` | Starts an empty analysis file |
| `node scripts/weekly.mjs english` | Starts the English file, with the Chinese text in each place |
| `node scripts/weekly.mjs check` | Checks the Chinese and English files and updates the index |

### If something goes wrong

The program's messages are in Chinese.

- **"美股日線只到…" (daily prices only go up to…)**: the source is not updated yet, usually about two hours after the close. Run it again later.
- **"美股日線缺…這一天" (daily prices are missing a day)**: if the market was closed unexpectedly, add the date to `closed` in `scripts/config.json`. If not, wait for the source to fill it in.
- **"這次取不到…" (could not get… this time)**: a source is down. The other numbers are updated as usual, and running `scan` again later fills the gap.
- **The page says it cannot read the analysis file**: usually a missing comma or quote. `check` shows the line.
- **"Yahoo 有 N 檔股票沒有回應" (Yahoo did not answer for N stocks)**: Yahoo is down or busy. Nothing was written; run it again later. If Yahoo only asks to slow down, the program waits and goes on by itself.
- **"沿用上次" (the last one is used)**: Nasdaq, State Street or the SEC did not answer, so the stock list, the earnings dates, the ETF weights or the revenue growth are the last ones. Everything else is new.

### Data sources

Every number is downloaded straight from the source. All free, with no account or key.

| Source | What |
| --- | --- |
| Yahoo Finance | Daily prices of about 1,800 stocks, the ETFs and futures; five years of SPY and QQQ, with hourly and five-minute bars for the volume profile; hourly bars of the leaders and the watchlist |
| Nasdaq | Stock list, market values, industries, Nasdaq 100 members, expected earnings dates |
| State Street | S&P 500 members, sector ETF holdings and weights |
| SEC | Revenue as the companies filed it |
| US Treasury, FRED | Yields, credit spreads, Fed balance sheet |
| Cboe | Put/call ratios |

Historical statistics and personal research notes, not investment advice.

---

## 中文

美股分析：大盤、板塊輪動、領先股、利率與信用、AI 泡沫評分、觀察名單和下週計劃。數字每個交易日更新，文字分析每週寫一次。

### 看

線上版：<https://zzzyckca.github.io/weekly_dashboard/>，每次更新之後一兩分鐘就看得到。

下載這個 repo，雙擊 `index.html` 也可以。不用安裝，不用伺服器，沒有網路也看得到。Windows 和 Mac 都一樣。

GitHub 或其他電腦更新了，就先 `git pull`，再重新整理頁面。

右上角的選單可以切換中文和英文，瀏覽器會記住你的選擇。

總覽的日線圖有 SPY 和 QQQ 兩個分頁，各有關鍵價位和成交量分布，標明 VAH、POC、VAL。五條線是 10 日線（黑色，深色模式是白色）、20 日線（藍）、50 日線（綠）、30 週線（橙）和 200 日線（紫）。按鈕可以選一個月到五年。拖動圖可以左右移，點一下圖再捲動可以縮放（手機用兩指），連點兩下還原。成交量分布會跟著圖上的日子重新計算。按「全螢幕」，圖會鋪滿整個視窗：左右方向鍵換週，Esc 退出。

總覽、大市、輪動、領先股、觀察五頁，點任何一檔股票或 ETF 都會放大，看走勢圖和詳細數字。輪動頁先點開板塊、行業或主題，就看到裡面的股票。圖最多有兩年，用法和總覽的圖一樣，只是不用先點，直接捲動就可以縮放。左右方向鍵換名單裡的下一檔，時間範圍不變，全螢幕時也可以。Esc 關閉。

放大的圖有交易計劃：買入、停損（SL）和兩個停利位（TP1、TP2），畫在最後一天的右邊，下面列出數字和做法。只在回檔時買，不追突破：買入價是收市價下方最近的一條 10、20 或 50 日線，停損是半個日波幅，最多 5%。三條均線靠得很近時，買入價是最高的一條，停損放在三條下面。除此以外，收市在 50 日線下面就沒有計劃。觀察名單有失效線或加碼線時，用週報的。

可以直接改數字，也可以拖動圖上的標籤。填「最多虧」會算出股數。改過的數字只留在那個瀏覽器，按「還原」就回到規則。這套規則用十一年日線機械照做，大致不賺不賠，所以計劃只是先定好虧多少，不是投資建議。

下週計劃頁最上面是「可以等的買點」：接近這種買點的領先股全部在一張表，寫明買入、SL、TP1、TP2 和下次財報日。「出現買點」是最後一天已經走到的：盤中跌到買入價，收市又站回上面。改過價的股票也會列出來。按一下可以複製全部代號。想在到價那天收到通知，看「[TradingView 提醒](#tradingview-提醒)」。

歷史頁有買點的成績：2025 年 11 月以來每一次買點，照頁面的規則買賣，結果用 R（買入價到停損的距離）表示。每次更新會接著記。

放大的圖、領先股頁和觀察頁都有財報日，公布前一週會提醒。日期是 Nasdaq 日曆的預計。

大市頁的圖和輪動圖也可以拖動和縮放。輪動圖和「板塊內站上 20 日線的比例」可以選每週或每日。

右上角的按鈕切換淺色和深色。

### 更新

**平日不用做任何事。**紐約時間晚上七點左右，GitHub 會自己下載新的股價，全部重算一次，再更新線上版。平日打開頁面，先看到當天的情況：哪幾檔領先股出現買點，上一份週報的失效線、加碼線和條件有沒有到。文字和計劃照用上一份週報的，直到寫了新的為止。

**週末：**每週六或週日，在這個資料夾開 Claude Code，執行：

```
/weekly-update
```

它會先拉回 GitHub 平日更新的部分，完整下載一次，再寫這一週的分析（中文和英文），檢查後推上 GitHub。Claude 接上 TradingView 的話，也會換好[警報](#tradingview-提醒)用的觀察清單。

不用 Claude，也可以只更新數字：

```
node scripts/weekly.mjs scan
```

只需要 Node 18 或以上，不用 `npm install`。圖表和表格都會更新，文字分析沿用上一份。

### GitHub 上的平日更新

設定在 `.github/workflows/daily.yml`，不用任何金鑰或密碼，公開的 repo 不收費。

- **試一次**：到 GitHub 的 **Actions** 頁，左邊選 **Daily update**，按 **Run workflow**。勾著 **Dry run** 就只下載和計算，不改任何檔案。幾分鐘後，那一次的頁面會寫明哪些來源取得到。
- **馬上更新**：同一個按鈕，取消勾選 **Dry run**。幾分鐘後頁面就會更新，用手機也可以按。
- **目標是紐約時間 18:30**，那時當天的數字已經齊了。GitHub 的定時工作常常遲幾小時才開始，有時還會跳過，所以由中午到半夜每半小時排一次。在 18:30 之前兩小時內最先開始的，會等到 18:30 才更新；遲了開始的馬上更新；其餘的直接結束。
- **平日不問 Nasdaq 和 SEC**，留到週末才問：Nasdaq 不回應 GitHub 的機器。股票名單、財報日和營收沿用上一次完整掃描的。
- **失敗的時候**，下一次會再試。當晚最後一次也失敗，GitHub 會寄電郵給你。頁面會停在上一次的數字，過幾天會寫明。
- **想停掉**：同一頁按 **⋯**，再按 **Disable workflow**。

### 營收要設定一個電郵

每部電腦做一次。SEC 要求每個程式留一個聯絡電郵，而且不接受 GitHub 的 noreply 電郵。自己選一個來設定。

Windows：

```
setx SEC_CONTACT "you@example.com"
```

Mac：

```
echo 'export SEC_CONTACT="you@example.com"' >> ~/.zshrc
```

然後開一個新的終端機視窗。電郵只留在那部電腦，不會寫進 repo，也只會傳給 SEC。沒有設定的話，其他數字照常更新，營收增長沿用上次。

### 改觀察名單

改 `data/watchlist.json`，每檔一行，寫代號和名稱。下一次掃描就有數字，下一份週報會寫處理方式：加碼、持有、減碼或觀望，連同失效線和加碼線。頁面按代號排，點欄名可以改用那一欄排。

### TradingView 提醒

[`tradingview/buy_points.pine`](tradingview/buy_points.pine) 用頁面同一套規則，收市前十分鐘通知你哪幾檔出現買點，連同買入、SL、TP1、TP2。不會下單。

**整份清單用一個警報。** TradingView Premium 或以上，可以在觀察清單上建立警報。清單的代號換了，警報會跟著變，所以只需要建立一次：

1. 在 Pine Editor 把指標存成 **Buy points**，再建立一份觀察清單，名稱是 **Weekly buy points**。Claude 接上 TradingView 的話，兩樣都可以叫它做。
2. 開任何一檔美股的 5 分鐘圖，加上 **Buy points**，代號留空。
3. 打開那份觀察清單，在選單按 **Add alert on the list**，條件選 **Buy points**，再選 **Any alert() function call**。

之後每週的 `/weekly-update` 會把新的代號放進清單。Claude Code 要登入你接上 TradingView 的那個 claude.ai 帳戶。平日想換，叫 Claude 更新 TradingView 清單就可以；`node scripts/weekly.mjs tv` 會印出代號。

**用一個警報看最多 40 檔**，任何方案都可以：在下週計劃頁按「複製給 TradingView」，在 SPY 的 5 分鐘圖上，把代號貼到指標的設定，再用同樣的條件建立警報。這種警報會記住建立時的代號，所以貼了新的，要刪掉警報再建一次。

警報用那一分鐘的價，頁面用收市價，偶爾會不同。在日線圖上，指標會標出圖上那一檔每一次的買點。

### 檔案

| 位置 | 內容 | 誰寫 |
| --- | --- | --- |
| `index.html`、`assets/` | 頁面 | 改版才動。`index.html` 的版本號由 `scan` 和 `check` 更新 |
| `data/weeks/日期.scan.js` | 該週的所有數字 | `scan` |
| `data/weeks/日期.stocks.js` | 該週每個行業、板塊、主題裡的每一檔股票 | `scan` |
| `data/weeks/日期.charts.js` | 該週每檔領先股和觀察名單六個月的日線和成交量分布 | `scan` |
| `data/weeks/日期.report.js` | 該週的文字分析 | Claude |
| `data/weeks/日期.report.en.js` | 同一份分析的英文版 | Claude |
| `assets/en.js` | 頁面文字和 ETF 名稱的英文 | 加新名稱才動 |
| `data/series.js` | 十年每週、三年每日的長線數據 | `scan` |
| `data/days.js` | SPY 和 QQQ 五年的每一天，連同每個價位的成交量。不要刪：Yahoo 只保留最近 60 天的細節 | `scan` |
| `data/prices/` | 頁面上每一檔股票和 ETF 兩年的日線，約 1,900 檔，分成 48 個檔案，頁面只載入用到的那一個。每次掃描整批重寫 | `scan` |
| `data/record.js` | 至今每一次買點和結果。不要刪：已經賣出的不會重算 | `scan` |
| `data/index.js` | 每週一行的目錄 | `scan` 和 `check` |
| `data/names.js` | 股票代號對公司名 | `scan` |
| `data/universe.json` | 上次完整掃描的股票名單，平日和 Nasdaq 連不上時沿用 | `scan` |
| `data/revenue.json` | 上次完整掃描的營收增長，平日沿用 | `scan` |
| `data/members.json` | 標普 500 和那斯達克 100 成分股的加入和移出日期。不要刪：來源只公布今天的名單 | `scan` |
| `data/watchlist.json` | 觀察名單 | 你 |
| `.github/workflows/daily.yml` | GitHub 上的平日更新 | 改時間或步驟才動 |
| `scripts/payouts.json` | Yahoo 漏記的 ETF 派息。Yahoo 之後補上，就自動不用這裡的 | `/weekly-update` 發現時補上 |
| `scripts/config.json` | 主題股名單、Fed 會議日期、臨時休市 | 你，每年年底補一次會議日期 |
| `.agents/skills/weekly-update/skill.md` | `/weekly-update` 的步驟和寫法 | 想改週報風格就改這裡 |

### 指令

| 指令 | 做什麼 |
| --- | --- |
| `node scripts/weekly.mjs scan` | 下載數據，算到最近一個收市的交易日 |
| `node scripts/weekly.mjs scan --daily` | GitHub 平日跑的那一種：不問 Nasdaq 和 SEC，當天做過了就不再做 |
| `node scripts/weekly.mjs scan --week=2026-12-25` | 重算某一週 |
| `node scripts/weekly.mjs scan --dry` | 試跑：下載和計算，不寫入檔案，並說明哪些來源取得到 |
| `node scripts/weekly.mjs brief` | 再印一次重點 |
| `node scripts/weekly.mjs new` | 開一份空白的文字檔 |
| `node scripts/weekly.mjs english` | 開英文檔，每一段先放中文 |
| `node scripts/weekly.mjs check` | 檢查中文和英文的文字檔，更新目錄 |

### 出問題的時候

- **「美股日線只到…」**：資料源還沒更新，通常收市後兩小時左右才有。晚一點再跑。
- **「美股日線缺…這一天」**：如果當天臨時休市，把日期加進 `scripts/config.json` 的 `closed`；不是休市就等資料源補上。
- **「這次取不到…」**：某個來源暫時連不上。其他數字照常更新，之後重跑 `scan` 會補回。
- **頁面說讀不到文字檔**：多數是 JSON 少了逗號或引號。執行 `check` 會指出哪一行。
- **「Yahoo 有 N 檔股票沒有回應」**：Yahoo 停了或太忙。沒有寫入任何檔案，晚一點再跑。如果 Yahoo 只是要求慢一點，程式會自己等，再繼續。
- **「沿用上次」**：Nasdaq、State Street 或 SEC 沒有回應，股票名單、財報日、ETF 比重或營收增長用上一次的。其他數字都是新的。

### 數據來源

每個數字都直接向來源下載。全部免費，不用帳號或金鑰。

| 來源 | 內容 |
| --- | --- |
| Yahoo Finance | 約 1,800 檔美股、ETF 和期貨的日線；SPY 和 QQQ 五年的日線，連同小時線和五分鐘線，用來算成交量分布；領先股和觀察名單的小時線 |
| Nasdaq | 股票名單、市值、行業、那斯達克 100 成分股、預計財報日 |
| State Street | 標普 500 成分股、板塊 ETF 的持股和比重 |
| 美國證監會（SEC） | 公司申報的營收 |
| 美國財政部、FRED | 殖利率、信用利差、Fed 資產負債表 |
| Cboe | Put/Call 比率 |

歷史統計和個人研究筆記，不是投資建議。
