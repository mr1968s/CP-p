/**
 * Pure Paper Engine tests — no DOM
 * node tests/paper-engine.test.mjs
 */
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
const require = createRequire(import.meta.url);
const E = require(join(dirname(fileURLToPath(import.meta.url)), '..', 'paper-engine.js'));

let passed = 0, failed = 0;
function assert(cond, msg) {
  if (cond) { passed++; console.log('  ✓', msg); }
  else { failed++; console.error('  ✗', msg); }
}
function almost(a, b, eps) { return Math.abs(a - b) <= (eps || 1e-6); }

console.log('\n=== Paper Engine Unit Tests ===\n');

console.log('defaults & migrate');
{
  const s = E.defaultState(2000);
  assert(s.cash === 2000 && s.start === 2000, 'default cash/start');
  assert(s.maxPos === 3 && s.dailyLossPct === 3, 'default risk limits');
  const m = E.migrate({ v: 1, cash: 500, start: 500, pos: [], hist: [], eq: [500] });
  assert(m.v === 2 && m.maxPos === 3 && m.day, 'migrate v1→v2');
}

console.log('\nspot no-short');
{
  const s = E.defaultState(1000);
  const r = E.openPosition(s, {
    sym: 'BTCUSDT', side: -1, fut: false, entry: 100, sl: 105,
    tps: [95, 90, 85], qty: 1
  });
  assert(r.ok === false && r.error === 'SPOT_NO_SHORT', 'reject spot short');
  assert(s.pos.length === 0, 'no pos created');
}

console.log('\nopen long spot');
{
  const s = E.defaultState(1000);
  const r = E.openPosition(s, {
    sym: 'ETHUSDT', side: 1, fut: false, entry: 100, sl: 95,
    tps: [110, 120, 140], qty: 2, riskCash: 10
  });
  assert(r.ok === true, 'open ok');
  assert(s.pos.length === 1, 'one position');
  assert(s.cash < 1000, 'cash reduced by margin+fee');
  assert(r.pos.rem === 1 && r.pos.k === 0, 'full size open');
}

console.log('\nmax positions');
{
  const s = E.defaultState(10000);
  s.maxPos = 2;
  for (let i = 0; i < 2; i++) {
    E.openPosition(s, {
      sym: 'S' + i + 'USDT', side: 1, fut: false, entry: 10, sl: 9,
      tps: [11, 12, 13], qty: 1, id: i + 1
    });
  }
  const r = E.openPosition(s, {
    sym: 'XUSDT', side: 1, fut: false, entry: 10, sl: 9,
    tps: [11, 12, 13], qty: 1, id: 99
  });
  assert(r.ok === false && r.error === 'MAX_POSITIONS', 'max positions blocked');
}

console.log('\nTP1 → BE + scale-out 50%');
{
  const s = E.defaultState(5000);
  const r = E.openPosition(s, {
    sym: 'BTCUSDT', side: 1, fut: false, entry: 100, sl: 90,
    tps: [110, 120, 140], qty: 10, riskCash: 100, id: 1
  });
  assert(r.ok, 'opened');
  const p = r.pos;
  /* price hits TP1 only */
  E.stepBar(s, p, 110, 100);
  assert(p.k === 1, 'TP1 counted');
  assert(almost(p.rem, 0.5), '50% remaining after TP1');
  assert(almost(p.sl, 100), 'SL moved to entry (BE)');
}

console.log('\nTP1+TP2+TP3 full scale-out');
{
  const s = E.defaultState(5000);
  const r = E.openPosition(s, {
    sym: 'BTCUSDT', side: 1, fut: false, entry: 100, sl: 90,
    tps: [110, 120, 140], qty: 10, riskCash: 100, id: 2
  });
  const p = r.pos;
  E.stepBar(s, p, 150, 100); /* all TPs in one bar high */
  assert(p.dead === 1 || p.rem < 1e-9, 'fully closed');
  assert(s.pos.length === 0, 'removed from open list');
  assert(s.hist.length === 1, 'history record');
  assert(s.hist[0].net !== 0 || s.hist[0].fees > 0, 'hist has fees or pnl');
}

console.log('\nSL hit before TP');
{
  const s = E.defaultState(5000);
  const r = E.openPosition(s, {
    sym: 'BTCUSDT', side: 1, fut: false, entry: 100, sl: 95,
    tps: [110, 120, 140], qty: 5, riskCash: 25, id: 3
  });
  const p = r.pos;
  E.stepBar(s, p, 102, 94); /* low breaches SL */
  assert(p.dead === 1, 'closed on SL');
  assert(s.hist[0].why === 'SL' || s.hist[0].net < 0, 'SL exit');
}

console.log('\ntrailing after TP1');
{
  const s = E.defaultState(5000);
  s.trailAfterTp1 = true;
  s.trailR = 0.8;
  const r = E.openPosition(s, {
    sym: 'BTCUSDT', side: 1, fut: false, entry: 100, sl: 90,
    tps: [110, 200, 300], qty: 10, riskCash: 100, id: 4
  });
  const p = r.pos;
  E.stepBar(s, p, 110, 100); /* TP1 */
  assert(almost(p.sl, 100), 'BE after TP1');
  const slBefore = p.sl;
  E.stepBar(s, p, 130, 125); /* trail up */
  assert(p.sl > slBefore, 'trailing raised SL');
}

console.log('\ndaily loss halt');
{
  const s = E.defaultState(1000);
  s.dailyLossPct = 3; /* limit = 30 */
  const now = new Date('2026-06-15T12:00:00Z');
  E.ensureDay(s, now);
  /* force realized loss */
  s.day.realized = -35;
  assert(E.checkDailyHalt(s, now) === true, 'halt triggered');
  assert(E.isHalted(s, now) === true, 'isHalted true');
  const r = E.openPosition(s, {
    sym: 'BTCUSDT', side: 1, fut: false, entry: 100, sl: 95,
    tps: [110, 120, 140], qty: 1, now: now
  });
  assert(r.ok === false && r.error === 'DAILY_HALT', 'open blocked when halted');
}

console.log('\nday rollover clears halt key');
{
  const s = E.defaultState(1000);
  const d1 = new Date('2026-06-15T12:00:00Z');
  const d2 = new Date('2026-06-16T12:00:00Z');
  E.ensureDay(s, d1);
  s.day.realized = -50;
  s.day.halted = true;
  E.ensureDay(s, d2);
  assert(s.day.halted === false && s.day.realized === 0, 'new day resets halt');
}

console.log('\nfutures short open');
{
  const s = E.defaultState(2000);
  const r = E.openPosition(s, {
    sym: 'BTCUSDT', side: -1, fut: true, entry: 100, sl: 105,
    tps: [95, 90, 80], qty: 5, lev: 5, liq: 120, riskCash: 25
  });
  assert(r.ok === true, 'fut short ok');
  assert(r.pos.d === -1 && r.pos.fut === true, 'short futures flags');
}

console.log('\nSCALE weights sum to 1');
{
  const sum = E.SCALE.reduce((a, b) => a + b, 0);
  assert(almost(sum, 1), 'scale weights sum 1');
}

console.log('\n==============================');
console.log(`Paper engine: ${passed} passed, ${failed} failed`);
console.log('==============================\n');
process.exit(failed ? 1 : 0);
