import worker, { parseFilters } from '../_worker.js';
let ok = 0, bad = 0;
const t = (n, c) => { c ? ok++ : bad++; console.log(c ? '  ✓' : '  ✗', n); };
console.log('\n=== Pages Worker Tests ===\n');
const spotInfo = { symbols: [{ symbol: 'BTCUSDT', status: 'TRADING', filters: [
  { filterType: 'PRICE_FILTER', tickSize: '0.01000000' }, { filterType: 'LOT_SIZE', minQty: '0.00001000', stepSize: '0.00001000' },
  { filterType: 'NOTIONAL', minNotional: '5.00000000' }] }] };
const futInfo = { symbols: [{ symbol: 'ETHUSDT', status: 'TRADING', filters: [
  { filterType: 'PRICE_FILTER', tickSize: '0.01' }, { filterType: 'LOT_SIZE', minQty: '0.001', stepSize: '0.001' },
  { filterType: 'MIN_NOTIONAL', notional: '20' }] }, { symbol: 'XXX', filters: [] }] };
const calls = [];
globalThis.fetch = async (u) => {
  calls.push(String(u));
  if (u.includes('/exchangeInfo') && u.includes('fapi')) return new Response(JSON.stringify(futInfo));
  if (u.includes('/exchangeInfo')) return new Response(JSON.stringify(spotInfo));
  if (u.includes('fail')) return new Response('x', { status: 500 });
  return new Response(JSON.stringify([[1, 2]]));
};
const env = { ASSETS: { fetch: async () => new Response('static', { status: 200 }) } };
const g = async (p, m = 'GET') => { const r = await worker.fetch(new Request('https://a.pages.dev' + p, { method: m }), env); return [r.status, await r.text(), r.headers]; };

let r = await g('/api/health'); t('health 200 no symbol', r[0] === 200 && JSON.parse(r[1]).trading === false);
r = await g('/');                t('static passes to ASSETS', r[1] === 'static');
r = await g('/api/klines?symbol=BTCUSDT&interval=1h'); t('klines ok', r[0] === 200 && calls.at(-1).includes('data-api.binance.vision'));
r = await g('/api/klines?symbol=BTCUSDT&interval=2m');  t('bad interval 400', r[0] === 400);
r = await g('/api/klines?symbol=BTC%26x');              t('bad symbol 400', r[0] === 400);
r = await g('/api/depth?symbol=BTCUSDT&limit=999');     t('depth limit capped 50', calls.at(-1).endsWith('limit=50'));
r = await g('/api/order?symbol=BTCUSDT');               t('/api/order 404', r[0] === 404);
r = await g('/api/klines?symbol=BTCUSDT', 'POST');      t('POST 405', r[0] === 405);
r = await g('/api/exchangeInfo?symbol=BTCUSDT&market=spot'); let j = JSON.parse(r[1]);
t('spot filters parsed', j.stepSize === 0.00001 && j.tickSize === 0.01 && j.minNotional === 5);
r = await g('/api/exchangeInfo?symbol=ETHUSDT&market=futures'); j = JSON.parse(r[1]);
t('futures filters parsed', j.stepSize === 0.001 && j.minNotional === 20 && j.market === 'futures');
r = await g('/api/exchangeInfo?symbol=NOPEUSDT&market=futures'); t('unknown symbol 404', r[0] === 404);
t('parseFilters rejects bad data', parseFilters({ symbols: [{ symbol: 'A', filters: [] }] }, 'A', 'spot') === null);
r = await g('/api/health'); t('security headers', r[2].get('x-content-type-options') === 'nosniff' && r[2].get('x-frame-options') === 'DENY');
globalThis.fetch = async () => new Response('x', { status: 503 });
r = await g('/api/premiumIndex?symbol=BTCUSDT'); t('upstream failure → 502', r[0] === 502);
console.log('\n==============================\nWorker: ' + ok + ' passed, ' + bad + ' failed\n==============================');
process.exit(bad ? 1 : 0);
