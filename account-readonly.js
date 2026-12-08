/**
 * Cloudflare Worker skeleton — READ-ONLY account snapshot (NO ORDERS)
 *
 * Secrets (wrangler secret put):
 *   BINANCE_API_KEY      (read-only key, NO withdraw)
 *   BINANCE_API_SECRET   (optional; only if exchange requires signed GET)
 *
 * Environment:
 *   TRADING_ENABLED must be "false" (hard reject otherwise for any trade path)
 *
 * This file intentionally has NO /order routes.
 * Deploy only after you understand exchange key permissions.
 */
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method !== 'GET') return json({ error: 'method_not_allowed' }, 405);

    if ((env.TRADING_ENABLED || 'false') === 'true') {
      /* Fail closed: this worker must never enable trading by accident */
      return json({ error: 'misconfigured', note: 'TRADING_ENABLED must stay false on this worker' }, 500);
    }

    const route = url.pathname.replace(/\/+$/, '');
    if (route === '/health') {
      return json({
        ok: true,
        mode: 'account-read-only',
        trading: false,
        hasKey: !!(env.BINANCE_API_KEY)
      });
    }

    if (route === '/balance') {
      if (!env.BINANCE_API_KEY) {
        return json({ error: 'Data Unavailable', reason: 'no_api_key_configured' }, 503);
      }
      /* Placeholder: real signed request would go here using server-side secret only.
         Returning unavailable until explicitly implemented and tested. */
      return json({
        status: 'Data Unavailable',
        note: 'Signed balance fetch not activated in this skeleton. Keys stay on the server only.',
        trading: false
      }, 501);
    }

    return json({
      error: 'not_found',
      note: 'Only /health and /balance. No order, withdraw, or transfer routes exist.'
    }, 404);
  }
};

function json(obj, status) {
  return new Response(JSON.stringify(obj), {
    status: status || 200,
    headers: {
      'content-type': 'application/json',
      'access-control-allow-origin': '*',
      'x-td-mode': 'account-read-only',
      'x-td-trading': 'false'
    }
  });
}
