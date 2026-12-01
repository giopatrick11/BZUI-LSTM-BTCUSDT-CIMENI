// All balances and orders exist only in this browser tab. No exchange orders are sent.
export class PaperBot {
  constructor({ initialUsdt = 10000, thresholdPct = 0.05 } = {}) {
    this.initialUsdt = initialUsdt;
    this.thresholdPct = thresholdPct;
    this.reset();
  }

  reset() {
    this.usdt = this.initialUsdt;
    this.btc = 0;
    this.trades = [];
    this.running = false;
    this.lastEvaluatedKey = null;
    this.lastSignal = 'HOLD';
    this.lastExpectedPct = null;
  }

  start(currentKey = null) {
    this.running = true;
    // Start trading with the next closed candle, never an old forecast.
    this.lastEvaluatedKey = currentKey;
  }

  stop() {
    this.running = false;
  }

  summary(price) {
    const equity = this.usdt + this.btc * (Number.isFinite(price) ? price : 0);
    return {
      usdt: this.usdt,
      btc: this.btc,
      position: this.btc > 0 ? 'Holding BTC' : 'Holding cash',
      equity,
      pnl: equity - this.initialUsdt,
    };
  }

  evaluate({ key, time, price, forecastPrice }) {
    if (!this.running || key === this.lastEvaluatedKey) return null;
    if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(forecastPrice) || forecastPrice <= 0) {
      return null;
    }
    this.lastEvaluatedKey = key;
    const expectedPct = (forecastPrice / price - 1) * 100;
    let signal = 'HOLD';
    if (expectedPct > this.thresholdPct && this.usdt > 0) signal = 'BUY';
    else if (expectedPct < -this.thresholdPct && this.btc > 0) signal = 'SELL';
    this.lastSignal = signal;
    this.lastExpectedPct = expectedPct;

    if (signal !== 'HOLD') {
      // Spend all available cash on BUY, or sell the full BTC position. Fees/slippage are zero.
      const quantity = signal === 'BUY' ? this.usdt / price : this.btc;
      if (signal === 'BUY') {
        this.btc = quantity;
        this.usdt = 0;
      } else {
        this.usdt += quantity * price;
        this.btc = 0;
      }
      this.trades.unshift({
        time, side: signal, price, quantity, expectedPct,
        usdt: this.usdt, btc: this.btc, equity: this.summary(price).equity,
      });
    }
    return { signal, expectedPct };
  }
}
