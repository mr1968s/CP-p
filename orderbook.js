/* orderbook.js — تحلیل عمق بازار از دادهٔ واقعی order book
   ورودی: { bids: [[price, qty], ...], asks: [[price, qty], ...] }
   بدون داده → status unavailable (عدد ساختگی تولید نمی‌شود) */
(function (root) {
  'use strict';
  var TRf = function (a, b) { return root.TR ? root.TR(a, b) : a; };

  function toLevels(arr) {
    if (!Array.isArray(arr)) return [];
    return arr.map(function (x) {
      var p = +x[0], q = +x[1];
      return isFinite(p) && isFinite(q) && p > 0 && q >= 0 ? [p, q] : null;
    }).filter(Boolean);
  }

  /**
   * تحلیل خالص عمق
   */
  function analyze(book, opts) {
    opts = opts || {};
    var topN = Math.max(5, Math.min(50, opts.topN || 20));
    if (!book || (!book.bids && !book.asks)) {
      return { ok: false, status: 'unavailable', reason: 'no_book' };
    }
    var bids = toLevels(book.bids).sort(function (a, b) { return b[0] - a[0]; }).slice(0, topN);
    var asks = toLevels(book.asks).sort(function (a, b) { return a[0] - b[0]; }).slice(0, topN);
    if (!bids.length || !asks.length) {
      return { ok: false, status: 'unavailable', reason: 'empty_sides' };
    }

    var bestBid = bids[0][0], bestAsk = asks[0][0];
    if (!(bestAsk > bestBid)) {
      return { ok: false, status: 'unavailable', reason: 'crossed_or_invalid' };
    }
    var mid = (bestBid + bestAsk) / 2;
    var spread = bestAsk - bestBid;
    var spreadBps = mid > 0 ? (spread / mid) * 10000 : 0;

    var bidVol = 0, askVol = 0, i;
    for (i = 0; i < bids.length; i++) bidVol += bids[i][1];
    for (i = 0; i < asks.length; i++) askVol += asks[i][1];
    var total = bidVol + askVol;
    var imbalance = total > 0 ? (bidVol - askVol) / total : 0; /* -1..+1 */

    /* فشار تجمعی تا 0.5% از mid */
    var band = mid * (opts.bandPct != null ? opts.bandPct : 0.005);
    var bidNear = 0, askNear = 0;
    for (i = 0; i < bids.length; i++) {
      if (mid - bids[i][0] <= band) bidNear += bids[i][1];
    }
    for (i = 0; i < asks.length; i++) {
      if (asks[i][0] - mid <= band) askNear += asks[i][1];
    }
    var nearTotal = bidNear + askNear;
    var nearImbalance = nearTotal > 0 ? (bidNear - askNear) / nearTotal : 0;

    /* سیگنال محتاطانه — نه پیش‌بینی قطعی */
    var bias = 0;
    if (imbalance > 0.25 && nearImbalance > 0.15) bias = 1;
    else if (imbalance < -0.25 && nearImbalance < -0.15) bias = -1;

    var liquidity = 'normal';
    if (spreadBps > 15) liquidity = 'thin';
    else if (spreadBps < 3 && total > 0) liquidity = 'tight';

    return {
      ok: true,
      status: 'ok',
      bestBid: bestBid,
      bestAsk: bestAsk,
      mid: mid,
      spread: spread,
      spreadBps: spreadBps,
      bidVol: bidVol,
      askVol: askVol,
      imbalance: imbalance,
      nearImbalance: nearImbalance,
      bias: bias,
      liquidity: liquidity,
      levels: { bids: bids.length, asks: asks.length },
      note: TRf(
        'عمق لحظه‌ای است و به‌تنهایی سیگنال ورود نیست.',
        'Depth is instantaneous and not an entry signal alone.'
      )
    };
  }

  function renderCard(res, sym) {
    if (!res || !res.ok) {
      return '<div class="c"><h2>📘 ' + TRf('عمق بازار', 'Order book depth') + '</h2>' +
        '<div class="warn-box">Data Unavailable' +
        (res && res.reason ? ' · ' + res.reason : '') + '</div></div>';
    }
    var imb = (res.imbalance * 100).toFixed(1);
    var biasTxt = res.bias > 0 ? '<span class="G">BID pressure</span>'
      : res.bias < 0 ? '<span class="R">ASK pressure</span>'
        : '<span class="Y">Balanced</span>';
    return '<div class="c"><h2>📘 ' + TRf('عمق بازار', 'Order book depth') +
      (sym ? ' · ' + sym : '') + '</h2>' +
      '<div class="sg"><span>Best Bid / Ask</span><b dir="ltr">' + res.bestBid + ' / ' + res.bestAsk + '</b></div>' +
      '<div class="sg"><span>Spread</span><b dir="ltr">' + res.spreadBps.toFixed(2) + ' bps</b></div>' +
      '<div class="sg"><span>' + TRf('عدم‌تعادل حجم', 'Volume imbalance') + '</span><b dir="ltr">' + imb + '%</b></div>' +
      '<div class="sg"><span>' + TRf('فشار نزدیک mid', 'Near-mid pressure') + '</span><b>' + biasTxt + '</b></div>' +
      '<div class="sg"><span>Liquidity</span><b>' + res.liquidity + '</b></div>' +
      '<div class="mu">' + res.note + '</div></div>';
  }

  var API = { analyze: analyze, renderCard: renderCard };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.TXOrderBook = API;
})(typeof window !== 'undefined' ? window : global);
