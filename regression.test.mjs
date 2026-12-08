/**
 * Regression: analyze-structure → plan → paper lifecycle
 * node tests/regression.test.mjs
 */
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const TXCalc = require(join(root, 'calc.js'));
const TXStructure = require(join(root, 'structure.js'));
const PE = require(join(root, 'paper-engine.js'));

let passed = 0, failed = 0;
function assert(cond, msg) {
  if (cond) { passed++; console.log('  ✓', msg); }
  else { failed++; console.error('  ✗', msg); }
}
function almost(a, b, e) { return Math.abs(a - b) <= (e || 1e-6); }

function bars(n, start, up) {
  const R = []; let p = start;
  for (let i = 0; i < n; i++) {
    const d = up ? 0.4 : -0.4;
    const o = p, c = p + d + Math.sin(i / 5) * 0.1;
    R.push([o, Math.max(o, c) + 0.3, Math.min(o, c) - 0.3, c, 1000, 1700000000 + i * 3600]);
    p = c;
  }
  return R;
}

console.log('\n=== Regression: structure → plan → paper ===\n');

/* Full long lifecycle */
{
  const R = bars(100, 100, true);
  const an = TXStructure.analyze(R);
  assert(an.ok, 'structure ok');
  const entry = R[R.length - 1][3];
  const plan = TXCalc.buildPlan({
    entry, side: 1, spot: true, atr: 2, balance: 5000, riskPct: 1
  });
  assert(plan.ok && plan.sl < entry, 'plan long ok');

  const state = PE.defaultState(5000);
  const open = PE.openPosition(state, {
    sym: 'BTCUSDT', side: 1, fut: false,
    entry: plan.entry, sl: plan.sl,
    tps: [plan.tp1, plan.tp2, plan.tp3],
    qty: plan.qty, riskCash: plan.riskCash, id: 1
  });
  assert(open.ok, 'paper open');
  const pos = open.pos;

  /* TP1 */
  PE.stepBar(state, pos, plan.tp1, plan.entry);
  assert(pos.k >= 1 && almost(pos.rem, 0.5), 'TP1 scale 50%');
  assert(almost(pos.sl, plan.entry), 'BE after TP1');

  /* Trail higher */
  const sl0 = pos.sl;
  PE.stepBar(state, pos, plan.tp1 + (plan.entry - plan.sl), plan.tp1);
  assert(pos.sl >= sl0, 'trail not down');

  /* Close rest on trail/SL by dropping to SL */
  PE.stepBar(state, pos, pos.sl + 0.01, pos.sl - 0.01);
  assert(pos.dead === 1 || state.pos.length === 0, 'position closed');
  assert(state.hist.length >= 1, 'history written');
}

/* Spot short blocked through full chain */
{
  const plan = TXCalc.buildPlan({ entry: 100, side: -1, spot: true, atr: 2, balance: 1000, riskPct: 1 });
  assert(plan.ok === false, 'calc blocks spot short');
  const state = PE.defaultState(1000);
  const r = PE.openPosition(state, {
    sym: 'ETHUSDT', side: -1, fut: false, entry: 100, sl: 105,
    tps: [95, 90, 85], qty: 1
  });
  assert(r.error === 'SPOT_NO_SHORT', 'paper blocks spot short');
}

/* Daily halt after forced losses */
{
  const state = PE.defaultState(1000);
  state.dailyLossPct = 2; /* limit 20 */
  const now = new Date('2026-07-01T10:00:00Z');
  /* open and lose via SL */
  const open = PE.openPosition(state, {
    sym: 'BTCUSDT', side: 1, fut: false, entry: 100, sl: 90,
    tps: [120, 130, 140], qty: 5, riskCash: 50, id: 7, now: now
  });
  assert(open.ok, 'opened before halt');
  PE.stepBar(state, open.pos, 101, 89, now);
  assert(state.hist.length >= 1, 'loss recorded');
  /* push day realized over limit */
  state.day.realized = -25;
  PE.checkDailyHalt(state, now);
  assert(PE.isHalted(state, now), 'halted after loss limit');
  const blocked = PE.openPosition(state, {
    sym: 'ETHUSDT', side: 1, fut: false, entry: 50, sl: 48,
    tps: [55, 60, 70], qty: 1, now: now
  });
  assert(blocked.error === 'DAILY_HALT', 'new opens blocked');
}

/* Metrics still consistent */
{
  const m = TXCalc.backtestMetrics([1, -1, 1.5, -1, 2]);
  assert(m.n === 5 && m.winRate === 60, 'metrics regression');
}

console.log('\n==============================');
console.log(`Regression: ${passed} passed, ${failed} failed`);
console.log('==============================\n');
process.exit(failed ? 1 : 0);
