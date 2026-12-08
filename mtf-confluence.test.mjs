import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
const M = createRequire(import.meta.url)(join(dirname(fileURLToPath(import.meta.url)), '..', 'mtf-confluence.js'));

let passed = 0, failed = 0;
function assert(c, m) { if (c) { passed++; console.log('  ✓', m); } else { failed++; console.error('  ✗', m); } }

console.log('\n=== MTF Confluence Tests ===\n');

/* Higher TF outweighs noisy lower TFs */
{
  const items = [
    { tf: '5m', bias: -1, score: 6 },
    { tf: '15m', bias: -1, score: 5 },
    { tf: '1h', bias: 1, score: 5 },
    { tf: '4h', bias: 1, score: 6 },
    { tf: '1d', bias: 1, score: 7 }
  ];
  const r = M.evaluate(items, { threshold: 4 });
  assert(r.dir === 1, 'HTF weight forces long despite 5m/15m short');
  assert(r.htfAligned === true, 'htf aligned');
  assert(r.ratio >= 0.55, 'weight ratio ≥ 55%');
}

/* Equal count but weight decides */
{
  const items = [
    { tf: '5m', bias: 1, score: 8 },
    { tf: '15m', bias: 1, score: 8 },
    { tf: '1h', bias: -1, score: 5 },
    { tf: '4h', bias: -1, score: 5 },
    { tf: '1d', bias: -1, score: 6 }
  ];
  const r = M.evaluate(items);
  assert(r.dir === -1, 'daily+4h short beats two strong lower longs by weight');
}

/* Spot short blocked */
{
  const items = [
    { tf: '15m', bias: -1, score: 6 },
    { tf: '1h', bias: -1, score: 6 },
    { tf: '4h', bias: -1, score: 6 },
    { tf: '1d', bias: -1, score: 6 },
    { tf: '5m', bias: -1, score: 5 }
  ];
  const r = M.evaluate(items, { market: 'spot' });
  assert(r.dir === -1 && r.allowed === false && r.blockedSpotShort, 'spot short blocked');
}

/* News blackout */
{
  const items = [
    { tf: '1h', bias: 1, score: 7, calBlock: true },
    { tf: '4h', bias: 1, score: 7 },
    { tf: '1d', bias: 1, score: 7 },
    { tf: '15m', bias: 1, score: 5 },
    { tf: '5m', bias: 1, score: 5 }
  ];
  const r = M.evaluate(items);
  assert(r.newsBlocked && !r.allowed, 'news blocks gate');
}

/* Weak scores → not allowed */
{
  const items = [
    { tf: '5m', bias: 1, score: 1 },
    { tf: '15m', bias: 1, score: 1 },
    { tf: '1h', bias: 1, score: 1 },
    { tf: '4h', bias: 1, score: 1 },
    { tf: '1d', bias: 1, score: 1 }
  ];
  const r = M.evaluate(items, { threshold: 4, minStrong: 2 });
  assert(r.dir === 1 && r.allowed === false, 'direction without strength → blocked');
}

/* Clear long pass */
{
  const items = [
    { tf: '5m', bias: 1, score: 5 },
    { tf: '15m', bias: 1, score: 5 },
    { tf: '1h', bias: 1, score: 6 },
    { tf: '4h', bias: 1, score: 6 },
    { tf: '1d', bias: 1, score: 7 }
  ];
  const r = M.evaluate(items, { market: 'both' });
  assert(r.allowed && r.dir === 1 && r.htfAligned, 'clean long passes gate');
  assert(r.conf >= 50, 'conf meaningful');
}

console.log('\n==============================');
console.log(`MTF: ${passed} passed, ${failed} failed`);
console.log('==============================\n');
process.exit(failed ? 1 : 0);
