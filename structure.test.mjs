/**
 * Unit tests for TXStructure — market structure on synthetic OHLCV
 * Run: node tests/structure.test.mjs
 */
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
const require = createRequire(import.meta.url);
const __dirname = dirname(fileURLToPath(import.meta.url));
const S = require(join(__dirname, '..', 'structure.js'));

let passed = 0, failed = 0;
function assert(cond, msg) {
  if (cond) { passed++; console.log('  ✓', msg); }
  else { failed++; console.error('  ✗', msg); }
}

/** Generate simple trending bars: [o,h,l,c,v,t] */
function makeTrend(n, up = true, start = 100) {
  const R = [];
  let p = start;
  for (let i = 0; i < n; i++) {
    const drift = up ? 0.4 : -0.4;
    const o = p;
    const c = p + drift + (Math.random() - 0.5) * 0.3;
    const h = Math.max(o, c) + 0.3;
    const l = Math.min(o, c) - 0.3;
    R.push([o, h, l, c, 1000 + i * 10, 1700000000 + i * 3600]);
    p = c;
  }
  return R;
}

function makeRange(n, mid = 100) {
  const R = [];
  for (let i = 0; i < n; i++) {
    const o = mid + Math.sin(i / 3) * 2;
    const c = mid + Math.sin(i / 3 + 0.5) * 2;
    const h = Math.max(o, c) + 0.5;
    const l = Math.min(o, c) - 0.5;
    R.push([o, h, l, c, 800, 1700000000 + i * 3600]);
  }
  return R;
}

console.log('\n=== TXStructure Unit Tests ===\n');

console.log('API surface');
assert(typeof S.analyze === 'function', 'analyze');
assert(typeof S.marketStructure === 'function', 'marketStructure');
assert(typeof S.fairValueGaps === 'function', 'fairValueGaps');
assert(typeof S.orderBlocks === 'function', 'orderBlocks');
assert(typeof S.liquiditySweeps === 'function', 'liquiditySweeps');
assert(typeof S.vwap === 'function', 'vwap');
assert(typeof S.volumeProfile === 'function', 'volumeProfile');
assert(typeof S.regime === 'function', 'regime');
assert(typeof S.rsiDivergence === 'function', 'rsiDivergence');
assert(typeof S.falseBreakouts === 'function', 'falseBreakouts');

console.log('\nempty / short series');
{
  const a = S.analyze([]);
  assert(a && a.ok === false || a.score != null, 'analyze empty safe');
  const ms = S.marketStructure([]);
  assert(ms.bias === 0 && ms.bos === 0, 'structure empty → neutral');
}

console.log('\nuptrend structure');
{
  const R = makeTrend(80, true, 100);
  // force last close above last swing high to trigger BOS-ish
  const ms = S.marketStructure(R);
  assert(ms.bias === 1 || ms.bias === 0, 'uptrend bias non-bearish');
  const reg = S.regime(R);
  assert(reg && reg.name, 'regime has name');
  const a = S.analyze(R);
  assert(a.ok === true, 'analyze ok on trend');
  assert(Array.isArray(a.reasons), 'reasons array');
  assert(a.structure, 'has structure');
  assert(a.regime, 'has regime');
}

console.log('\ndowntrend');
{
  const R = makeTrend(80, false, 200);
  const a = S.analyze(R);
  assert(a.ok === true, 'analyze downtrend ok');
}

console.log('\nrange regime');
{
  const R = makeRange(100, 150);
  const reg = S.regime(R);
  assert(reg.name === 'range' || reg.name === 'volatile' || reg.name === 'trend', 'regime classified');
}

console.log('\nFVG / OB / sweeps return arrays');
{
  const R = makeTrend(100, true);
  assert(Array.isArray(S.fairValueGaps(R)), 'fvg array');
  assert(Array.isArray(S.orderBlocks(R)), 'ob array');
  assert(Array.isArray(S.liquiditySweeps(R)), 'sweeps array');
}

console.log('\nVWAP & Volume Profile');
{
  const R = makeTrend(60, true);
  const v = S.vwap(R, 40);
  assert(typeof v === 'number' && v > 0, 'vwap number');
  const vp = S.volumeProfile(R, 12, 50);
  assert(vp && (vp.poc != null || vp.bins), 'volume profile shape');
}


console.log('\nfalseBreakouts returns array');
{
  const R = makeTrend(80, true);
  assert(Array.isArray(S.falseBreakouts(R)), 'fb array');
}

console.log('\n==============================');
console.log(`Result: ${passed} passed, ${failed} failed`);
console.log('==============================\n');
process.exit(failed ? 1 : 0);
