/**
 * Unit tests for TXCalc — pure financial math
 * Run: node tests/calc.test.mjs
 */
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
const require = createRequire(import.meta.url);
const __dirname = dirname(fileURLToPath(import.meta.url));
const TXCalc = require(join(__dirname, '..', 'calc.js'));

let passed = 0, failed = 0;
function assert(cond, msg) {
  if (cond) { passed++; console.log('  ✓', msg); }
  else { failed++; console.error('  ✗', msg); }
}
function almost(a, b, eps = 1e-6) { return Math.abs(a - b) <= eps; }

console.log('\n=== TXCalc Unit Tests ===\n');

// --- pct ---
console.log('pct');
assert(almost(TXCalc.pct(110, 100), 10), 'pct +10%');
assert(almost(TXCalc.pct(90, 100), -10), 'pct -10%');
assert(TXCalc.pct(0, 0) === 0, 'pct zero denom');

// --- positionSize spot ---
console.log('\npositionSize (spot)');
{
  const r = TXCalc.positionSize({ balance: 1000, riskPct: 1, entry: 100, stopDist: 2, futures: false });
  assert(almost(r.qty, 5), 'spot qty = riskCash/stopDist → 10/2=5');
  assert(almost(r.notional, 500), 'spot notional');
  assert(almost(r.margin, 500), 'spot margin = notional');
  assert(r.leverage === 1, 'spot leverage forced 1');
}
{
  const r = TXCalc.positionSize({ balance: 100, riskPct: 1, entry: 100, stopDist: 2, futures: false });
  // riskCash=1, qty would be 0.5, notional=50 ≤ bal → ok
  assert(almost(r.qty, 0.5), 'small bal qty');
}
{
  const r = TXCalc.positionSize({ balance: 100, riskPct: 50, entry: 100, stopDist: 1, futures: false });
  // riskCash=50, qty=50, notional=5000 > bal → clamp
  assert(r.notional <= 100 + 1e-9, 'spot notional clamped to balance');
}

// --- positionSize futures ---
console.log('\npositionSize (futures)');
{
  const r = TXCalc.positionSize({ balance: 1000, riskPct: 1, entry: 50000, stopDist: 500, leverage: 10, futures: true });
  assert(almost(r.riskCash, 10), 'fut riskCash');
  assert(almost(r.qty, 10 / 500), 'fut qty');
  assert(r.margin <= 1000 + 1e-9, 'fut margin ≤ balance');
}

// --- buildPlan: spot no short ---
console.log('\nbuildPlan spot no-short');
{
  const r = TXCalc.buildPlan({ entry: 100, side: -1, spot: true, atr: 1, balance: 1000, riskPct: 1 });
  assert(r.ok === false && r.error === 'SPOT_NO_SHORT', 'spot short rejected');
}
{
  const r = TXCalc.buildPlan({ entry: 100, side: 1, spot: true, atr: 2, balance: 1000, riskPct: 1 });
  assert(r.ok === true, 'spot long ok');
  assert(r.side === 1, 'side long');
  assert(r.sl < r.entry, 'SL below entry for long');
  assert(r.tp1 > r.entry, 'TP1 above entry');
  assert(r.tp2 > r.tp1 && r.tp3 > r.tp2, 'TP ladder ascending');
  assert(r.leverage === 1, 'spot lev=1');
  assert(r.liquidation == null, 'no liq on spot');
}

// --- buildPlan futures ---
console.log('\nbuildPlan futures');
{
  const r = TXCalc.buildPlan({ entry: 50000, side: 1, spot: false, atr: 500, balance: 2000, riskPct: 1, maxLeverage: 20 });
  assert(r.ok === true, 'fut plan ok');
  assert(r.leverage >= 1 && r.leverage <= 20, 'lev bounded');
  assert(r.liquidation != null && r.liquidation < r.entry, 'long liq below entry');
  assert(r.breakEven > r.entry, 'long BE above entry (fees+slip)');
  assert(r.feesRoundTrip > 0 && r.slipCost > 0, 'costs positive');
}
{
  const r = TXCalc.buildPlan({ entry: 50000, side: -1, spot: false, atr: 500, balance: 2000, riskPct: 1 });
  assert(r.ok === true, 'fut short ok');
  assert(r.sl > r.entry, 'short SL above');
  assert(r.tp1 < r.entry, 'short TP1 below');
  assert(r.liquidation > r.entry, 'short liq above entry');
}

// --- breakEvenPrice ---
console.log('\nbreakEvenPrice');
{
  const be = TXCalc.breakEvenPrice(100, 1, 0.001, 0.0003);
  assert(be > 100, 'long BE > entry');
  const beS = TXCalc.breakEvenPrice(100, -1, 0.001, 0.0003);
  assert(beS < 100, 'short BE < entry');
}

// --- approxLiquidation ---
console.log('\napproxLiquidation');
{
  const liqL = TXCalc.approxLiquidation(100, 1, 10, 0.004);
  assert(liqL < 100 && liqL > 0, 'long liq in (0, entry)');
  const liqS = TXCalc.approxLiquidation(100, -1, 10, 0.004);
  assert(liqS > 100, 'short liq > entry');
}

// --- estimateFee / Funding ---
console.log('\nestimateFee / estimateFunding');
if (typeof TXCalc.estimateFee === 'function') {
  const f = TXCalc.estimateFee(10000, 0.0005);
  assert(almost(f, 5), 'fee 0.05% of 10k = 5');
}
if (typeof TXCalc.estimateFunding === 'function') {
  const fu = TXCalc.estimateFunding(10000, 0.01, 8); // 0.01% per 8h period example
  assert(typeof fu === 'number', 'funding returns number');
}

// --- backtestMetrics ---
console.log('\nbacktestMetrics');
{
  const rets = [1, -0.5, 1.2, -0.3, 0.8, -0.4, 1.5, -0.2]; // R-multiples
  const m = TXCalc.backtestMetrics(rets);
  assert(m.n === 8, 'n trades');
  assert(m.winRate > 0 && m.winRate <= 100, 'winRate range');
  assert(m.profitFactor > 0, 'PF positive');
  assert(m.maxDD >= 0, 'maxDD >= 0');
  assert(typeof m.sharpe === 'number', 'sharpe');
  assert(typeof m.sortino === 'number', 'sortino');
  assert(typeof m.expectancy === 'number', 'expectancy');
}
{
  const m = TXCalc.backtestMetrics([]);
  assert(m.n === 0, 'empty series n=0');
}

// --- invalid inputs throw or safe ---
console.log('\ninvalid / edge');
try {
  TXCalc.positionSize({ balance: NaN, riskPct: 1, entry: 100, stopDist: 1 });
  assert(false, 'should throw on NaN');
} catch (e) {
  assert(true, 'throws on invalid number');
}
{
  const r = TXCalc.positionSize({ balance: 0, riskPct: 1, entry: 100, stopDist: 1, futures: false });
  assert(r.qty === 0, 'zero balance → zero qty');
}


console.log('\napplyTradeCosts');
{
  const raw = [1.5, -1, 2];
  const net = TXCalc.applyTradeCosts(raw, 0.1);
  assert(almost(net[0], 1.4) && almost(net[1], -1.1) && almost(net[2], 1.9), 'cost haircut 0.1R');
  const m = TXCalc.backtestMetricsWithCosts(raw, 0.1);
  assert(m.n === 3 && m.expectancy < TXCalc.backtestMetrics(raw).expectancy, 'net expectancy lower than gross');
}

console.log('\n==============================');
console.log(`Result: ${passed} passed, ${failed} failed`);
console.log('==============================\n');
process.exit(failed ? 1 : 0);
