import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
const OB = createRequire(import.meta.url)(join(dirname(fileURLToPath(import.meta.url)), '..', 'orderbook.js'));

let passed = 0, failed = 0;
function assert(c, m) { if (c) { passed++; console.log('  ✓', m); } else { failed++; console.error('  ✗', m); } }

console.log('\n=== OrderBook Tests ===\n');

assert(OB.analyze(null).ok === false, 'null book unavailable');
assert(OB.analyze({ bids: [], asks: [] }).ok === false, 'empty unavailable');

{
  const book = {
    bids: [['100', '2'], ['99.5', '3'], ['99', '1']],
    asks: [['100.2', '1'], ['100.5', '4'], ['101', '2']]
  };
  const r = OB.analyze(book);
  assert(r.ok === true, 'valid book ok');
  assert(r.bestBid === 100 && r.bestAsk === 100.2, 'best bid/ask');
  assert(r.spread > 0 && r.spreadBps > 0, 'spread positive');
  assert(r.bidVol === 6 && r.askVol === 7, 'volumes');
  assert(r.imbalance < 0, 'more ask vol → negative imbalance');
  assert(['thin', 'normal', 'tight'].indexOf(r.liquidity) >= 0, 'liquidity label');
}

{
  const book = {
    bids: [['100', '50'], ['99', '50']],
    asks: [['100.05', '1'], ['100.1', '1']]
  };
  const r = OB.analyze(book);
  assert(r.ok && r.imbalance > 0.25, 'bid-heavy imbalance');
  assert(r.bias === 1, 'bid pressure bias');
}

{
  const book = {
    bids: [['100', '1']],
    asks: [['99', '1']] // crossed
  };
  assert(OB.analyze(book).ok === false, 'crossed book rejected');
}

{
  const html = OB.renderCard({ ok: false, reason: 'no_book' });
  assert(html.indexOf('Data Unavailable') >= 0, 'render unavailable');
  const html2 = OB.renderCard(OB.analyze({
    bids: [['10', '1']], asks: [['10.1', '1']]
  }), 'BTCUSDT');
  assert(html2.indexOf('BTCUSDT') >= 0 && html2.indexOf('Spread') >= 0, 'render ok card');
}

console.log('\n==============================');
console.log(`OrderBook: ${passed} passed, ${failed} failed`);
console.log('==============================\n');
process.exit(failed ? 1 : 0);
