# BTC/USDT LSTM paper trading bot

This project extends the [BZUI-LSTM-BTCUSDT reference app](https://github.com/msuiit-ph/BZUI-LSTM-BTCUSDT) with a simulated BTC/USDT spot trading account. The existing browser-based LSTM reads **public, closed Binance candles**, trains on normalized close-to-close returns, and produces a 20-candle forecast. A separate `PaperBot` turns that forecast into BUY, SELL, or HOLD decisions. The dashboard shows virtual balances, equity, PnL, trade history, the forecast chart, and both LSTM network views. **No exchange account, testnet account, API key, or real funds are used.** It is a course experiment, not financial advice.

## Architecture

| File | Responsibility |
| --- | --- |
| `index.html` | bzUI dashboard, model controls, paper wallet, bot controls, trade table, and network visualizations. |
| `app.js` | Fetches closed public candles, trains and runs the LSTM, updates the chart, and passes one decision per new closed candle to the paper bot. |
| `tiny-lstm.js` | Original single-cell LSTM with forward pass and backpropagation through time. |
| `unroll-graph.js` | Original force-directed visualization of the LSTM time steps. |
| `paper-bot.js` | In-memory virtual wallet, signal rules, simulated execution, equity/PnL, and reset. |
| `paper-bot.test.js` | Deterministic accounting and candle-deduplication tests. |

The app fetches `/api/v3/klines` for `BTCUSDT` using the selected timeframe. It discards the currently forming candle. On a newly closed candle, `app.js` trains `TinyLSTM`, forecasts 20 future closes, and sends the **final forecast price** and **latest closed price** to `PaperBot`. The bot evaluates each timeframe/candle combination at most once. Chart and network displays continue updating while the bot is stopped.

## Dummy account and trading rules

- Initial state: **10,000.00 virtual USDT**, **0 BTC**; state and trade history live only in JavaScript memory in the current browser tab. Reloading resets the account. The **Reset account** button also clears balances, history, and running state.
- Expected move: `(forecast[19] / latestClosedPrice - 1) × 100` percent.
- Default threshold: **±0.05%**, adjustable from **0% to 5%** in the dashboard. BUY when the expected move is strictly greater than the positive threshold and USDT is available. SELL when it is strictly less than the negative threshold and BTC is held. Otherwise HOLD.
- Sizing: BUY spends **100% of available virtual USDT** at the latest closed candle price; SELL closes **100% of virtual BTC** at that price. The simulator assumes **zero fees and slippage**. It never sends an order to Binance.
- Equity: `USDT + BTC × latest closed price`; net PnL: `equity − 10,000 USDT`. Equity is marked to the latest closed price while running or stopped. Each executed trade records the closed-candle timestamp, side, price, BTC quantity, forecast move, and balances/equity after execution.
- **Start** begins with the *next* closed candle, so it does not execute on a candle already displayed. **Stop** prevents new decisions and keeps the wallet and trade history visible.

## Model and experiment settings

| Setting | Value |
| --- | --- |
| Pair | BTC/USDT spot, public candles only |
| Default timeframe | 1 second; selectable from 1 second to 1 day |
| Default data / window | 300 candles / 20 returns |
| Forecast horizon | 20 candles |
| Training | 30 epochs per newly closed candle, learning rate 0.005 |
| Prediction target | Normalized close-to-close percentage return |
| Initial wallet | 10,000 virtual USDT and 0 BTC |
| Default signal threshold | ±0.05% |
| Order size | All available virtual balance |

The reference LSTM has only 14 parameters and retrains with random initial weights. Its forecasts can change between runs and may fail to beat the dashboard's repeat-last-close baseline. A 20-step recursive forecast compounds uncertainty, especially on short candles. The app shows historical prediction MAPE beside that baseline so the model can be judged rather than assumed useful.

## Run locally

1. Clone this repository and open a terminal in its folder. The [reference repository](https://github.com/msuiit-ph/BZUI-LSTM-BTCUSDT) contains only the forecasting starter, without this paper bot.
2. Serve the folder over HTTP:

   ```sh
   python3 -m http.server 8000
   ```

3. Visit [http://localhost:8000](http://localhost:8000) in a browser. Wait for the chart status to show live candles and a forecast. The browser needs access to the public Binance API and jsDelivr CDN; no API key is needed. Opening `index.html` with `file://` may block JavaScript modules.
4. Choose a timeframe and, if desired, adjust the signal threshold. Click **Start**, wait for new closed candles, and inspect the wallet and trade table. Click **Stop** or **Reset account** to repeat the experiment.
5. Run `npm test` for the deterministic wallet tests. Node.js is only needed for tests; the app itself runs in the browser with no build step.

If a browser or network blocks Binance or jsDelivr, the status line displays an error and live trading cannot be tested until those public resources are reachable. The wallet remains local throughout.

## Test results and screenshots

`npm test` passes the wallet checks for HOLD, BUY, SELL, balance and PnL calculations, duplicate-candle suppression, stopped state, reset, and invalid prices. A live Chrome run on **December 1, 2026** used BTC/USDT **1-second candles**, **300 candles**, a **20-return input window**, and a **0% signal threshold** to make a trade observable quickly. The default strategy threshold remains ±0.05%.

The bot bought **0.16597510 virtual BTC** at **60,250.00 USDT** after a **+0.038%** forecast. Ten seconds later, the wallet showed **10,003.07 USDT equity** and **+3.07 USDT PnL**. At that point, the dashboard reported **0.004% LSTM MAPE** versus **0.002% repeat-last-close MAPE** over 67 checked predictions. The baseline did better in this sample, and the short-term positive PnL does not establish a useful trading strategy. In this environment, the live browser test used a temporary local forwarding server for the same public Binance candle responses and jsDelivr assets because Chrome could not connect directly to those HTTPS hosts. No account or API key was used. Browser Stop and Reset were also checked: Reset restored 10,000.00 virtual USDT, 0 BTC, and an empty trade log.

### Initial dummy account

![Initial in-code wallet with 10,000 virtual USDT](screenshots/account-initial.png)

### Updated account and PnL

![Updated in-code wallet after a simulated BTC purchase](screenshots/account.png)

### Simulated trade execution log

![BUY order with timestamp, execution price, BTC quantity, forecast move, and balances](screenshots/trades.png)

### Forecast chart and LSTM networks

![Live BTC/USDT chart, forecast, LSTM gate graph, and unrolled LSTM cells](screenshots/forecast-and-networks.png)

## Source and license

Based on the MIT-licensed [msuiit-ph/BZUI-LSTM-BTCUSDT](https://github.com/msuiit-ph/BZUI-LSTM-BTCUSDT). See [LICENSE](./LICENSE).
