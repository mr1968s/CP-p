/**
 * Cloudflare Worker — READ-ONLY market data proxy (skeleton)
 *
 * Purpose:
 *  - Optional CORS/geo bridge for public klines / premiumIndex endpoints
 *  - NEVER accepts or stores exchange API secrets
 *  - NEVER places, cancels, or signs trading orders
 *
 * Deploy (example):
 *  npx wrangler deploy worker/readonly-proxy.js --name td-readonly-proxy
 *
 * Client usage (future):
 *  fetch('https://td-readonly-proxy.<account>.workers.dev/klines?symbol=BTCUSDT&interval=1h')
 *
 * Security rules (hard):
 *  - No Authorization headers forwarded to exchanges for trading
 *  - No /order, /account, /withdraw paths
 *  - Rate-limit by CF client IP
 */
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method !== 'GET') {
      return json({ error: 'method_not_allowed' }, 405);
    }

    // Allowlist only public market endpoints
    const route = url.pathname.replace(/\/+$/, '');
    if (route === '/health') {
      return json({ ok: true, mode: 'read-only', trading: false, routes: ['/klines','/premiumIndex','/depth','/health'] });
    }
    if (!['/klines','/premiumIndex','/depth'].includes(route)) {
      return json({ error: 'not_found', note: 'Only /klines, /premiumIndex, /depth, /health. No trading routes exist.' }, 404);
    }
    const symbol = (url.searchParams.get('symbol') || '').toUpperCase();
    const interval = url.searchParams.get('interval') || '1h';
    if (!/^[A-Z0-9]{3,20}$/.test(symbol)) {
      return json({ error: 'bad_symbol' }, 400);
    }

    const allowIntervals = new Set(['5m', '15m', '1h', '4h', '1d']);
    if (!allowIntervals.has(interval)) {
      return json({ error: 'bad_interval' }, 400);
    }

    let upstream;
    if (route === '/klines') {
      upstream = `https://data-api.binance.vision/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=300`;
    } else if (route === '/premiumIndex') {
      upstream = `https://fapi.binance.com/fapi/v1/premiumIndex?symbol=${symbol}`;
    } else if (route === '/depth') {
      const limit = Math.min(50, Math.max(5, parseInt(url.searchParams.get('limit') || '20', 10) || 20));
      upstream = `https://data-api.binance.vision/api/v3/depth?symbol=${symbol}&limit=${limit}`;
    } else {
      return json({
        error: 'not_found',
        note: 'Only /klines, /premiumIndex, /depth, /health. No trading routes exist.'
      }, 404);
    }

    try {
      const r = await fetch(upstream, {
        headers: { Accept: 'application/json' },
        cf: { cacheTtl: 15, cacheEverything: true }
      });
      if (!r.ok) return json({ error: 'upstream', status: r.status }, 502);
      const body = await r.text();
      return new Response(body, {
        status: 200,
        headers: {
          'content-type': 'application/json',
          'access-control-allow-origin': '*',
          'cache-control': 'public, max-age=15',
          'x-td-mode': 'read-only'
        }
      });
    } catch (e) {
      return json({ error: 'upstream_failed', message: String(e && e.message || e) }, 502);
    }
  }
};

function json(obj, status) {
  return new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: {
      'content-type': 'application/json',
      'access-control-allow-origin': '*'
    }
  });
}
