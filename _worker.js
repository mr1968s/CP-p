/**
 * Cloudflare Pages — Advanced Mode Worker (فقط‌خواندنی، بدون کلید، بدون سفارش)
 * با _routes.json فقط مسیرهای /api/* به این Worker می‌رسند؛ فایل‌های استاتیک مستقیم از Pages سرو می‌شوند.
 *
 *  GET /api/health
 *  GET /api/klines?symbol=BTCUSDT&interval=1h
 *  GET /api/depth?symbol=BTCUSDT&limit=20
 *  GET /api/premiumIndex?symbol=BTCUSDT          (Funding — Binance Futures)
 *  GET /api/exchangeInfo?symbol=BTCUSDT&market=spot|futures   (stepSize/tickSize/minNotional)
 */
const INTERVALS = new Set(['5m', '15m', '1h', '4h', '1d']);
const SPOT = 'https://data-api.binance.vision/api/v3';
const FUT = 'https://fapi.binance.com/fapi/v1';

const SEC = {
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'x-td-mode': 'read-only'
};

function json(obj, status = 200, ttl = 0) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': ttl ? 'public, max-age=' + ttl : 'no-store', ...SEC }
  });
}

async function upstream(url, ttl) {
  const r = await fetch(url, { headers: { Accept: 'application/json' }, cf: { cacheTtl: ttl, cacheEverything: true } });
  if (!r.ok) return { err: json({ error: 'upstream', status: r.status }, 502) };
  try { return { data: await r.json() }; } catch (e) { return { err: json({ error: 'bad_upstream_json' }, 502) }; }
}

/** استخراج فیلترهای معامله از پاسخ exchangeInfo (اسپات یا فیوچرز) */
export function parseFilters(info, symbol, market) {
  const s = info && Array.isArray(info.symbols) ? info.symbols.find((x) => x.symbol === symbol) : null;
  if (!s) return null;
  const f = (t) => (s.filters || []).find((x) => x.filterType === t) || {};
  const lot = f('LOT_SIZE'), price = f('PRICE_FILTER');
  const notional = market === 'futures' ? f('MIN_NOTIONAL').notional : (f('NOTIONAL').minNotional || f('MIN_NOTIONAL').minNotional);
  const num = (v) => (v == null || v === '' ? null : +v);
  const out = {
    symbol, market,
    status: s.status || null,
    stepSize: num(lot.stepSize), minQty: num(lot.minQty),
    tickSize: num(price.tickSize), minNotional: num(notional)
  };
  if (!(out.stepSize > 0) || !(out.tickSize > 0)) return null;
  return out;
}

export async function handleApi(request) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return json({ error: 'method_not_allowed' }, 405);
  const url = new URL(request.url);
  const route = url.pathname.replace(/^\/api/, '').replace(/\/+$/, '') || '/';
  if (route === '/health') return json({ ok: true, mode: 'read-only', trading: false, routes: ['/klines', '/depth', '/premiumIndex', '/exchangeInfo'] });

  if (!['/klines', '/depth', '/premiumIndex', '/exchangeInfo'].includes(route)) {
    return json({ error: 'not_found', note: 'Read-only market data only. No trading routes exist.' }, 404);
  }
  const symbol = (url.searchParams.get('symbol') || '').toUpperCase();
  if (!/^[A-Z0-9]{3,20}$/.test(symbol)) return json({ error: 'bad_symbol' }, 400);

  if (route === '/klines') {
    const interval = url.searchParams.get('interval') || '1h';
    if (!INTERVALS.has(interval)) return json({ error: 'bad_interval' }, 400);
    const u = await upstream(`${SPOT}/klines?symbol=${symbol}&interval=${interval}&limit=300`, 15);
    return u.err || json(u.data, 200, 15);
  }
  if (route === '/depth') {
    const limit = Math.min(50, Math.max(5, parseInt(url.searchParams.get('limit') || '20', 10) || 20));
    const u = await upstream(`${SPOT}/depth?symbol=${symbol}&limit=${limit}`, 5);
    return u.err || json(u.data, 200, 5);
  }
  if (route === '/premiumIndex') {
    const u = await upstream(`${FUT}/premiumIndex?symbol=${symbol}`, 30);
    return u.err || json(u.data, 200, 30);
  }
  /* exchangeInfo */
  const market = url.searchParams.get('market') === 'futures' ? 'futures' : 'spot';
  const base = market === 'futures' ? `${FUT}/exchangeInfo` : `${SPOT}/exchangeInfo?symbol=${symbol}`;
  const u = await upstream(base, 3600);
  if (u.err) return u.err;
  const out = parseFilters(u.data, symbol, market);
  return out ? json(out, 200, 3600) : json({ error: 'symbol_not_found', symbol, market }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      try { return await handleApi(request); } catch (e) { return json({ error: 'worker_error' }, 500); }
    }
    return env.ASSETS ? env.ASSETS.fetch(request) : new Response('Not found', { status: 404 });
  }
};
