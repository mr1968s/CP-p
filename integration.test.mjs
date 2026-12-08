/**
 * Integration: structure → calc plan → quality metrics
 * Pure Node, no DOM / no network.
 * Run: node tests/integration.test.mjs
 */
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
const require = createRequire(import.meta.url);
const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const TXCalc = require(join(root, 'calc.js'));
const TXStructure = require(join(root, 'structure.js'));

let passed = 0, failed = 0;
function assert(cond, msg) {
  if (cond) { passed++; console.log('  ✓', msg); }
  else { failed++; console.error('  ✗ FAIL:', msg); }
}

function makeTrend(n, up, start) {
  const R = [];
  let p = start || 100;
  for (let i = 0; i < n; i++) {
    const drift = up ? 0.35 : -0.35;
    const noise = (Math.sin(i * 0.7) * 0.15);
    const o = p;
    const c = p + drift + noise;
    const h = Math.max(o, c) + 0.25;
    const l = Math.min(o, c) - 0.25;
    R.push([o, h, l, c, 1000 + i * 5, 1700000000 + i * 3600]);
    p = c;
  }
  return R;
}

console.log('\n=== Integration: structure → plan → metrics ===\n');

/* 1) Structure analysis on trend */
{
  const R = makeTrend(120, true, 20000);
  const a = TXStructure.analyze(R);
  assert(a && a.ok === true, 'structure.analyze returns ok on trend');
  assert(a.structure && typeof a.structure.bias === 'number', 'has structure.bias');
  assert(a.regime && a.regime.name, 'has regime');
  assert(Array.isArray(a.reasons), 'has reasons');
}

/* 2) Spot long plan from structure-ish levels */
{
  const entry = 50000;
  const atr = 400;
  const plan = TXCalc.buildPlan({
    entry, side: 1, spot: true, atr, balance: 2000, riskPct: 1
  });
  assert(plan.ok === true, 'spot long plan ok');
  assert(plan.sl < entry, 'spot long SL below entry');
  assert(plan.tp1 > entry && plan.tp2 > plan.tp1 && plan.tp3 > plan.tp2, 'TP ladder');
  assert(plan.leverage === 1, 'spot leverage 1');
  assert(plan.liquidation == null, 'no liquidation on spot');
  assert(plan.qty > 0 && plan.margin > 0, 'size positive');
  assert(plan.breakEven > entry, 'BE above entry (fees)');
}

/* 3) Spot short must fail */
{
  const plan = TXCalc.buildPlan({
    entry: 50000, side: -1, spot: true, atr: 400, balance: 2000, riskPct: 1
  });
  assert(plan.ok === false && plan.error === 'SPOT_NO_SHORT', 'spot short rejected');
}

/* 4) Futures short plan */
{
  const plan = TXCalc.buildPlan({
    entry: 50000, side: -1, spot: false, atr: 500, balance: 3000, riskPct: 1, maxLeverage: 10
  });
  assert(plan.ok === true, 'fut short ok');
  assert(plan.sl > plan.entry, 'short SL above');
  assert(plan.liquidation > plan.entry, 'short liq above entry');
  assert(plan.leverage >= 1 && plan.leverage <= 10, 'lev bounded');
}

/* 5) Risk consistency: riskCash ≈ qty * stopDist */
{
  const entry = 100, stopDist = 2, bal = 1000, riskPct = 1;
  const sz = TXCalc.positionSize({ balance: bal, riskPct, entry, stopDist, futures: false });
  assert(Math.abs(sz.riskCash - bal * riskPct / 100) < 1e-6 || sz.notional <= bal + 1e-9,
    'risk cash matches or clamped to balance');
  assert(Math.abs(sz.qty * stopDist - sz.riskCash) < 1e-6, 'qty * stopDist = riskCash');
}

/* 6) Chain: structure score informs side for plan */
{
  const R = makeTrend(100, true, 1000);
  const a = TXStructure.analyze(R);
  const side = a.bias >= 0 ? 1 : -1;
  const entry = R[R.length - 1][3];
  const plan = TXCalc.buildPlan({
    entry, side, spot: side > 0, atr: entry * 0.01, balance: 1500, riskPct: 0.5
  });
  if (side > 0) {
    assert(plan.ok === true, 'bullish structure → long plan ok (spot)');
  } else {
    assert(plan.ok === true || plan.error === 'SPOT_NO_SHORT', 'bearish → fut or spot-reject');
  }
}

/* 7) Backtest metrics on synthetic R multiples */
{
  const rets = [1.5, -1, 2.5, -1, 1.5, 1.5, -1, 2.5];
  const m = TXCalc.backtestMetrics(rets);
  assert(m.n === 8, 'metrics n');
  assert(m.winRate === 62.5, 'win rate 5/8');
  assert(m.profitFactor > 1, 'PF > 1 on edge series');
  assert(m.expectancy > 0, 'positive expectancy');
  assert(isFinite(m.sharpe) && isFinite(m.sortino), 'sharpe/sortino finite');
}

/* 8) Invalid OHLC handling in structure */
{
  const bad = [[1, 0.5, 2, 1, 10, 1]]; // high < low invalid shape still shouldn't throw
  let threw = false;
  try { TXStructure.analyze(bad); } catch (e) { threw = true; }
  assert(!threw, 'structure does not throw on short/invalid series');
}

/* 9) Fees round-trip reduce net edge */
{
  const plan = TXCalc.buildPlan({
    entry: 100, side: 1, spot: true, atr: 2, balance: 1000, riskPct: 1, feeRate: 0.001, slippageRate: 0.0005
  });
  assert(plan.feesRoundTrip > 0 && plan.slipCost > 0, 'costs > 0');
  assert(plan.breakEven > 100, 'BE includes costs');
}

console.log('\n==============================');
console.log(`Integration: ${passed} passed, ${failed} failed`);
console.log('==============================\n');
process.exit(failed ? 1 : 0);
