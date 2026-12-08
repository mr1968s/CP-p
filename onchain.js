/* onchain.js — آنچین و مشتقات (فقط منابع عمومی و رایگان؛ بدون عدد ساختگی)
   موارد نیازمند ارائه‌دهندهٔ پولی (نهنگ، نت‌فلو، رزرو، ETF) عمداً Data Unavailable می‌مانند. */
(function (root) {
  'use strict';
  var TRf = function (a, b) { return root.TR ? root.TR(a, b) : a; };
  var FAPI = 'https://fapi.binance.com';

  var CAPABILITIES = [
    { id: 'funding', g: 'deriv', nameFa: 'نرخ فاندینگ (٪)', nameEn: 'Funding rate (%)' },
    { id: 'fundAvg', g: 'deriv', nameFa: 'میانگین فاندینگ ۳ روز (٪)', nameEn: '3-day avg funding (%)' },
    { id: 'basis', g: 'deriv', nameFa: 'بیس فیوچرز (Mark−Index)', nameEn: 'Futures basis (Mark−Index)' },
    { id: 'oi', g: 'deriv', nameFa: 'بهره باز', nameEn: 'Open interest' },
    { id: 'oiChg', g: 'deriv', nameFa: 'تغییر بهره باز ۲۴ساعته', nameEn: 'Open interest 24h change' },
    { id: 'ls', g: 'deriv', nameFa: 'نسبت لانگ/شورت (حساب‌ها)', nameEn: 'Long/Short ratio (accounts)' },
    { id: 'topLs', g: 'deriv', nameFa: 'لانگ/شورت تریدرهای برتر (پوزیشن)', nameEn: 'Top traders L/S (positions)' },
    { id: 'taker', g: 'flow', nameFa: 'نسبت خرید/فروش تهاجمی ۶ساعته', nameEn: 'Taker buy/sell ratio (6h)' },
    { id: 'liq', g: 'flow', nameFa: 'لیکوییدیشن‌های اخیر', nameEn: 'Recent liquidations' },
    { id: 'largeTx', g: 'flow', nameFa: 'معاملات بزرگ اسپات', nameEn: 'Large spot trades' },
    { id: 'btcNet', g: 'chain', nameFa: 'شبکه بیت‌کوین (mempool)', nameEn: 'Bitcoin network (mempool)' },
    { id: 'whale', g: 'paid', nameFa: 'ردیابی نهنگ', nameEn: 'Whale tracking' },
    { id: 'inflow', g: 'paid', nameFa: 'ورود به صرافی', nameEn: 'Exchange inflow' },
    { id: 'outflow', g: 'paid', nameFa: 'خروج از صرافی', nameEn: 'Exchange outflow' },
    { id: 'netflow', g: 'paid', nameFa: 'نت‌فلو صرافی', nameEn: 'Exchange netflow' },
    { id: 'reserves', g: 'paid', nameFa: 'رزرو صرافی', nameEn: 'Exchange reserves' },
    { id: 'etf', g: 'paid', nameFa: 'جریان ETF', nameEn: 'ETF netflows' }
  ];

  /* ---------- تحلیل‌گرهای خالص (قابل تست) ---------- */
  function num(v) { v = +v; return isFinite(v) ? v : null; }
  function byTs(a) { return a.slice().sort(function (x, y) { return (+x.timestamp || 0) - (+y.timestamp || 0); }); }
  function oiChange(hist) {
    if (!Array.isArray(hist) || hist.length < 2) return null;
    var h = byTs(hist), a = num(h[0].sumOpenInterest), b = num(h[h.length - 1].sumOpenInterest);
    return a > 0 && b !== null ? (b / a - 1) * 100 : null;
  }
  function takerRatio(arr, n) {
    if (!Array.isArray(arr) || !arr.length) return null;
    var v = byTs(arr).slice(-(n || 6)).map(function (r) { return num(r.buySellRatio); }).filter(function (x) { return x !== null; });
    return v.length ? v.reduce(function (s, x) { return s + x; }, 0) / v.length : null;
  }
  function fundingAvg(arr) {
    if (!Array.isArray(arr) || !arr.length) return null;
    var v = arr.map(function (r) { return num(r.fundingRate); }).filter(function (x) { return x !== null; });
    return v.length ? (v.reduce(function (s, x) { return s + x; }, 0) / v.length) * 100 : null;
  }
  function basisPct(p) {
    if (!p) return null;
    var m = num(p.markPrice), i = num(p.indexPrice);
    return m !== null && i > 0 ? ((m - i) / i) * 100 : null;
  }
  /** لیکوییدیشن OKX: posSide=long یعنی لانگ لیکوییده شد */
  function liqSummary(details, ctVal) {
    if (!Array.isArray(details) || !(ctVal > 0)) return null;
    var longUsd = 0, shortUsd = 0, n = 0;
    details.forEach(function (d) {
      var sz = num(d.sz), px = num(d.bkPx);
      if (sz === null || px === null) return;
      var usd = sz * ctVal * px; n++;
      if (d.posSide === 'long' || (d.posSide !== 'short' && d.side === 'sell')) longUsd += usd; else shortUsd += usd;
    });
    return n ? { longUsd: longUsd, shortUsd: shortUsd, n: n } : null;
  }
  /** m=true یعنی خریدار Maker بوده → فروشِ تهاجمی */
  function largeTrades(trades, thrUsd) {
    if (!Array.isArray(trades) || !trades.length) return null;
    var buy = 0, sell = 0, n = 0;
    trades.forEach(function (t) {
      var usd = num(t.p) * num(t.q);
      if (!(usd >= thrUsd)) return;
      n++; if (t.m) sell += usd; else buy += usd;
    });
    return { buyUsd: buy, sellUsd: sell, n: n, sample: trades.length };
  }
  function usd(v) {
    var a = Math.abs(v);
    return (a >= 1e9 ? (v / 1e9).toFixed(2) + 'B' : a >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : a >= 1e3 ? (v / 1e3).toFixed(1) + 'K' : v.toFixed(0)) + '$';
  }
  function sgn(v, d) { return (v > 0 ? '+' : '') + v.toFixed(d); }

  /* ---------- شبکه ---------- */
  function getJSON(url, ms) {
    if (typeof root.fetch !== 'function') return Promise.resolve(null);
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var t = ctl ? setTimeout(function () { ctl.abort(); }, ms || 9000) : null;
    return root.fetch(url, ctl ? { signal: ctl.signal } : {}).then(function (r) {
      if (t) clearTimeout(t); return r.ok ? r.json() : null;
    }).catch(function () { if (t) clearTimeout(t); return null; });
  }

  function snapshot(sym, tf) {
    sym = (sym || 'BTCUSDT').toUpperCase(); tf = tf || '1h';
    var base = sym.replace(/USDT$/, '');
    var snap = {
      symbol: sym, ts: Date.now(),
      items: CAPABILITIES.map(function (c) {
        return { id: c.id, group: c.g, name: TRf(c.nameFa, c.nameEn), status: 'unavailable', value: null, cls: '', source: null,
          note: c.g === 'paid' ? TRf('نیازمند ارائه‌دهندهٔ پولی', 'Requires a paid provider') : TRf('در دسترس نیست', 'Not available') };
      })
    };
    function set(id, value, source, cls) {
      if (value === null || value === undefined || (typeof value === 'number' && !isFinite(value))) return;
      for (var i = 0; i < snap.items.length; i++) if (snap.items[i].id === id) {
        snap.items[i].status = 'ok'; snap.items[i].value = value; snap.items[i].source = source || 'public'; snap.items[i].cls = cls || ''; snap.items[i].note = '';
      }
    }
    var isUsdt = /USDT$/.test(sym) && base.length >= 2;
    var q = 'symbol=' + encodeURIComponent(sym);
    var jobs = [];

    if (root.TX && root.TX.getX) {
      jobs.push(root.TX.getX(sym, tf).then(function (x) {
        if (!x) return; var av = x.available || {}, s = x.source || {};
        if (av.fund || x.fund != null) set('funding', x.fund, s.fund);
        if (av.ls || x.ls != null) set('ls', x.ls, s.ls);
        if (av.oi || x.oi != null) set('oi', x.oi, s.oi);
      }).catch(function () {}));
    }
    if (isUsdt) {
      jobs.push(getJSON(FAPI + '/futures/data/openInterestHist?' + q + '&period=1h&limit=24').then(function (h) {
        var v = oiChange(h); if (v !== null) set('oiChg', sgn(v, 2) + '%', 'Binance', v > 0 ? 'G' : v < 0 ? 'R' : '');
      }));
      jobs.push(getJSON(FAPI + '/futures/data/takerlongshortRatio?' + q + '&period=1h&limit=6').then(function (a) {
        var v = takerRatio(a, 6); if (v !== null) set('taker', v.toFixed(3) + (v > 1.05 ? ' ▲' : v < 0.95 ? ' ▼' : ''), 'Binance', v > 1.05 ? 'G' : v < 0.95 ? 'R' : '');
      }));
      jobs.push(getJSON(FAPI + '/futures/data/topLongShortPositionRatio?' + q + '&period=1h&limit=1').then(function (a) {
        var v = Array.isArray(a) && a[0] ? num(a[0].longShortRatio) : null; if (v !== null) set('topLs', v.toFixed(3), 'Binance');
      }));
      jobs.push(getJSON(FAPI + '/fapi/v1/fundingRate?' + q + '&limit=9').then(function (a) {
        var v = fundingAvg(a); if (v !== null) set('fundAvg', v.toFixed(4), 'Binance');
      }));
      jobs.push(getJSON(FAPI + '/fapi/v1/premiumIndex?' + q).then(function (p) {
        var v = basisPct(p); if (v !== null) set('basis', sgn(v, 3) + '%', 'Binance');
      }));
      jobs.push(getJSON('https://data-api.binance.vision/api/v3/aggTrades?' + q + '&limit=1000').then(function (t) {
        var thr = (base === 'BTC' || base === 'ETH') ? 100000 : 25000, r = largeTrades(t, thr);
        if (r && r.n >= 0 && r.sample) {
          var net = r.buyUsd - r.sellUsd;
          set('largeTx', TRf('خرید ', 'Buy ') + usd(r.buyUsd) + ' / ' + TRf('فروش ', 'Sell ') + usd(r.sellUsd) + ' (' + r.n + ' ≥' + usd(thr) + ')', 'Binance', r.n ? (net > 0 ? 'G' : net < 0 ? 'R' : '') : '');
        }
      }));
      jobs.push(Promise.all([
        getJSON('https://www.okx.com/api/v5/public/liquidation-orders?instType=SWAP&uly=' + base + '-USDT&state=filled&limit=100'),
        getJSON('https://www.okx.com/api/v5/public/instruments?instType=SWAP&uly=' + base + '-USDT')
      ]).then(function (r) {
        var d = r[0] && r[0].data && r[0].data[0] && r[0].data[0].details, ct = r[1] && r[1].data && r[1].data[0] && num(r[1].data[0].ctVal);
        var s = liqSummary(d, ct);
        if (s) set('liq', TRf('لانگ ', 'Longs ') + usd(s.longUsd) + ' / ' + TRf('شورت ', 'Shorts ') + usd(s.shortUsd) + ' (' + s.n + ')', 'OKX', s.longUsd > s.shortUsd * 1.5 ? 'R' : s.shortUsd > s.longUsd * 1.5 ? 'G' : '');
      }));
    }
    if (base === 'BTC') {
      jobs.push(Promise.all([getJSON('https://mempool.space/api/mempool'), getJSON('https://mempool.space/api/v1/fees/recommended')]).then(function (r) {
        var m = r[0], f = r[1];
        if (m && num(m.count) !== null) set('btcNet', 'mempool ' + (m.count / 1000).toFixed(1) + 'K tx' + (f && num(f.fastestFee) !== null ? ' · ' + f.fastestFee + ' sat/vB' : ''), 'mempool.space');
      }));
    }
    return Promise.all(jobs.map(function (j) { return j.catch(function () {}); })).then(function () { return snap; });
  }

  var TITLES = { deriv: ['مشتقات', 'Derivatives'], flow: ['جریان معاملات', 'Trade flow'], chain: ['آنچین', 'On-chain'] };

  function renderCard(snap) {
    if (!snap) return '';
    var html = '<div class="c"><h2>⛓ ' + TRf('آنچین و مشتقات', 'On-chain & derivatives') + '</h2>' +
      '<div class="mu">' + TRf('فقط دادهٔ واقعی از منابع عمومی. چیزی شبیه‌سازی نمی‌شود.', 'Real data from public sources only. Nothing is simulated.') + '</div>';
    ['deriv', 'flow', 'chain'].forEach(function (g) {
      var rows = snap.items.filter(function (it) { return it.group === g && (it.status === 'ok' || g !== 'chain'); });
      if (!rows.length) return;
      html += '<div class="mu" style="margin-top:10px;font-weight:700">' + TRf(TITLES[g][0], TITLES[g][1]) + '</div>';
      rows.forEach(function (it) {
        var val = it.status === 'ok'
          ? '<b dir="ltr" class="' + (it.cls || '') + '">' + (typeof it.value === 'number' ? it.value.toFixed(4) : it.value) + '</b>'
          : '<b class="Y">N/A</b>';
        html += '<div class="sg"><span>' + it.name + (it.source ? ' · ' + it.source : '') + '</span>' + val + '</div>';
      });
    });
    var paid = snap.items.filter(function (it) { return it.group === 'paid'; }).map(function (it) { return it.name; });
    html += '<div class="warn-box">' + TRf('Data Unavailable — نیازمند ارائه‌دهندهٔ پولی (Glassnode / CryptoQuant / Farside): ', 'Data Unavailable — needs a paid provider (Glassnode / CryptoQuant / Farside): ') + paid.join('، ') + '</div></div>';
    return html;
  }

  var API = {
    capabilities: CAPABILITIES, snapshot: snapshot, renderCard: renderCard,
    _parse: { oiChange: oiChange, takerRatio: takerRatio, fundingAvg: fundingAvg, basisPct: basisPct, liqSummary: liqSummary, largeTrades: largeTrades }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.TXOnchain = API;
})(typeof window !== 'undefined' ? window : global);
