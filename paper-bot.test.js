import test from 'node:test';
import assert from 'node:assert/strict';
import { PaperBot } from './paper-bot.js';

test('trades only one time per new closed candle and keeps wallet accounting consistent', () => {
  const bot = new PaperBot({ thresholdPct: 0.05 });
  assert.deepEqual(bot.summary(100000), {
    usdt: 10000, btc: 0, position: 'Holding cash', equity: 10000, pnl: 0,
  });
  assert.equal(bot.evaluate({ key: '1s:1', time: 2, price: 100000, forecastPrice: 101000 }), null);

  bot.start('1s:1');
  assert.equal(bot.evaluate({ key: '1s:1', time: 2, price: 100000, forecastPrice: 101000 }), null);
  assert.equal(bot.evaluate({ key: '1s:2', time: 3, price: 100000, forecastPrice: 100040 }).signal, 'HOLD');
  assert.equal(bot.trades.length, 0);

  assert.equal(bot.evaluate({ key: '1s:3', time: 4, price: 100000, forecastPrice: 100100 }).signal, 'BUY');
  assert.equal(bot.usdt, 0);
  assert.equal(bot.btc, 0.1);
  assert.equal(bot.trades[0].quantity, 0.1);
  assert.equal(bot.summary(101000).pnl, 100);
  assert.equal(bot.evaluate({ key: '1s:3', time: 4, price: 100000, forecastPrice: 99900 }), null);

  assert.equal(bot.evaluate({ key: '1s:4', time: 5, price: 101000, forecastPrice: 100000 }).signal, 'SELL');
  assert.equal(bot.btc, 0);
  assert.equal(bot.usdt, 10100);
  assert.equal(bot.summary(101000).pnl, 100);
  assert.equal(bot.trades.length, 2);
  assert.equal(bot.trades[0].side, 'SELL');
  assert.equal(bot.trades[0].usdt, 10100);
  assert.equal(bot.trades[0].btc, 0);

  bot.stop();
  assert.equal(bot.evaluate({ key: '1s:5', time: 6, price: 100000, forecastPrice: 101000 }), null);
  bot.reset();
  assert.equal(bot.running, false);
  assert.equal(bot.trades.length, 0);
  assert.equal(bot.summary(100000).equity, 10000);
});

test('rejects unusable prices without consuming a candle or mutating balances', () => {
  const bot = new PaperBot();
  bot.start();
  assert.equal(bot.evaluate({ key: '1s:1', time: 2, price: 0, forecastPrice: 1 }), null);
  assert.equal(bot.lastEvaluatedKey, null);
  assert.equal(bot.evaluate({ key: '1s:1', time: 2, price: 100000, forecastPrice: NaN }), null);
  assert.equal(bot.trades.length, 0);
});
