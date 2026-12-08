(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var HT = null, busy = false, lastR = null, marketCtx = {};
  var calState = { events: [], risk: null, updated: null, source: '' };

  /* ۱۰ رمزارز نقدشونده با مارکت‌کپ بالا + کالا */
  var PRESETS = {
    top10: 'BTCUSDT,ETHUSDT,BNBUSDT,XRPUSDT,SOLUSDT,TRXUSDT,DOGEUSDT,ADAUSDT,LINKUSDT,AVAXUSDT',
    crypto: 'BTCUSDT,ETHUSDT,BNBUSDT,XRPUSDT,SOLUSDT,TRXUSDT,DOGEUSDT,ADAUSDT,LINKUSDT,AVAXUSDT',
    cmd: 'XAUUSDT,PAXGUSDT,XAUTUSDT,XAGUSDT,CLUSDT,BZUSDT',
    metals: 'XAUUSDT,PAXGUSDT,XAUTUSDT,XAGUSDT,COPPERUSDT',
    energy: 'CLUSDT,BZUSDT,NATGASUSDT',
    mix: ''
  };
  PRESETS.mix = PRESETS.top10 + ',' + PRESETS.cmd;
  /* «همه»: اجتماع بدون تکرار هر ۴ دستهٔ بالای دکمهٔ اسکن (۱۰ برتر + طلا/نفت + رمزارز/کالا + فلزات) */
  PRESETS.all = (function () {
    var seen = {}, out = [];
    [PRESETS.top10, PRESETS.cmd, PRESETS.mix, PRESETS.metals].join(',').split(',').forEach(function (s) { if (s && !seen[s]) { seen[s] = 1; out.push(s); } });
    return out.join(',');
  })();
  try { var sl0 = document.getElementById('scanList'); if (sl0) sl0.value = PRESETS.all; } catch (e) {}

  var CMD_LABELS = {
    XAUUSDT: TR('طلای جهانی (XAU/USDT)','Gold (XAU/USDT)'),
    PAXGUSDT: TR('PAX Gold / تتر','PAX Gold / USDT'),
    XAUTUSDT: TR('Tether Gold / تتر','Tether Gold / USDT'),
    XAGUSDT: TR('نقره (XAG/USDT)','Silver (XAG/USDT)'),
    CLUSDT: TR('نفت WTI / تتر','WTI Oil / USDT'),
    BZUSDT: TR('نفت برنت / تتر','Brent Oil / USDT'),
    COPPERUSDT: TR('مس / تتر','Copper / USDT'),
    NATGASUSDT: TR('گاز طبیعی / تتر','Natural Gas / USDT')
  };

  window.setPreset = function (key, btn) {
    var el = $('scanList');
    if (!el || !PRESETS[key]) return;
    el.value = PRESETS[key];
    var t = btn || (window.event && window.event.target);
    var row = t && t.parentNode ? t.parentNode : null;
    if (row) { [].forEach.call(row.querySelectorAll('.chip'), function (c) { c.classList.remove('on'); }); }
    if (t && t.classList) t.classList.add('on');
    var msg = $('scanMsg');
    if (msg) {
      if (key === 'all') msg.textContent = TR('همهٔ ۴ دسته: ','All 4 sets: ') + PRESETS.all.split(',').length + TR(' نماد','symbols');
      else if (key === 'cmd' || key === 'metals' || key === 'energy') msg.textContent = TR('لیست کالا/طلا بارگذاری شد.','Commodity/gold list loaded.');
      else if (key === 'mix') msg.textContent = TR('۱۰ رمزارز + طلا/نفت آماده است.','Top 10 crypto + gold/oil ready.');
      else msg.textContent = TR('۱۰ رمزارز برتر آماده اسکن است.','Top 10 crypto ready to scan.');
    }
  };

  function ema(a, n) {
    var k = 2 / (n + 1), e = a[0], o = [];
    for (var i = 0; i < a.length; i++) { e = i ? a[i] * k + e * (1 - k) : a[0]; o.push(e); }
    return o;
  }
  function rsi(c, n) {
    n = n || 14; var g = 0, l = 0, i, d;
    for (i = 1; i <= n; i++) { d = c[i] - c[i - 1]; if (d > 0) g += d; else l -= d; }
    g /= n; l /= n;
    for (i = n + 1; i < c.length; i++) {
      d = c[i] - c[i - 1];
      g = (g * (n - 1) + Math.max(d, 0)) / n;
      l = (l * (n - 1) + Math.max(-d, 0)) / n;
    }
    return l === 0 ? 100 : 100 - 100 / (1 + g / l);
  }
  function atr(h, l, c, n) {
    n = n || 14; var a = 0, i, t;
    for (i = 1; i < c.length; i++) {
      t = Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1]));
      a = i <= n ? a + t / n : (a * (n - 1) + t) / n;
    }
    return a;
  }
  function stoch(h, l, c, n) {
    n = n || 14; var hh = -Infinity, ll = Infinity, i0 = Math.max(0, c.length - n);
    for (var i = i0; i < c.length; i++) { if (h[i] > hh) hh = h[i]; if (l[i] < ll) ll = l[i]; }
    return hh === ll ? 50 : 100 * (c[c.length - 1] - ll) / (hh - ll);
  }
  function adxProxy(h, l, c, n) {
    n = n || 14;
    if (c.length < n + 2) return 20;
    var trs = [], pdm = [], mdm = [], i;
    for (i = 1; i < c.length; i++) {
      var up = h[i] - h[i - 1], dn = l[i - 1] - l[i];
      trs.push(Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1])));
      pdm.push(up > dn && up > 0 ? up : 0);
      mdm.push(dn > up && dn > 0 ? dn : 0);
    }
    function rma(arr, n) {
      var e = arr.slice(0, n).reduce(function (a, b) { return a + b; }, 0) / n, o = [e];
      for (var j = n; j < arr.length; j++) { e = (e * (n - 1) + arr[j]) / n; o.push(e); }
      return o;
    }
    var atrA = rma(trs, n), p = rma(pdm, n), m = rma(mdm, n), dx = [];
    for (i = 0; i < p.length; i++) {
      var ap = atrA[i] || 1e-9;
      var pdi = 100 * p[i] / ap, mdi = 100 * m[i] / ap, s = pdi + mdi || 1e-9;
      dx.push(100 * Math.abs(pdi - mdi) / s);
    }
    return rma(dx, n).pop() || 20;
  }
  function fp(p) {
    if (p >= 100) return p.toFixed(2);
    if (p >= 1) return p.toFixed(4);
    return p.toFixed(6);
  }
  function parse(t) {
    t = (t || '').trim();
    var r = [], j, lines, x, a, i;
    try {
      j = JSON.parse(t);
      if (Array.isArray(j)) r = j.map(function (k) { return [+k[1], +k[2], +k[3], +k[4], +k[5], +k[0] / 1000]; });
    } catch (e) {
      lines = t.split(/\n/);
      for (i = 0; i < lines.length; i++) {
        x = lines[i].trim().split(/[,;\t ]+/).map(Number).filter(function (v) { return !isNaN(v); });
        if (x.length >= 5) {
          a = x.length >= 6 ? x.slice(x.length - 5) : x.slice(0, 5);
          r.push(a);
        }
      }
    }
    return r.filter(function (row) { return row.every(function (v) { return isFinite(v); }); });
  }

  var TF = {
    '5m':  ['5m', '5', '5m', '5min', '5min'],
    '15m': ['15m', '15', '15m', '15min', '15min'],
    '1h':  ['1h', '60', '1H', '1hour', '1h'],
    '4h':  ['4h', '240', '4H', '4hour', '4h'],
    '1d':  ['1d', 'D', '1D', '1day', '1d']
  };

  /* --- Rate-limited JSON fetch: max concurrent + min spacing + 429 backoff --- */
  var __rl = { active: 0, max: 4, gapMs: 120, lastAt: 0, q: [] };
  function __rlPump() {
    if (!__rl.q.length || __rl.active >= __rl.max) return;
    var now = Date.now();
    var wait = Math.max(0, __rl.gapMs - (now - __rl.lastAt));
    if (wait > 0) { setTimeout(__rlPump, wait + 1); return; }
    var job = __rl.q.shift();
    __rl.active++;
    __rl.lastAt = Date.now();
    job.run().then(function (v) {
      __rl.active--;
      job.resolve(v);
      __rlPump();
    }, function (e) {
      __rl.active--;
      job.reject(e);
      __rlPump();
    });
  }
  function J(u, ms) {
    ms = ms || 12000;
    return new Promise(function (resolve, reject) {
      __rl.q.push({
        resolve: resolve,
        reject: reject,
        run: function () {
          return new Promise(function (res, rej) {
            var attempt = 0;
            function once() {
              attempt++;
              var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
              var to = setTimeout(function () { if (ctrl) ctrl.abort(); rej(new Error('timeout')); }, ms);
              var opts = { method: 'GET', mode: 'cors', credentials: 'omit', cache: 'no-store' };
              if (ctrl) opts.signal = ctrl.signal;
              fetch(u, opts).then(function (r) {
                clearTimeout(to);
                if (r.status === 429 || r.status === 418) {
                  if (attempt < 3) {
                    var backoff = 400 * attempt * attempt;
                    return new Promise(function (r2) { setTimeout(r2, backoff); }).then(once);
                  }
                  throw new Error('http ' + r.status + ' rate-limited');
                }
                if (!r.ok) throw new Error('http ' + r.status);
                return r.json();
              }).then(res).catch(function (e) {
                clearTimeout(to);
                rej(e);
              });
            }
            once();
          });
        }
      });
      __rlPump();
    });
  }
  function mapBn(j) { return j.map(function (k) { return [+k[1], +k[2], +k[3], +k[4], +k[5], +k[0] / 1000]; }); }

  function isCommodity(s) {
    return /^(XAU|XAG|XPT|XPD|CL|BZ|COPPER|NATGAS|PAXG|XAUT)/.test(s);
  }

  /* پروکسی فقط‌خواندنی هم‌دامنه (Cloudflare Pages _worker.js) — خودکار کشف می‌شود */
  var SAME_API = '';
  try {
    if (/^https?:$/.test(location.protocol)) {
      fetch('/api/health', { cache: 'no-store', credentials: 'omit' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        if (j && j.ok === true && j.mode === 'read-only' && j.trading === false) SAME_API = location.origin + '/api';
      }).catch(function () {});
    }
  } catch (e) {}
  function getProxyBase() {
    try {
      var u = localStorage.getItem('td_proxy_base');
      if (u && /^https:\/\/[a-z0-9.-]+/i.test(u)) return u.replace(/\/+$/, '');
    } catch (e) {}
    return SAME_API;
  }

  /* فیلترهای صرافی (قدم لات/تیک/حداقل نوشنال) — کش ۲۴ساعته؛ در نبود داده null (هرگز عدد ساختگی) */
  var MKT = {}, curSym = '';
  function fltKey(sym, fut) { return (fut ? 'f:' : 's:') + sym; }
  function parseSpotFilters(info, sym) {
    var s = info && info.symbols && info.symbols[0]; if (!s || s.symbol !== sym) return null;
    function f(t) { return (s.filters || []).filter(function (x) { return x.filterType === t; })[0] || {}; }
    var o = { stepSize: +f('LOT_SIZE').stepSize, tickSize: +f('PRICE_FILTER').tickSize, minNotional: +(f('NOTIONAL').minNotional || f('MIN_NOTIONAL').minNotional) || 0 };
    return o.stepSize > 0 && o.tickSize > 0 ? o : null;
  }
  function loadFlt(sym, fut) {
    var key = fltKey(sym, fut);
    if (MKT[key] !== undefined) return Promise.resolve(MKT[key]);
    try {
      var c = JSON.parse(localStorage.getItem('td_flt_' + key) || 'null');
      if (c && c.v && Date.now() - c.t < 864e5) { MKT[key] = c.v; return Promise.resolve(c.v); }
    } catch (e) {}
    var proxy = getProxyBase();
    var p = proxy
      ? J(proxy + '/exchangeInfo?symbol=' + encodeURIComponent(sym) + '&market=' + (fut ? 'futures' : 'spot'), 10000)
      : (fut ? Promise.resolve(null) : J('https://data-api.binance.vision/api/v3/exchangeInfo?symbol=' + encodeURIComponent(sym), 10000).then(function (j) { return parseSpotFilters(j, sym); }));
    return p.then(function (v) {
      if (v && v.stepSize > 0 && v.tickSize > 0) {
        MKT[key] = { stepSize: +v.stepSize, tickSize: +v.tickSize, minNotional: +v.minNotional || 0 };
        try { localStorage.setItem('td_flt_' + key, JSON.stringify({ t: Date.now(), v: MKT[key] })); } catch (e) {}
        return MKT[key];
      }
      MKT[key] = null; return null;
    }).catch(function () { return null; });
  }
  function ensureFilters(sym) { return Promise.all([loadFlt(sym, false), loadFlt(sym, true)]).catch(function () {}); }
  window.__ensureFilters = ensureFilters;
  window.setDataProxy = function (url) {
    try {
      if (!url) { localStorage.removeItem('td_proxy_base'); return { ok: true, cleared: true }; }
      url = String(url).trim().replace(/\/+$/, '');
      if (!/^https:\/\/[a-z0-9.-]+/i.test(url)) return { ok: false, error: 'bad_url' };
      localStorage.setItem('td_proxy_base', url);
      return { ok: true, url: url };
    } catch (e) { return { ok: false, error: String(e) }; }
  };
  window.getDataProxy = function () { return getProxyBase(); };

  function getK(s, tf) {
    var conf = TF[tf] || TF['1h'], b = conf[0], by = conf[1], ok = conf[2], ku = conf[3];
    var base = s.replace(/USDT$/, ''), q = 'symbol=' + s + '&interval=' + b + '&limit=300';
    var cmd = isCommodity(s);
    var sources = [];
    /* Worker فقط‌خواندنی اختیاری (در صورت تنظیم td_proxy_base) — سپس منابع عمومی */
    var proxy = getProxyBase();
    if (proxy) {
      sources.push(function () {
        return J(proxy + '/klines?symbol=' + encodeURIComponent(s) + '&interval=' + encodeURIComponent(b)).then(function (j) {
          return j && j.length > 60 ? ['ReadOnly Proxy', mapBn(j)] : null;
        });
      });
    }
    sources.push(function () {
      return J('https://data-api.binance.vision/api/v3/klines?' + q).then(function (j) {
        return j && j.length > 60 ? ['Binance Vision', mapBn(j)] : null;
      });
    });
    sources.push(function () {
      return J('https://www.okx.com/api/v5/market/candles?instId=' + base + '-USDT&bar=' + ok + '&limit=300').then(function (j) {
        var list = j && j.data;
        if (!list || list.length <= 60) return null;
        return ['OKX', list.slice().reverse().map(function (k) {
          return [+k[1], +k[2], +k[3], +k[4], +k[5], +k[0] / 1000];
        })];
      });
    });
    sources.push(function () {
      var gi = { '5m': '5m', '15m': '15m', '1h': '1h', '4h': '4h', '1d': '1d' }[tf] || '1h';
      return J('https://api.gateio.ws/api/v4/spot/candlesticks?currency_pair=' + base + '_USDT&interval=' + gi + '&limit=300').then(function (j) {
        if (!Array.isArray(j) || j.length <= 60) return null;
        /* Gate: [t, vol_quote, close, high, low, open, base_vol, ...] */
        var rows = j.map(function (k) {
          return [+k[5], +k[3], +k[4], +k[2], +k[6], +k[0]];
        }).sort(function (a, b) { return a[5] - b[5]; });
        return rows.length > 60 ? ['Gate.io', rows] : null;
      });
    });
    if (cmd) {
      sources.push(function () {
        return J('https://fapi.binance.com/fapi/v1/klines?' + q).then(function (j) {
          return j && j.length > 60 ? ['Binance Futures', mapBn(j)] : null;
        });
      });
    }
    sources.push(function () {
      return J('https://api.binance.com/api/v3/klines?' + q).then(function (j) {
        return j && j.length > 60 ? ['Binance', mapBn(j)] : null;
      });
    });
    sources.push(function () {
      return J('https://api.bybit.com/v5/market/kline?category=linear&symbol=' + s + '&interval=' + by + '&limit=300').then(function (j) {
        var list = j && j.result && j.result.list;
        if (!list || list.length <= 60) return null;
        return ['Bybit', list.slice().reverse().map(function (k) {
          return [+k[1], +k[2], +k[3], +k[4], +k[5], +k[0] / 1000];
        })];
      });
    });
    sources.push(function () {
      return J('https://api.bybit.com/v5/market/kline?category=spot&symbol=' + s + '&interval=' + by + '&limit=300').then(function (j) {
        var list = j && j.result && j.result.list;
        if (!list || list.length <= 60) return null;
        return ['Bybit Spot', list.slice().reverse().map(function (k) {
          return [+k[1], +k[2], +k[3], +k[4], +k[5], +k[0] / 1000];
        })];
      });
    });
    sources.push(function () {
      return J('https://api.kucoin.com/api/v1/market/candles?type=' + ku + '&symbol=' + base + '-USDT').then(function (j) {
        var list = j && j.data && j.data.slice(0, 300);
        if (!list || list.length <= 60) return null;
        return ['KuCoin', list.slice().reverse().map(function (k) {
          return [+k[1], +k[3], +k[4], +k[2], +k[5], +k[0]];
        })];
      });
    });
    function next(i) {
      if (i >= sources.length) return Promise.reject(new Error('all sources failed'));
      return sources[i]().then(function (r) {
        if (r && r[1] && r[1].length > 60) return r;
        return next(i + 1);
      }).catch(function () { return next(i + 1); });
    }
    return next(0);
  }

  function getX(s, tf) {
    /* مشتقات عمومی: در صورت شکست شبکه → null + available:false (نه عدد ساختگی) */
    var conf = TF[tf] || TF['1h'];
    var p = conf[0];
    var pbMap = { '5m': '5min', '15m': '15min', '1h': '1h', '4h': '4h', '1d': '1d' };
    var pb = pbMap[tf] || conf[1] || '1h';
    var f = null, l = null, o = 0, src = { fund: null, ls: null, oi: null };
    return Promise.all([
      (getProxyBase()
        ? J(getProxyBase() + '/premiumIndex?symbol=' + encodeURIComponent(s)).catch(function () { return J('https://fapi.binance.com/fapi/v1/premiumIndex?symbol=' + s); })
        : J('https://fapi.binance.com/fapi/v1/premiumIndex?symbol=' + s)
      ).then(function (j) {
        f = +j.lastFundingRate * 100; src.fund = 'binance';
      }).catch(function () {}),
      J('https://fapi.binance.com/futures/data/globalLongShortAccountRatio?symbol=' + s + '&period=' + p + '&limit=1').then(function (j) {
        l = +j[0].longShortRatio; src.ls = 'binance';
      }).catch(function () {}),
      J('https://fapi.binance.com/futures/data/openInterestHist?symbol=' + s + '&period=' + p + '&limit=6').then(function (a) {
        if (a && a.length >= 2) {
          o = +a[a.length - 1].sumOpenInterest > +a[0].sumOpenInterest ? 1 : -1;
          src.oi = 'binance';
        }
      }).catch(function () {})
    ]).then(function () {
      var tasks = [];
      if (f === null || isNaN(f)) {
        tasks.push(J('https://api.bybit.com/v5/market/tickers?category=linear&symbol=' + s).then(function (j) {
          f = +j.result.list[0].fundingRate * 100; src.fund = 'bybit';
        }).catch(function () {}));
      }
      if (l === null || isNaN(l)) {
        tasks.push(J('https://api.bybit.com/v5/market/account-ratio?category=linear&symbol=' + s + '&period=' + pb + '&limit=1').then(function (j) {
          var r = j.result.list[0];
          l = +r.buyRatio / +r.sellRatio;
          src.ls = 'bybit';
        }).catch(function () {}));
      }
      if (!src.oi) {
        tasks.push(J('https://api.bybit.com/v5/market/open-interest?category=linear&symbol=' + s + '&intervalTime=' + pb + '&limit=6').then(function (j) {
          var a = j.result.list;
          if (a && a.length >= 2) {
            o = +a[0].openInterest > +a[a.length - 1].openInterest ? 1 : -1;
            src.oi = 'bybit';
          }
        }).catch(function () {}));
      }
      return Promise.all(tasks);
    }).then(function () {
      return {
        fund: (f !== null && !isNaN(f)) ? f : null,
        ls: (l !== null && !isNaN(l)) ? l : null,
        oi: src.oi ? o : null,
        available: { fund: !!src.fund, ls: !!src.ls, oi: !!src.oi },
        source: src
      };
    });
  }

  function getDepth(s) {
    /* Order book عمومی — بدون کلید. شکست → null */
    s = (s || '').toUpperCase();
    if (!/^[A-Z0-9]{3,20}$/.test(s)) return Promise.resolve(null);
    var sources = [];
    var proxy = getProxyBase();
    if (proxy) {
      sources.push(function () {
        return J(proxy + '/depth?symbol=' + encodeURIComponent(s) + '&limit=20').then(function (j) {
          if (j && j.bids && j.asks) return { bids: j.bids, asks: j.asks, source: 'proxy' };
          return null;
        });
      });
    }
    sources.push(function () {
      return J('https://data-api.binance.vision/api/v3/depth?symbol=' + s + '&limit=20').then(function (j) {
        if (j && j.bids && j.asks) return { bids: j.bids, asks: j.asks, source: 'binance-vision' };
        return null;
      });
    });
    sources.push(function () {
      return J('https://api.binance.com/api/v3/depth?symbol=' + s + '&limit=20').then(function (j) {
        if (j && j.bids && j.asks) return { bids: j.bids, asks: j.asks, source: 'binance' };
        return null;
      });
    });
    sources.push(function () {
      return J('https://www.okx.com/api/v5/market/books?instId=' + s.replace(/USDT$/, '') + '-USDT&sz=20').then(function (j) {
        var d = j && j.data && j.data[0];
        if (!d) return null;
        return { bids: d.bids, asks: d.asks, source: 'okx' };
      });
    });
    function next(i) {
      if (i >= sources.length) return Promise.resolve(null);
      return sources[i]().then(function (r) {
        return r || next(i + 1);
      }).catch(function () { return next(i + 1); });
    }
    return next(0);
  }

  function getFearGreed() {

    return J('https://api.alternative.me/fng/?limit=1', 8000).then(function (j) {
      var x = j && j.data && j.data[0];
      return x ? { value: +x.value, label: x.value_classification } : null;
    }).catch(function () { return null; });
  }

  function parseCalEvents(payload) {
    var list = [];
    if (!payload) return list;
    if (Array.isArray(payload)) list = payload;
    else if (Array.isArray(payload.events)) list = payload.events;
    return list.map(function (e) {
      var name = e.name || e.title || e.event || '';
      var impact = String(e.impact || e.importance || '').toLowerCase();
      if (impact === '3' || impact.indexOf('high') >= 0) impact = 'high';
      else if (impact === '2' || impact.indexOf('med') >= 0) impact = 'medium';
      else impact = 'low';
      var dateStr = e.date || e.time || e.time_iso || e.datetime || '';
      var ts = Date.parse(dateStr);
      if (!isFinite(ts) && e.ts) ts = (+e.ts) * (String(e.ts).length > 12 ? 1 : 1000);
      return {
        name: name,
        currency: e.currency || e.countryCode || e.country || '',
        impact: impact,
        date: dateStr,
        ts: isFinite(ts) ? ts : null,
        forecast: e.forecast != null ? String(e.forecast) : '',
        previous: e.previous != null ? String(e.previous) : (e.prev != null ? String(e.prev) : ''),
        actual: e.actual != null ? String(e.actual) : ''
      };
    }).filter(function (e) { return e.name && e.ts; });
  }

  function classifyEvent(name) {
    var n = (name || '').toLowerCase();
    if (/non-farm|nonfarm|nfp|payroll/.test(n)) return 'NFP';
    if (/\bcpi\b|consumer price|inflation rate/.test(n)) return 'CPI';
    if (/fomc|interest rate|rate decision|fed funds|boe|ecb|rate statement|monetary policy/.test(n)) return 'RATE';
    if (/gdp|pmi|unemployment|jobless|retail sales|core pce/.test(n)) return 'MACRO';
    if (/opec|war|sanction|geopolit|election|vote|conflict|missile|tariff|embargo|invasion|ceasefire|summit/.test(n)) return 'GEO';
    return 'OTHER';
  }

  function computeCalRisk(events) {
    var now = Date.now();
    var high = events.filter(function (e) { return e.impact === 'high' && e.ts; });
    var med = events.filter(function (e) { return e.impact === 'medium' && e.ts; });
    var nearest = null, minAbs = Infinity;
    high.concat(med).forEach(function (e) {
      var d = Math.abs(e.ts - now);
      if (d < minAbs) { minAbs = d; nearest = e; }
    });
    /* blackout: ±90 min از High ; caution: ±6h High یا ±60min Medium */
    var inBlackout = high.some(function (e) { return Math.abs(e.ts - now) <= 90 * 60 * 1000; });
    var inCaution = high.some(function (e) { return Math.abs(e.ts - now) <= 6 * 3600 * 1000; }) ||
      med.some(function (e) { return Math.abs(e.ts - now) <= 60 * 60 * 1000; });
    var upcomingHigh = high.filter(function (e) { return e.ts >= now && e.ts - now <= 48 * 3600 * 1000; })
      .sort(function (a, b) { return a.ts - b.ts; });
    var level = inBlackout ? 'blackout' : (inCaution ? 'caution' : (upcomingHigh.length ? 'watch' : 'clear'));
    var tags = {};
    upcomingHigh.slice(0, 6).forEach(function (e) { tags[classifyEvent(e.name)] = true; });
    var summary = level === 'blackout' ? TR('الان داخل/نزدیک انتشار خبر High هستید','You are inside/near a High-impact release') :
      (level === 'caution' ? TR('ساعات حساس نزدیک خبر مهم','Sensitive hours near major news') :
        (upcomingHigh[0] ? (TR('نزدیک‌ترین High: ','Nearest High: ') + upcomingHigh[0].name) : TR('افق خبری آرام‌تر','Calmer news horizon')));
    return {
      level: level,
      summary: summary,
      nearest: nearest,
      upcomingHigh: upcomingHigh,
      tags: Object.keys(tags),
      highCount48h: upcomingHigh.length
    };
  }

  function fetchCalendar() {
    var sources = [
      function () { return J('https://pipatlas.com/api/calendar', 12000).then(function (j) { return { src: 'PipAtlas/FF', events: parseCalEvents(j) }; }); },
      function () { return J('https://showmytrades.com/api/public/calendar/v1?currency=USD,EUR,GBP,JPY&impact=high,medium&days=7', 12000).then(function (j) { return { src: 'ShowMyTrades', events: parseCalEvents(j) }; }); },
      function () { return J('https://nfs.faireconomy.media/ff_calendar_thisweek.json', 12000).then(function (j) { return { src: 'FairEconomy/FF', events: parseCalEvents(j) }; }); },
      function () { return J('https://biquote.io/api/calendar?importance=high&countries=US,EU,GB,JP', 12000).then(function (j) { return { src: 'biquote', events: parseCalEvents(j) }; }); }
    ];
    function next(i) {
      if (i >= sources.length) return Promise.resolve(null);
      return sources[i]().then(function (r) {
        if (r && r.events && r.events.length) return r;
        return next(i + 1);
      }).catch(function () { return next(i + 1); });
    }
    return next(0);
  }

  function calExtra() {
    return { calRisk: calState.risk };
  }

  window.loadCalendar = function (render) {
    var btn = $('btnCal'), msg = $('calMsg');
    if (btn) { btn.disabled = true; btn.innerHTML = TR('<span class="spin"></span><span>بارگذاری…</span>','<span class="spin"></span><span>Loading…</span>'); }
    if (msg) msg.textContent = TR('دریافت تقویم اقتصادی…','Fetching economic calendar…');
    return fetchCalendar().then(function (pack) {
      if (!pack) {
        if (msg) msg.textContent = TR('❌ تقویم در دسترس نبود.','❌ Calendar unavailable.');
        calState = { events: [], risk: { level: 'clear', summary: TR('بدون داده تقویم','No calendar data'), upcomingHigh: [], tags: [] }, updated: null, source: '' };
        return calState;
      }
      calState.events = pack.events;
      calState.source = pack.src;
      calState.updated = new Date().toISOString();
      calState.risk = computeCalRisk(pack.events);
      marketCtx.cal = calState.risk;
      if (render) renderCalendarUI();
      if (msg) msg.textContent = '✓ ' + pack.events.length + TR(' رویداد · منبع ',' events · source ') + pack.src + ' · ' + new Date().toLocaleTimeString('fa-IR');
      if ($('homeCal') && calState.risk) {
        var lv = calState.risk.level;
        var col = lv === 'blackout' ? 'R' : (lv === 'clear' ? 'G' : 'Y');
        $('homeCal').innerHTML = '<b class="' + col + '">' + lv + '</b><br>' + (calState.risk.summary || '');
      }
      return calState;
    }).catch(function () {
      if (msg) msg.textContent = TR('❌ خطا در تقویم','❌ Calendar error');
      return calState;
    }).then(function (st) {
      if (btn) { btn.disabled = false; btn.innerHTML = TR('📡 به‌روزرسانی تقویم','📡 Refresh calendar'); }
      return st;
    });
  };

  function renderCalendarUI() {
    var risk = calState.risk || {};
    var lvl = risk.level || 'clear';
    var color = lvl === 'blackout' ? 'R' : (lvl === 'caution' ? 'Y' : (lvl === 'watch' ? 'Y' : 'G'));
    var label = lvl === 'blackout' ? TR('⛔ پنجره خبری پرریسک','⛔ High-risk news window') : (lvl === 'caution' ? TR('⚠️ احتیاط خبری','⚠️ News caution') : (lvl === 'watch' ? TR('👀 رویداد در افق ۴۸س','👀 Event within 48h') : TR('✓ افق نسبتاً آرام','✓ Relatively calm horizon')));
    var html = TR('<div class="c"><h2>وضعیت ریسک خبری</h2><div class="big ','<div class="c"><h2>News risk status</h2><div class="big ') + color + '">' + label + '</div>' +
      '<div class="mu">' + (risk.summary || '') + '</div>';
    if (risk.tags && risk.tags.length) html += TR('<div class="mu">برچسب‌ها: ','<div class="mu">Tags: ') + risk.tags.join(' · ') + '</div>';
    html += TR('<div class="mu">تأثیر روی تحلیل: در blackout ورود فقط با سیگنال خیلی قوی، SL پهن‌تر، اهرم حداکثر ۳×. ژئوپلیتیک خارج از تقویم را جداگانه چک کنید.</div></div>','<div class="mu">Impact on analysis: during blackout enter only on very strong signals, wider SL, max leverage 3×. Check out-of-calendar geopolitics separately.</div></div>');

    var now = Date.now();
    var show = (calState.events || []).filter(function (e) {
      return e.impact === 'high' || (e.impact === 'medium' && e.ts && Math.abs(e.ts - now) < 72 * 3600 * 1000);
    }).sort(function (a, b) { return a.ts - b.ts; }).slice(0, 25);

    html += TR('<div class="c"><h2>رویدادهای مهم (نزدیک)</h2>','<div class="c"><h2>Key upcoming events</h2>');
    if (!show.length) html += TR('<div class="mu">موردی برای نمایش نیست.</div>','<div class="mu">Nothing to show.</div>');
    show.forEach(function (e) {
      var when = new Date(e.ts).toLocaleString('fa-IR', { dateStyle: 'short', timeStyle: 'short' });
      var tag = classifyEvent(e.name);
      var imp = e.impact === 'high' ? 'R' : 'Y';
      html += '<div class="sg"><span><b class="' + imp + '">' + e.impact.toUpperCase() + '</b> ' +
        (e.currency ? '[' + e.currency + '] ' : '') + e.name +
        (tag !== 'OTHER' ? ' <span class="badge flat">' + tag + '</span>' : '') +
        '<div class="mu">' + when +
        (e.forecast ? TR(' · پیش‌بینی ',' · forecast ') + e.forecast : '') +
        (e.previous ? TR(' · قبلی ',' · previous ') + e.previous : '') +
        (e.actual ? TR(' · واقعی ',' · actual ') + e.actual : '') + '</div></span></div>';
    });
    html += '</div>';
    if ($('calOut')) $('calOut').innerHTML = html;
    if ($('calRisk')) $('calRisk').innerHTML = '';
  }

  /* بارگذاری اولیه زمینه + تقویم */
  setTimeout(function () {
    loadCalendar(false);
    Promise.all([getFearGreed(), getBtcCtx('1h')]).then(function (arr) {
      var fg = arr[0], btc = arr[1];
      marketCtx.fg = fg; marketCtx.btc = btc;
      if ($('homeCtx')) {
        var t = 'BTC: <b class="' + (btc.bias > 0 ? 'G' : btc.bias < 0 ? 'R' : 'Y') + '">' +
          (btc.bias > 0 ? TR('صعودی','Bullish') : btc.bias < 0 ? TR('نزولی','Bearish') : TR('خنثی','Neutral')) + '</b>';
        if (btc.price) t += ' · ' + fp(btc.price);
        if (fg) t += '<br>Fear&amp;Greed: <b>' + fg.value + '</b> (' + (fg.label || '') + ')';
        $('homeCtx').innerHTML = t;
      }
      if ($('livePill')) $('livePill').textContent = TR('زنده','Live');
    }).catch(function () {
      if ($('homeCtx')) $('homeCtx').textContent = TR('زمینه در دسترس نبود','Context unavailable');
    });
  }, 500);

  function getBtcCtx(tf) {
    return getK('BTCUSDT', tf).then(function (k) {
      if (!k) return { bias: 0 };
      var c = k[1].map(function (r) { return r[3]; }), a = ema(c, 20), b = ema(c, 50), n = c.length - 1;
      return {
        bias: c[n] > b[n] && a[n] > b[n] ? 1 : (c[n] < b[n] && a[n] < b[n] ? -1 : 0),
        price: c[n], src: k[0]
      };
    });
  }

  function analyzeBars(R, extra) {
    extra = extra || {};
    var o = R.map(function (x) { return x[0]; });
    var h = R.map(function (x) { return x[1]; });
    var l = R.map(function (x) { return x[2]; });
    var c = R.map(function (x) { return x[3]; });
    var v = R.map(function (x) { return x[4]; });
    var n = c.length, P = c[n - 1];
    var e20 = ema(c, 20), e50 = ema(c, 50), e200 = n >= 200 ? ema(c, 200) : null;
    var A = atr(h, l, c), RS = rsi(c), ST = stoch(h, l, c), ADX = adxProxy(h, l, c);
    var m12 = ema(c, 12), m26 = ema(c, 26);
    var mline = m12.map(function (x, i) { return x - m26[i]; });
    var sg = ema(mline, 9);
    var hist = mline.map(function (x, i) { return x - sg[i]; });
    var H = hist[n - 1], H1 = hist[n - 2];
    var w = c.slice(-20), mean = w.reduce(function (a, b) { return a + b; }, 0) / 20;
    var sd = Math.sqrt(w.reduce(function (a, b) { return a + (b - mean) * (b - mean); }, 0) / 20);
    var pb = (P - (mean - 2 * sd)) / (4 * sd || 1);
    var va = v.slice(-21, -1).reduce(function (a, b) { return a + b; }, 0) / 20;
    var vr = va ? v[n - 1] / va : 1;
    var sup = null, res = null, i, hs, ls;
    for (i = Math.max(3, n - 150); i < n - 3; i++) {
      hs = h.slice(i - 3, i + 4); ls = l.slice(i - 3, i + 4);
      if (h[i] === Math.max.apply(null, hs) && h[i] > P && (res === null || h[i] < res)) res = h[i];
      if (l[i] === Math.min.apply(null, ls) && l[i] < P && (sup === null || l[i] > sup)) sup = l[i];
    }
    var s = 0, sig = [];
    function add(p, t) { s += p; sig.push([t, p]); }
    if (P > e50[n - 1] && e20[n - 1] > e50[n - 1]) add(2, TR('روند بالای EMA20/50','Trend above EMA20/50'));
    else if (P < e50[n - 1] && e20[n - 1] < e50[n - 1]) add(-2, TR('روند زیر EMA20/50','Trend below EMA20/50'));
    else add(P > e50[n - 1] ? 1 : -1, TR('روند ترکیبی','Mixed trend'));
    if (e200) add(P > e200[n - 1] ? 1.2 : -1.2, P > e200[n - 1] ? TR('بالای EMA200','Above EMA200') : TR('زیر EMA200','Below EMA200'));
    if (RS < 30) add(1.2, TR('RSI اشباع فروش','RSI oversold'));
    else if (RS > 70) add(-1.2, TR('RSI اشباع خرید','RSI overbought'));
    else if (RS > 55) add(0.8, TR('RSI مومنتوم +','RSI momentum +'));
    else if (RS < 45) add(-0.8, TR('RSI مومنتوم -','RSI momentum -'));
    else add(0, TR('RSI خنثی','RSI neutral'));
    add(H > 0 ? (H > H1 ? 1 : 0.5) : (H < H1 ? -1 : -0.5), 'MACD');
    if (ST < 20) add(0.7, TR('Stoch فروش','Stoch oversold')); else if (ST > 80) add(-0.7, TR('Stoch خرید','Stoch overbought'));
    if (ADX >= 25) add(s >= 0 ? 0.6 : -0.6, 'ADX ' + ADX.toFixed(0)); else add(0, TR('ADX ضعیف','ADX weak'));
    if (pb < 0.12) add(0.5, TR('BB پایین','BB lower')); else if (pb > 0.88) add(-0.5, TR('BB بالا','BB upper'));
    if (vr > 1.5) add(c[n - 1] >= o[n - 1] ? 1 : -1, TR('حجم ','Volume ') + vr.toFixed(1) + 'x');
    if (window.TXExtra) { try { window.TXExtra.signals(R).forEach(function (x) { add(x[1], x[0]); }); } catch (e) {} }
    var stInfo = null;
    if (window.TXStructure) {
      try {
        var st = TXStructure.analyze(R);
        if (st && st.ok) {
          stInfo = {
            bias: st.bias,
            score: st.score,
            regime: st.regime && st.regime.name,
            bos: st.structure && st.structure.bos,
            choch: st.structure && st.structure.choch,
            falseBreakouts: st.falseBreakouts || [],
            sweeps: st.sweeps || []
          };
          if (st.reasons) st.reasons.forEach(function (x) { add(x[1] * 0.85, x[0]); });
        }
      } catch (e) {}
    }
    if (extra.btcBias) add(extra.btcBias * 0.8, TR('همسویی BTC','BTC alignment'));
    if (extra.htf) add(extra.htf * 1.4, 'HTF');
    if (extra.fund != null && !isNaN(extra.fund)) {
      if (extra.fund > 0.05) add(-1, TR('فاندینگ بالا','High funding'));
      else if (extra.fund < -0.03) add(1, TR('فاندینگ منفی','Negative funding'));
    }
    if (extra.ls != null && !isNaN(extra.ls)) {
      if (extra.ls > 2) add(-0.6, TR('L/S لانگ','L/S long-heavy'));
      else if (extra.ls < 0.7) add(0.6, TR('L/S شورت','L/S short-heavy'));
    }
    if (extra.oi) {
      var ch = P - c[Math.max(0, n - 21)];
      add(extra.oi > 0 ? (ch > 0 ? 0.5 : -0.5) : (ch > 0 ? -0.3 : 0.3), 'OI');
    }
    if (extra.fg != null) {
      if (extra.fg <= 25) add(0.8, TR('ترس شدید','Extreme fear'));
      else if (extra.fg >= 75) add(-0.8, TR('طمع','Greed'));
    }
    /* تقویم اقتصادی: نزدیک رویداد High → کاهش اطمینان و امتیاز جهت‌دار */
    var calBlock = false, calWiden = 1, calNote = null;
    if (extra.calRisk) {
      var cr = extra.calRisk;
      if (cr.level === 'blackout') {
        add(-1.5, TR('پنجره خبری High (ورود پرریسک)','High-impact news window (risky entry)'));
        calBlock = true;
        calWiden = 1.35;
        calNote = cr.summary;
      } else if (cr.level === 'caution') {
        add(-0.7, TR('نزدیک رویداد اقتصادی مهم','Near major economic event'));
        calWiden = 1.15;
        calNote = cr.summary;
      } else if (cr.level === 'watch') {
        add(-0.3, TR('رویداد متوسط در افق','Medium event on horizon'));
        calNote = cr.summary;
      }
    }
    var conf = Math.min(100, Math.round(Math.abs(s) / 10 * 100));
    if (calBlock) conf = Math.max(0, conf - 25);
    else if (extra.calRisk && extra.calRisk.level === 'caution') conf = Math.max(0, conf - 12);
    var bias = s >= 3 ? 1 : (s <= -3 ? -1 : 0);
    if (calBlock && Math.abs(s) < 4.5) bias = 0; /* در blackout فقط سیگنال خیلی قوی */
    var edge = Math.abs(s) * (ADX / 30) * (1 / (A / P * 100 || 1));
    if (calWiden > 1) edge = edge / calWiden;
    return { s: s, sig: sig, conf: conf, bias: bias, P: P, A: A, RS: RS, ST: ST, ADX: ADX, sup: sup, res: res, edge: edge, calBlock: calBlock, calWiden: calWiden, calNote: calNote, structure: stInfo };
  }

  function planFrom(an, d, fut, bal, rk, ml) {
    if (window.TXCalc && !fut && d === -1) {
      return null; /* Spot: no borrow-short */
    }
    if (window.TXCalc) {
      try {
        var riskPct = rk <= 1 ? rk * 100 : rk; /* callers pass fraction (0.01) or percent (1) */
        var fl = MKT[fltKey(curSym, !!fut)] || null;
        var bo = {
          entry: an.P, side: d === -1 ? -1 : 1, spot: !fut, atr: an.A || an.P * 0.01, balance: bal || 1000, riskPct: riskPct,
          maxLeverage: ml || 10, widen: an.calWiden, newsBlackout: an.calBlock,
          feeRate: fut ? 0.0005 : 0.001, slippageRate: 0.0003
        };
        if (fl) { bo.stepSize = fl.stepSize; bo.tickSize = fl.tickSize; bo.minNotional = fl.minNotional; }
        var fx0 = marketCtx && marketCtx.fx;
        if (fut && fx0 && marketCtx.fxSym === curSym && typeof fx0.fund === 'number' && isFinite(fx0.fund)) { bo.fundingRatePct = fx0.fund; bo.holdHours = 24; }
        var built = TXCalc.buildPlan(bo);
        if (built && built.ok) {
          return {
            dist: built.stopDist, sl: built.sl, t: [built.tp1, built.tp2, built.tp3],
            q: built.qty, lev: built.leverage, nt: built.notional, liq: built.liquidation,
            warn: (an.calBlock ? [TR('پنجره خبری High','High-impact window')] : []).concat((built.warnings || []).map(function (w) {
              return (w.severity === 'danger' ? '⛔ ' : '') + TR(w.fa, w.en);
            })),
            rr1Net: built.rr1Net, costR: built.costR, fltOk: !!fl, fundCost: built.fundingCost,
            loss: built.riskCash, be: built.breakEven, fees: built.feesRoundTrip, rr1: built.rr1
          };
        }
        if (built && built.error === 'SPOT_NO_SHORT') return null;
      } catch (e) {}
    }

    var P = an.P, A = an.A, sup = an.sup, res = an.res;
    var dist = d === 1 ? (sup !== null ? P - (sup - 0.3 * A) : 1.5 * A) : (res !== null ? (res + 0.3 * A) - P : 1.5 * A);
    dist = Math.min(Math.max(dist, A), 3 * A);
    if (an.calWiden && an.calWiden > 1) dist = Math.min(dist * an.calWiden, 3.5 * A);
    var sl = P - d * dist;
    var t = [1.5, 2.5, 4].map(function (k) { return P + d * k * dist; });
    var q = bal * rk / dist, lev = 1;
    if (fut) {
      lev = Math.max(1, Math.min(ml, Math.floor(0.5 / (dist / P))));
      if (an.calBlock) lev = Math.max(1, Math.min(lev, 3)); /* اهرم کمتر دور خبر */
      if (q * P / lev > bal) q = bal * lev / P;
    } else if (q * P > bal) q = bal / P;
    var nt = q * P;
    var liq = fut ? (d === 1 ? P * (1 - 1 / lev + 0.005) : P * (1 + 1 / lev - 0.005)) : null;
    var near = d === 1 ? res : sup, warn = [];
    if (near !== null && Math.abs(near - P) < 1.5 * dist) warn.push(TR('سطح مقابل قبل از TP1','Opposing level before TP1'));
    if (fut && ((d === 1 && liq >= sl) || (d === -1 && liq <= sl))) warn.push(TR('لیکویید نزدیک SL','Liquidation near SL'));
    if (an.calBlock) warn.push(TR('پنجره خبری High: ورود اختیاری و با حجم کمتر؛ اسپرد و اسلیپیج بالا محتمل است.','High-impact window: entry optional and with reduced size; wide spread and slippage likely.'));
    else if (an.calNote) warn.push(an.calNote);
    return { dist: dist, sl: sl, t: t, q: q, lev: lev, nt: nt, liq: liq, warn: warn, loss: q * dist };
  }

  function row(a, b) { return '<tr><td>' + a + '</td><td>' + b + '</td></tr>'; }
  function cardHTML(title, d, p, P, fut) {
    if (!p || !isFinite(P)) {
      return '<div class="c"><h2>' + title + '</h2><div class="Y">' + TR('پلان قابل ساخت نیست','Plan could not be built') + '</div></div>';
    }
    var cl = d === 1 ? 'G' : 'R';
    var html = '<div class="c"><h2>' + title + '</h2><div class="big ' + cl + '">' + (d === 1 ? TR('ورود لانگ','Long entry') : TR('ورود شورت','Short entry')) + '</div><table>' +
      row(TR('ورود','Entry'), fp(P)) + row('SL', fp(p.sl) + ' (' + (p.dist / P * 100).toFixed(2) + '%)') +
      row('TP1', fp(p.t[0])) + row('TP2', fp(p.t[1])) + row('TP3', fp(p.t[2]));
    if (fut) html += row(TR('اهرم','Leverage'), p.lev + 'x') + row(TR('لیکویید≈','Liq≈'), fp(p.liq));
    html += row(TR('حجم','Size'), p.q.toPrecision(4) + ' (' + p.nt.toFixed(0) + 'U)');
    if (fut) html += row(TR('مارجین','Margin'), (p.nt / p.lev).toFixed(1) + 'U');
    if (fut && p.fundCost) html += row(TR('Funding ۲۴ساعته','Funding 24h'), (p.fundCost > 0 ? '−' : '+') + Math.abs(p.fundCost).toFixed(2) + 'U');
    if (p.be) html += row(TR('سربه‌سر≈','Break-even≈'), fp(p.be));
    if (p.rr1Net != null && isFinite(p.rr1Net)) html += row(TR('R:R خالص TP1','Net R:R TP1'), p.rr1Net.toFixed(2) + ' (' + TR('هزینه ','cost ') + p.costR.toFixed(2) + 'R)');
    html += row(TR('ریسک SL','Risk to SL'), p.loss.toFixed(2) + 'U') + TR('</table><div class="mu">۵۰٪ TP1 + SL به ورود، ۳۰٪ TP2، بقیه TP3/EMA20.</div>','</table><div class="mu">50% at TP1 + SL to entry, 30% at TP2, rest TP3/EMA20.</div>');
    if (p.fltOk === false) html += '<div class="mu">' + TR('فیلتر صرافی (قدم لات/تیک) در دسترس نبود؛ حجم و قیمت گرد نشده‌اند — هنگام ثبت سفارش خودتان گرد کنید.', 'Exchange filters unavailable; size/prices are not rounded to lot/tick.') + '</div>';
    (p.warn || []).forEach(function (w) { html += '<div class="warn-box">⚠️ ' + w + '</div>'; });
    return html + '</div>';
  }

  function renderAnalysis(sym, tf, an, src) {
    curSym = String(sym || '').toUpperCase();
    if (!an) { if ($('out')) $('out').innerHTML = '<div class="c Y">No analysis</div>'; return; }
    var bal = +(($('bal') && $('bal').value) || 1000), rk = +(($('risk') && $('risk').value) || 1) / 100, ml = +(($('maxl') && $('maxl').value) || 10) || 1;
    if (!isFinite(bal) || bal <= 0) bal = 1000;
    if (!isFinite(rk) || rk <= 0) rk = 0.01;
    var bias = an.bias;
    var html = '<div class="c"><div class="mu">' + sym + ' · ' + tf + (src ? ' · ' + src : '') + ' · ' + fp(an.P) + '</div>' +
      '<div class="big ' + (bias > 0 ? 'G' : bias < 0 ? 'R' : 'Y') + '">' + (bias > 0 ? TR('سوگیری صعودی','Bullish bias') : bias < 0 ? TR('سوگیری نزولی','Bearish bias') : TR('بدون سیگنال واضح','No clear signal')) + '</div>' +
      TR('<div>امتیاز ','<div>Score ') + an.s.toFixed(1) + ' · conf ' + an.conf + TR('٪ · ATR ','% · ATR ') + fp(an.A) + ' · ADX ' + an.ADX.toFixed(0) + '</div>' +
      TR('<div class="mu">حمایت ','<div class="mu">Support ') + (an.sup ? fp(an.sup) : '—') + TR(' · مقاومت ',' · Resistance ') + (an.res ? fp(an.res) : '—') + ' · Edge≈ ' + an.edge.toFixed(2) + '</div>';
    if (an.calBlock) html += TR('<div class="warn-box">⛔ پنجره خبری High — ورود پرریسک؛ حجم کمتر و SL پهن‌تر اعمال شد.</div>','<div class="warn-box">⛔ High-impact news window — risky entry; reduced size and wider SL applied.</div>');
    else if (an.calNote) html += '<div class="warn-box">📅 ' + an.calNote + '</div>';
    if (an.structure) {
      var st = an.structure;
      html += '<div class="mu" style="margin-top:6px">Structure · regime ' + (st.regime || '—') +
        ' · BOS ' + (st.bos || 0) + ' · CHoCH ' + (st.choch || 0) +
        (st.falseBreakouts && st.falseBreakouts.length ? TR(' · شکست کاذب: ',' · false breaks: ') + st.falseBreakouts.length : '') + '</div>';
      (st.falseBreakouts || []).slice(-2).forEach(function (f) {
        html += '<div class="warn-box">⚠️ ' + (f.type || 'false_break') + ' @ ' + fp(f.level) + '</div>';
      });
    }
    if (an.depth && an.depth.ok === false) {
      html += '<div class="mu">Order book: Data Unavailable</div>';
    } else if (an.depth && an.depth.ok) {
      html += '<div class="mu">Order book spread ' + an.depth.spreadBps.toFixed(2) + ' bps · imb ' + (an.depth.imbalance * 100).toFixed(1) + '%</div>';
      if (an.bias && an.depth.bias && an.depth.bias * an.bias < 0) {
        html += TR('<div class="warn-box">⚠️ فشار دفتر سفارش با سوگیری تحلیل هم‌جهت نیست.</div>','<div class="warn-box">⚠️ Order-book pressure conflicts with analysis bias.</div>');
      }
    }
    html += '</div>';
    if (an.s >= 2 && !(an.calBlock && Math.abs(an.s) < 4.5)) {
      html += cardHTML(TR('🟢 اسپات','🟢 Spot'), 1, planFrom(an, 1, false, bal, rk, ml), an.P, false);
    } else if (an.calBlock && an.s >= 2) {
      html += TR('<div class="c"><h2>🟢 اسپات</h2><div class="Y">به‌خاطر پنجره خبری، ورود اسپات پیشنهاد نمی‌شود مگر صبر تا بعد از انتشار.</div></div>','<div class="c"><h2>🟢 Spot</h2><div class="Y">Because of the news window, spot entry is not suggested; wait until after the release.</div></div>');
    } else {
      html += TR('<div class="c"><h2>🟢 اسپات</h2><div class="Y">فعلاً ورود اسپات پیشنهاد نمی‌شود.</div></div>','<div class="c"><h2>🟢 Spot</h2><div class="Y">No spot entry suggested for now.</div></div>');
    }
    if (bias) html += cardHTML(TR('⚡ فیوچرز','⚡ Futures'), bias, planFrom(an, bias, true, bal, rk, ml), an.P, true);
    else html += TR('<div class="c"><h2>⚡ فیوچرز</h2><div class="Y">جهت واضح نیست.</div></div>','<div class="c"><h2>⚡ Futures</h2><div class="Y">Direction is unclear.</div></div>');
    html += TR('<div class="c"><h2>جزئیات سیگنال</h2>','<div class="c"><h2>Signal details</h2>');
    (an.sig || []).forEach(function (x) {
      html += '<div class="sg"><span>' + x[0] + '</span><b class="' + (x[1] > 0 ? 'G' : x[1] < 0 ? 'R' : 'mu') + '">' + (x[1] > 0 ? '+' : '') + x[1] + '</b></div>';
    });
    html += '</div>';
    html += '<div class="g2">' +
      '<button type="button" class="s" onclick="openChart(\'' + sym + '\',\'' + tf + '\')">📊 ' + TR('نمایش روی نمودار','Show on chart') + '</button>' +
      '<button type="button" class="g" onclick="paperFor(\'' + sym + '\',\'' + tf + '\')">🧪 ' + TR('معامله آزمایشی','Paper trade') + '</button>' +
      '</div>';
    $('out').innerHTML = html;
  }

  window.autoSingle = function () {
    if (busy) return; busy = true;
    var s = $('sym').value.toUpperCase().trim(), tf = $('tf').value, m = $('msg'), btn = $('btnAuto');
    m.textContent = TR('دریافت…','Fetching…');
    if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spin"></span><span>…</span>'; }
    var hm = { '5m': '15m', '15m': '1h', '1h': '4h', '4h': '1d' }[tf];
    Promise.all([
      getK(s, tf), getX(s, tf), hm ? getK(s, hm) : Promise.resolve(null),
      getFearGreed(), getBtcCtx(tf),
      calState.events.length ? Promise.resolve(calState) : loadCalendar(false),
      getDepth ? getDepth(s) : Promise.resolve(null),
      ensureFilters(s)
    ]).then(function (res) {
      var k = res[0], fx = res[1], hk = res[2], fg = res[3], btc = res[4], book = res[6];
      if (!k) { m.textContent = TR('❌ دریافت نشد','❌ Fetch failed'); return; }
      $('data').value = JSON.stringify(k[1].map(function (r, i) { return [i].concat(r); }));
      lastR = k[1]; HT = null;
      if (hk) {
        var c = hk[1].map(function (r) { return r[3]; }), a = ema(c, 20), b = ema(c, 50), n = c.length - 1;
        HT = c[n] > b[n] && a[n] > b[n] ? 1 : (c[n] < b[n] && a[n] < b[n] ? -1 : 0);
      }
      marketCtx = { fg: fg, btc: btc, fx: fx, fxSym: s, cal: calState.risk };
      var an = analyzeBars(k[1], {
        fund: fx && fx.fund, ls: fx && fx.ls, oi: fx && fx.oi, htf: HT, btcBias: btc && btc.bias,
        fg: fg && fg.value, calRisk: calState.risk
      });
      if (book && window.TXOrderBook) {
        try { an.depth = TXOrderBook.analyze(book); } catch (e) { an.depth = { ok: false }; }
      } else {
        an.depth = { ok: false, reason: 'unavailable' };
      }
      renderAnalysis(s, tf, an, k[0]);
      var calTag = calState.risk && calState.risk.level !== 'clear' ? TR(' · خبر:',' · news:') + calState.risk.level : '';
      m.textContent = '✓ ' + k[0] + (fg ? ' · FG ' + fg.value : '') + calTag + ' · ' + new Date().toLocaleTimeString('fa-IR');
    }).catch(function () { m.textContent = TR('❌ خطای شبکه','❌ Network error'); }).then(function () {
      busy = false;
      if (btn) { btn.disabled = false; btn.innerHTML = TR('📡 دریافت خودکار و تحلیل کامل','📡 Auto-fetch & full analysis'); }
    });
  };

  window.runSingle = function () {
    var R = parse($('data').value);
    if (R.length < 60) { $('out').innerHTML = TR('<div class="c R">حداقل ۶۰ کندل</div>','<div class="c R">At least 60 candles</div>'); return; }
    lastR = R;
    var go = function () {
      var an = analyzeBars(R, {
        htf: HT,
        btcBias: marketCtx.btc && marketCtx.btc.bias,
        fund: marketCtx.fx && marketCtx.fx.fund,
        ls: marketCtx.fx && marketCtx.fx.ls,
        oi: marketCtx.fx && marketCtx.fx.oi,
        fg: marketCtx.fg && marketCtx.fg.value,
        calRisk: calState.risk
      });
      renderAnalysis($('sym').value.toUpperCase(), $('tf').value, an, 'manual');
    };
    if (!calState.events.length) loadCalendar(false).then(go); else go();
  };

  setInterval(function () { if ($('ar').checked) autoSingle(); }, 60000);

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  window.runScan = function () {
    if (busy) return; busy = true;
    var tf = $('scanTf').value, mode = $('scanMode').value;
    var list = $('scanList').value.toUpperCase().split(/[,\s]+/).map(function (x) { return x.trim(); }).filter(Boolean);
    var btn = $('btnScan'), msg = $('scanMsg');
    btn.disabled = true; btn.innerHTML = TR('<span class="spin"></span><span>اسکن…</span>','<span class="spin"></span><span>Scanning…</span>');
    msg.textContent = TR('زمینه بازار + تقویم…','Market context + calendar…'); $('rankOut').innerHTML = '';
    Promise.all([getFearGreed(), getBtcCtx(tf), loadCalendar(false)]).then(function (ctx) {
      var fg = ctx[0], btc = ctx[1];
      marketCtx = { fg: fg, btc: btc, cal: calState.risk };
      var ctxHtml = '<div>BTC: <b class="' + (btc.bias > 0 ? 'G' : btc.bias < 0 ? 'R' : 'Y') + '">' + (btc.bias > 0 ? TR('صعودی','Bullish') : btc.bias < 0 ? TR('نزولی','Bearish') : TR('خنثی','Neutral')) + '</b>' + (btc.price ? ' · ' + fp(btc.price) : '') + '</div>';
      if (fg) ctxHtml += '<div>Fear&amp;Greed: <b>' + fg.value + '</b> (' + fg.label + ')</div>';
      else ctxHtml += TR('<div class="mu">Fear&amp;Greed در دسترس نبود</div>','<div class="mu">Fear&amp;Greed unavailable</div>');
      if (calState.risk) {
        var lv = calState.risk.level;
        ctxHtml += TR('<div>ریسک خبری: <b class="','<div>News risk: <b class="') + (lv === 'blackout' ? 'R' : lv === 'clear' ? 'G' : 'Y') + '">' + lv + '</b> — ' + (calState.risk.summary || '') + '</div>';
        if (calState.risk.tags && calState.risk.tags.length) ctxHtml += TR('<div class="mu">برچسب: ','<div class="mu">Tag: ') + calState.risk.tags.join(' · ') + '</div>';
      }
      ctxHtml += TR('<div class="mu" style="margin-top:6px">جزئیات کامل در تب «تقویم». اخبار ژئوپلیتیک خارج از تقویم را جداگانه چک کنید.</div>','<div class="mu" style="margin-top:6px">Full details in the Calendar tab. Check out-of-calendar geopolitical news separately.</div>');
      $('ctxOut').innerHTML = ctxHtml;
      var results = [], i = 0;
      function next() {
        if (i >= list.length) {
          results.sort(function (a, b) { return b.rankScore - a.rankScore; });
          renderRank(results, mode, tf);
          msg.textContent = '✓ ' + results.filter(function (r) { return r.ok; }).length + TR(' نماد · ',' symbols · ') + new Date().toLocaleTimeString('fa-IR');
          busy = false; btn.disabled = false; btn.innerHTML = TR('🚀 شروع اسکن و رتبه‌بندی','🚀 Start scan & ranking');
          return;
        }
        var sym = list[i++];
        msg.textContent = TR('اسکن ','Scan ') + sym + ' (' + i + '/' + list.length + ')…';
        var hm = { '5m': '15m', '15m': '1h', '1h': '4h', '4h': '1d' }[tf];
        Promise.all([getK(sym, tf), getX(sym, tf), hm ? getK(sym, hm) : Promise.resolve(null)]).then(function (res) {
          var k = res[0], fx = res[1], hk = res[2];
          if (!k) { results.push({ sym: sym, ok: false }); return sleep(200).then(next); }
          var htf = null;
          if (hk) {
            var c = hk[1].map(function (r) { return r[3]; }), a = ema(c, 20), b = ema(c, 50), n = c.length - 1;
            htf = c[n] > b[n] && a[n] > b[n] ? 1 : (c[n] < b[n] && a[n] < b[n] ? -1 : 0);
          }
          var an = analyzeBars(k[1], { fund: fx.fund, ls: fx.ls, oi: fx.oi, htf: htf, btcBias: btc.bias, fg: fg && fg.value, calRisk: calState.risk });
          var dirBonus = an.bias !== 0 ? 1.25 : 0.6;
          if (an.calBlock) dirBonus *= 0.55;
          var align = btc.bias && an.bias && (btc.bias === an.bias) ? 1.15 : (btc.bias && an.bias && btc.bias !== an.bias ? 0.75 : 1);
          var rankScore = Math.abs(an.s) * dirBonus * align * (0.7 + Math.min(an.edge, 3) / 3);
          results.push({ sym: sym, ok: true, an: an, src: k[0], fx: fx, htf: htf, rankScore: rankScore, bars: k[1] });
          return sleep(250).then(next);
        }).catch(function () { results.push({ sym: sym, ok: false }); return sleep(200).then(next); });
      }
      next();
    }).catch(function () {
      msg.textContent = TR('❌ خطا','❌ Error'); busy = false; btn.disabled = false; btn.innerHTML = TR('🚀 شروع اسکن و رتبه‌بندی','🚀 Start scan & ranking');
    });
  };

  function renderRank(results, mode, tf) {
    var ok = results.filter(function (r) { return r.ok; });
    if (!ok.length) { $('rankOut').innerHTML = TR('<div class="c R">داده‌ای نبود</div>','<div class="c R">No data</div>'); return; }
    var best = ok[0];
    var html = TR('<div class="c"><h2>🏆 پیشنهاد برتر (نسبی)</h2><div class="big ','<div class="c"><h2>🏆 Top pick (relative)</h2><div class="big ') + (best.an.bias > 0 ? 'G' : best.an.bias < 0 ? 'R' : 'Y') + '">' + best.sym + '</div>' +
      TR('<div>امتیاز ','<div>Score ') + best.an.s.toFixed(1) + ' · conf ' + best.an.conf + TR('٪ · Edge≈ ','% · Edge≈ ') + best.an.edge.toFixed(2) + '</div>' +
      '<div class="mu">' + best.src + ' · ' + tf + ' · ' + fp(best.an.P) + '</div>';
    if (best.an.bias === 0) html += TR('<div class="warn-box">جهت واضح نیست؛ ترجیحاً معامله نکنید.</div>','<div class="warn-box">Direction unclear; prefer not to trade.</div>');
    else html += TR('<div class="mu">جهت: <b class="','<div class="mu">Direction: <b class="') + (best.an.bias > 0 ? 'G' : 'R') + '">' + (best.an.bias > 0 ? TR('لانگ','Long') : TR('شورت','Short')) + '</b></div>';
    html += '<button type="button" class="s" onclick="loadBest(\'' + best.sym + TR('\')">تحلیل جزئی</button></div><div class="c"><h2>📋 رتبه‌بندی</h2>','\')">Detailed analysis</button></div><div class="c"><h2>📋 Ranking</h2>');
    ok.forEach(function (r, idx) {
      var b = r.an.bias;
      if (mode === 'spot' && b < 0) return;
      if (mode === 'fut' && b === 0) return;
      html += '<div class="rank-item"><div><b>' + (idx + 1) + '. ' + r.sym + '</b>' + (CMD_LABELS[r.sym] ? ' <span class="mu">' + CMD_LABELS[r.sym] + '</span>' : '') + ' <span class="badge ' + (b > 0 ? 'up' : b < 0 ? 'dn' : 'flat') + '">' + (b > 0 ? TR('لانگ','Long') : b < 0 ? TR('شورت','Short') : TR('خنثی','Neutral')) + '</span>' +
        '<div class="mu">' + r.an.s.toFixed(1) + ' · ' + r.an.conf + TR('٪ · ','% · ') + fp(r.an.P) + '</div></div>' +
        '<button type="button" class="s" style="width:auto;margin:0;padding:8px 12px;min-height:36px;font-size:12px" onclick="loadBest(\'' + r.sym + TR('\')">تحلیل</button></div>','\')">Analyze</button></div>');
    });
    html += '</div>';
    $('rankOut').innerHTML = html;
    window.__scanMap = {};
    ok.forEach(function (r) { window.__scanMap[r.sym] = r; });
    /* سلکتر همبستگی روی همان کندل‌های اسکن */
    try {
      if (window.TXCorr && window.TXCorr.runAndMount) {
        window.TXCorr.runAndMount(ok, 'corrOut');
      }
    } catch (e) { console.warn('corr', e); }
  }

  window.loadBest = function (sym) {
    $('sym').value = sym;
    var r = window.__scanMap && window.__scanMap[sym];
    if (r && r.bars) {
      $('data').value = JSON.stringify(r.bars.map(function (row, i) { return [i].concat(row); }));
      lastR = r.bars; HT = r.htf; marketCtx.fx = r.fx;
      ensureFilters(sym).then(function () { renderAnalysis(sym, $('scanTf') ? $('scanTf').value : '1h', r.an, r.src); });
    }
    if (window.__goTab) window.__goTab('single');
    else {
      document.querySelectorAll('.panel').forEach(function (x) { x.classList.remove('on'); });
      $('panel-single').classList.add('on');
    }
  };

  /* ---------- طلا / کالا USDT ---------- */
  window.runCmdScan = function () {
    if (busy) return; busy = true;
    var tf = $('cmdTf').value;
    var mode = $('cmdList').value;
    var list = mode === 'metals' ? PRESETS.metals : (mode === 'energy' ? PRESETS.energy : PRESETS.cmd);
    list = list.split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    var btn = $('btnCmd'), msg = $('cmdMsg');
    if (btn) { btn.disabled = true; btn.innerHTML = TR('<span class="spin"></span><span>تحلیل کالا…</span>','<span class="spin"></span><span>Analyzing commodities…</span>'); }
    if (msg) msg.textContent = TR('دریافت کندل طلا و کالاها…','Fetching gold & commodity candles…');
    $('cmdOut').innerHTML = '';
    var results = [], i = 0;
    function next() {
      if (i >= list.length) {
        results.sort(function (a, b) { return (b.ok ? b.an.s : -999) - (a.ok ? a.an.s : -999); });
        var html = '';
        var ok = results.filter(function (r) { return r.ok; });
        if (!ok.length) {
          html = TR('<div class="c R">داده کالایی دریافت نشد. VPN/صرافی را بررسی کنید یا بعداً دوباره تلاش کنید.</div>','<div class="c R">No commodity data. Check VPN/exchange or retry later.</div>');
        } else {
          var best = ok.slice().sort(function (a, b) { return Math.abs(b.an.s) - Math.abs(a.an.s); })[0];
          html += TR('<div class="c"><h2>🏆 قوی‌ترین سیگنال کالا (نسبی)</h2>','<div class="c"><h2>🏆 Strongest commodity signal (relative)</h2>') +
            '<div class="big ' + (best.an.bias > 0 ? 'G' : best.an.bias < 0 ? 'R' : 'Y') + '">' + (CMD_LABELS[best.sym] || best.sym) + '</div>' +
            '<div class="mu" dir="ltr">' + best.sym + ' · ' + best.src + ' · ' + fp(best.an.P) + '</div>' +
            TR('<div>امتیاز ','<div>Score ') + best.an.s.toFixed(1) + ' · conf ' + best.an.conf + TR('٪ · ADX ','% · ADX ') + best.an.ADX.toFixed(0) + '</div>' +
            '<button type="button" class="s" onclick="loadBest(\'' + best.sym + TR('\')">تحلیل جزئی / مدیریت سرمایه</button></div>','\')">Detailed analysis / money management</button></div>');
          html += TR('<div class="c"><h2>📋 نتایج</h2>','<div class="c"><h2>📋 Results</h2>');
          ok.forEach(function (r) {
            var b = r.an.bias;
            html += '<div class="rank-item"><div><b>' + (CMD_LABELS[r.sym] || r.sym) + '</b> <span class="badge ' + (b > 0 ? 'up' : b < 0 ? 'dn' : 'flat') + '">' + (b > 0 ? TR('لانگ','Long') : b < 0 ? TR('شورت','Short') : TR('خنثی','Neutral')) + '</span>' +
              '<div class="mu" dir="ltr">' + r.sym + ' · ' + r.an.s.toFixed(1) + ' · ' + fp(r.an.P) + '</div></div>' +
              '<button type="button" class="s" style="width:auto;margin:0;padding:8px 12px;min-height:36px;font-size:12px" onclick="loadCmd(\'' + r.sym + TR('\')">جزئیات</button></div>','\')">Details</button></div>');
          });
          html += '</div>';
          window.__scanMap = window.__scanMap || {};
          ok.forEach(function (r) { window.__scanMap[r.sym] = r; });
        }
        $('cmdOut').innerHTML = html;
        if (msg) msg.textContent = '✓ ' + ok.length + TR(' نماد کالا · ',' commodity symbols · ') + new Date().toLocaleTimeString('fa-IR');
        busy = false;
        if (btn) { btn.disabled = false; btn.innerHTML = TR('📡 تحلیل طلا و کالاها','📡 Analyze gold & commodities'); }
        return;
      }
      var sym = list[i++];
      if (msg) msg.textContent = TR('کالا: ','Commodity: ') + sym + ' (' + i + '/' + list.length + ')…';
      getK(sym, tf).then(function (k) {
        if (!k) { results.push({ sym: sym, ok: false }); return sleep(200).then(next); }
        var an = analyzeBars(k[1], { calRisk: calState.risk });
        results.push({ sym: sym, ok: true, an: an, src: k[0], bars: k[1], rankScore: Math.abs(an.s) * (an.calBlock ? 0.6 : 1) });
        return sleep(250).then(next);
      }).catch(function () { results.push({ sym: sym, ok: false }); return sleep(200).then(next); });
    }
    next();
  };

  window.loadCmd = function (sym) {
    var r = window.__scanMap && window.__scanMap[sym];
    if (r && r.bars) {
      $('sym').value = sym;
      $('data').value = JSON.stringify(r.bars.map(function (row, i) { return [i].concat(row); }));
      lastR = r.bars;
      ensureFilters(sym).then(function () { renderAnalysis(sym, $('cmdTf') ? $('cmdTf').value : '1h', r.an, r.src); });
    }
    if (window.__goTab) window.__goTab('single');
    else {
      document.querySelectorAll('.panel').forEach(function (x) { x.classList.remove('on'); });
      $('panel-single').classList.add('on');
    }
  };

  /* ---------- طلای ایران (ریال) ---------- */
  function fmtToman(n) {
    n = Math.round(+n || 0);
    return n.toLocaleString('fa-IR') + TR(' تومان',' Toman');
  }

  window.loadIranGold = function () {
    var btn = $('btnIr'), msg = $('irMsg');
    if (btn) { btn.disabled = true; btn.innerHTML = TR('<span class="spin"></span><span>دریافت…</span>','<span class="spin"></span><span>Fetching…</span>'); }
    if (msg) msg.textContent = TR('در حال دریافت از منبع عمومی بازار ایران…','Fetching from public Iranian market source…');
    var urls = [
      'https://raw.githubusercontent.com/HosseinOdd/Navasan-API/main/data/gold.json',
      'https://cdn.jsdelivr.net/gh/HosseinOdd/Navasan-API@main/data/gold.json'
    ];
    function tryUrl(i) {
      if (i >= urls.length) {
        if (msg) msg.textContent = TR('❌ دریافت نرخ ایران ممکن نشد (شبکه یا مسدودی منبع).','❌ Could not fetch Iran rates (network or blocked source).');
        if (btn) { btn.disabled = false; btn.innerHTML = TR('📡 دریافت نرخ طلا و سکه ایران','📡 Fetch Iran gold & coin rates'); }
        return;
      }
      J(urls[i], 12000).then(function (data) {
        if (!data || typeof data !== 'object') throw new Error('bad');
        var rows = [
          ['18ayar', TR('طلای ۱۸ عیار (گرم)','18k gold (gram)')],
          ['sekkeh', TR('سکه امامی','Emami coin')],
          ['bahar', TR('سکه بهار آزادی','Bahar Azadi coin')],
          ['nim', TR('نیم‌سکه','Half coin')],
          ['rob', TR('ربع‌سکه','Quarter coin')],
          ['gerami', TR('سکه گرمی','Gram coin')],
          ['abshodeh', TR('طلای آب‌شده','Melted gold')],
          ['usd_xau', TR('انس جهانی (دلار)','Global ounce (USD)')],
          ['xau', TR('انس (ریال/تومان منبع)','Ounce (source Rial/Toman)')]
        ];
        var html = TR('<div class="c"><h2>نرخ‌های طلا و سکه ایران</h2><table>','<div class="c"><h2>Iran gold & coin rates</h2><table>');
        rows.forEach(function (pair) {
          var k = pair[0], label = pair[1], item = data[k];
          if (!item) return;
          var val = item.value;
          var ch = item.change_pct;
          var show = k === 'usd_xau' ? (val + ' $') : fmtToman(val);
          var chCls = ch > 0 ? 'G' : (ch < 0 ? 'R' : 'mu');
          html += '<tr><td>' + label + '</td><td>' + show +
            (ch != null ? ' <span class="' + chCls + '">(' + (ch > 0 ? '+' : '') + ch + '%)</span>' : '') +
            '</td></tr>';
        });
        html += '</table>';
        var g18 = data['18ayar'], usd = data.usd_xau;
        if (g18 && usd) {
          var bias = (g18.change_pct || 0) + (parseFloat(usd.change_pct) || 0);
          var dir = bias > 0.3 ? TR('فشار نسبی صعودی روی طلای داخلی/جهانی','Relative bullish pressure on domestic/global gold') : (bias < -0.3 ? TR('فشار نسبی نزولی','Relative bearish pressure') : TR('نوسان محدود / بدون جهت قوی در تغییر روزانه','Limited range / no strong daily direction'));
          html += TR('<div class="mu" style="margin-top:8px">برداشت لحظه‌ای از تغییر درصد: <b>','<div class="mu" style="margin-top:8px">Snapshot from % change: <b>') + dir + TR('</b>. این جایگزین تحلیل کندلی نیست.</div>','</b>. This does not replace candle analysis.</div>');
        }
        html += TR('<div class="warn-box">منبع: داده عمومی Navasan (بازار آزاد). کارگزاری/صرافی ایرانی ممکن است نرخ متفاوت بدهد. برای سیگنال تکنیکال دقیق، تاریخچه را دستی وارد کنید.</div></div>','<div class="warn-box">Source: public Navasan data (free market). Iranian brokers/exchanges may quote different rates. For an accurate technical signal, enter history manually.</div></div>');
        $('irOut').innerHTML = html;
        if (msg) msg.textContent = TR('✓ به‌روز · ','✓ Updated · ') + new Date().toLocaleTimeString('fa-IR');
        if (btn) { btn.disabled = false; btn.innerHTML = TR('📡 دریافت نرخ طلا و سکه ایران','📡 Fetch Iran gold & coin rates'); }
      }).catch(function () { tryUrl(i + 1); });
    }
    tryUrl(0);
  };

  function dst(d, x) {
    var dist = d === 1 ? (x.sup !== null ? x.P - (x.sup - 0.3 * x.A) : 1.5 * x.A) : (x.res !== null ? (x.res + 0.3 * x.A) - x.P : 1.5 * x.A);
    return Math.min(Math.max(dist, x.A), 3 * x.A);
  }
  function sim(R, i, d, e, dist) {
    var sl = e - d * dist, t = [1.5, 2.5, 4], w = [0.5, 0.3, 0.2], k = 0, r = 0;
    function rem() { var s = 0; for (var z = 0; z < k; z++) s += w[z]; return 1 - s; }
    for (var j = i + 1; j < R.length; j++) {
      var hi = R[j][1], lo = R[j][2];
      if (d === 1 ? lo <= sl : hi >= sl) return [r + rem() * ((sl - e) * d / dist), j];
      while (k < 3 && (d === 1 ? hi >= e + t[k] * dist : lo <= e - t[k] * dist)) {
        r += w[k] * t[k]; k++; if (k === 1) sl = e;
      }
      if (k === 3) return [r, j];
    }
    return null;
  }

  window.runBacktest = function () {
    var R = lastR || parse($('data').value);
    var o = $('btr'), minS = +$('btMin').value || 3, warm = +$('btWarm').value || 80;
    if (!R || R.length < warm + 40) { o.innerHTML = TR('<div class="Y">کندل کافی نیست — اول دریافت/اسکن کنید</div>','<div class="Y">Not enough candles — fetch/scan first</div>'); return; }
    var i = warm, rs = [], eq = [0], maxLossStreak = 0, lossStreak = 0, r;
    while (i < R.length - 2) {
      var x = analyzeBars(R.slice(0, i + 1), {});
      if (Math.abs(x.s) >= minS) {
        var d = x.s > 0 ? 1 : -1;
        r = sim(R, i, d, x.P, dst(d, x));
        if (!r) break;
        rs.push(r[0]); eq.push(eq[eq.length - 1] + r[0]);
        if (r[0] < 0) { lossStreak++; if (lossStreak > maxLossStreak) maxLossStreak = lossStreak; }
        else lossStreak = 0;
        i = r[1] + 1; continue;
      }
      i++;
    }
    if (!rs.length) { o.innerHTML = TR('<div class="Y">سیگنالی نبود</div>','<div class="Y">No signals</div>'); return; }
    var tot = eq[eq.length - 1], wn = rs.filter(function (x) { return x > 0; }).length;
    var gp = rs.filter(function (x) { return x > 0; }).reduce(function (a, b) { return a + b; }, 0);
    var gl = -rs.filter(function (x) { return x < 0; }).reduce(function (a, b) { return a + b; }, 0);
    var pk = 0, dd = 0;
    eq.forEach(function (x) { pk = Math.max(pk, x); dd = Math.max(dd, pk - x); });
    var avg = tot / rs.length, sharpe = 0;
    if (rs.length > 1) {
      var m = avg, v = rs.reduce(function (a, b) { return a + (b - m) * (b - m); }, 0) / (rs.length - 1);
      sharpe = v > 0 ? m / Math.sqrt(v) : 0;
    }
    var mn = Math.min.apply(null, eq), mx = Math.max.apply(null, eq);
    var sp = eq.map(function (y, k) {
      return (k / (eq.length - 1 || 1) * 280).toFixed(1) + ',' + (56 - (y - mn) / ((mx - mn) || 1) * 52).toFixed(1);
    }).join(' ');
    function r2(a, b) { return '<tr><td>' + a + '</td><td>' + b + '</td></tr>'; }
    var html = '<table>' +
      r2(TR('معاملات','Trades'), rs.length) + r2(TR('نرخ برد','Win rate'), (wn / rs.length * 100).toFixed(0) + '%') +
      r2(TR('مجموع R','Total R'), (tot > 0 ? '+' : '') + tot.toFixed(2)) + r2(TR('میانگین R','Average R'), avg.toFixed(3)) +
      r2('Expectancy', avg.toFixed(3)) + r2('Profit Factor', gl ? (gp / gl).toFixed(2) : '∞') +
      r2('Max DD R', dd.toFixed(2)) + r2('Sharpe≈', sharpe.toFixed(2)) +
      r2(TR('باخت متوالی','Losing streak'), maxLossStreak) +
      '</table><svg viewBox="0 0 280 60" style="width:100%;margin-top:8px"><polyline points="' + sp + '" fill="none" stroke="#0B3F9E" stroke-width="2"/></svg>' +
      '';
    /* متریک خالص با کسر هزینه تقریبی */
    var costR = 0.08, netRs = rs;
    if (window.TXCalc && TXCalc.applyTradeCosts) {
      netRs = TXCalc.applyTradeCosts(rs, costR);
      var nm = TXCalc.backtestMetrics(netRs);
      html += '<table style="margin-top:8px">' +
        r2(TR('هزینه/معامله (R)','Cost/trade (R)'), costR) +
        r2(TR('میانگین R خالص','Net avg R'), nm.expectancy.toFixed(3)) +
        r2(TR('PF خالص','Net PF'), nm.profitFactor > 20 ? '∞' : nm.profitFactor.toFixed(2)) +
        r2(TR('Win% خالص','Net win%'), nm.winRate.toFixed(0) + '%') +
        '</table>';
      html += TR('<div class="mu">سطر اول ناخالص است؛ جدول دوم پس از کسر تقریبی کارمزد+لغزش. روی نمونه کوچک یا رژیم متفاوت قابل‌اتکا نیست.</div>',
        '<div class="mu">First table is gross; second applies approx fee+slippage haircut. Unreliable on small samples or different regimes.</div>');
    } else {
      html += TR('<div class="mu">بدون موتور هزینه؛ روی نمونه کوچک قابل‌اتکا نیست.</div>','<div class="mu">No cost engine; unreliable on small samples.</div>');
    }
    /* Walk-Forward / OOS اگر موتور کیفیت در دسترس باشد */
    if (window.TXQuality && TXQuality.walkForward) {
      try {
        var wf = TXQuality.walkForward(R, { isLen: Math.max(80, warm), oosLen: 40, step: 40 });
        if (TXQuality.renderWalkForwardCard) html += TXQuality.renderWalkForwardCard(wf);
      } catch (e) {}
    }
    o.innerHTML = html;
  };

  /* بارگذاری خودکار تقویم هنگام شروع */
  try { loadCalendar(true); } catch (e) {}

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('./sw.js').catch(function () {}); });
  }
  var deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); deferredPrompt = e;
    var bar = $('installBar'); if (bar) bar.style.display = 'flex';
  });
  /* iPhone/iPad Safari: beforeinstallprompt وجود ندارد → راهنمای دستی */
  (function () {
    var ua = navigator.userAgent || '';
    var ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var standalone = window.navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
    var seen = false; try { seen = localStorage.getItem('td_ios_hint') === '1'; } catch (e) {}
    if (!ios || standalone || seen) return;
    window.addEventListener('load', function () {
      var bar = $('installBar'); if (!bar) return;
      var t = bar.querySelector('span');
      if (t) t.textContent = TR('نصب: دکمه Share ⬆️ ← Add to Home Screen', 'Install: tap Share ⬆️ → Add to Home Screen');
      var b = bar.querySelector('button'); if (b && b.parentNode) b.parentNode.removeChild(b);
      bar.style.display = 'flex';
      var x = bar.querySelector('button');
      if (x) x.addEventListener('click', function () { try { localStorage.setItem('td_ios_hint', '1'); } catch (e) {} });
    });
  })();
  window.addEventListener('appinstalled', function () {
    deferredPrompt = null; var bar = $('installBar'); if (bar) bar.style.display = 'none';
  });
  window.installPWA = function () {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    deferredPrompt.userChoice.finally(function () {
      deferredPrompt = null; var bar = $('installBar'); if (bar) bar.style.display = 'none';
    });
  };
  /* API مشترک برای ماژول‌های نمودار و معامله آزمایشی */
  function fullAnalyze(s, tf) {
    var hm = { '5m': '15m', '15m': '1h', '1h': '4h', '4h': '1d' }[tf];
    return Promise.all([getK(s, tf), getX(s, tf), hm ? getK(s, hm) : Promise.resolve(null), getFearGreed(), getBtcCtx(tf),
      calState.events.length ? Promise.resolve(calState) : loadCalendar(false)]).then(function (r) {
      var k = r[0]; if (!k) return null;
      var htf = null;
      if (r[2]) { var c = r[2][1].map(function (x) { return x[3]; }), a = ema(c, 20), b = ema(c, 50), n = c.length - 1; htf = c[n] > b[n] && a[n] > b[n] ? 1 : (c[n] < b[n] && a[n] < b[n] ? -1 : 0); }
      var an = analyzeBars(k[1], { fund: r[1].fund, ls: r[1].ls, oi: r[1].oi, htf: htf, btcBias: r[4].bias, fg: r[3] && r[3].value, calRisk: calState.risk });
      return { src: k[0], bars: k[1], an: an };
    });
  }

  /* ===== سهام / فارکس — Twelve Data ===== */
  function tdKey() {
    try { return localStorage.getItem('td_key') || ($('tdk') && $('tdk').value) || ''; } catch (e) { return ''; }
  }
  function saveTdKey() {
    var k = $('tdk') && $('tdk').value;
    if (k) try { localStorage.setItem('td_key', k.trim()); } catch (e) {}
  }
  try {
    var saved = localStorage.getItem('td_key');
    if (saved && $('tdk')) $('tdk').value = saved;
  } catch (e) {}

  function mapTdInterval(tf) {
    return { '15m': '15min', '1h': '1h', '4h': '4h', '1d': '1day' }[tf] || '1h';
  }
  function normStock(sym) {
    sym = (sym || '').trim().toUpperCase().replace(/\s+/g, '');
    if (sym.indexOf('/') >= 0) return sym; /* EUR/USD */
    if (/USDT$/.test(sym)) return sym;
    return sym;
  }
  function getTD(sym, tf) {
    var key = tdKey();
    if (!key) return Promise.reject(new Error(TR('کلید Twelve Data را در تب سهام وارد کنید.','Enter your Twelve Data key in the Stocks tab.')));
    saveTdKey();
    var iv = mapTdInterval(tf);
    var url = 'https://api.twelvedata.com/time_series?symbol=' + encodeURIComponent(sym) +
      '&interval=' + iv + '&outputsize=300&apikey=' + encodeURIComponent(key);
    return J(url, 12000).then(function (j) {
      if (j.status === 'error' || j.code) throw new Error(j.message || TR('خطای Twelve Data','Twelve Data error'));
      var vals = (j.values || []).slice().reverse();
      if (vals.length < 60) throw new Error(TR('کندل کافی نیست','Not enough candles'));
      var rows = vals.map(function (r) {
        var t = Math.floor(new Date(r.datetime).getTime() / 1000);
        return [+r.open, +r.high, +r.low, +r.close, +(r.volume || 0), t];
      });
      return ['Twelve Data', rows];
    });
  }

  window.analyzeStock = function () {
    var sym = normStock(($('stSym') && $('stSym').value) || 'AAPL');
    var tf = ($('stTf') && $('stTf').value) || '1h';
    var msg = $('stMsg');
    if (msg) msg.innerHTML = TR('<span class="spin"></span> دریافت کندل…','<span class="spin"></span> Fetching candles…');
    getTD(sym, tf).then(function (k) {
      lastR = k[1];
      if ($('sym')) $('sym').value = sym;
      if ($('cSym')) $('cSym').value = sym;
      if ($('tf')) $('tf').value = tf;
      var an = analyzeBars(k[1], {});
      renderAnalysis(sym, tf, an, k[0]);
      /* copy result into stocks panel */
      if ($('stOut') && $('out')) $('stOut').innerHTML = $('out').innerHTML;
      if (msg) msg.textContent = '✓ ' + sym + TR(' از ',' of ') + k[0] + ' · ' + new Date().toLocaleTimeString('fa-IR');
    }).catch(function (e) {
      if (msg) msg.innerHTML = '<span class="R">❌ ' + (e.message || e) + '</span>';
    });
  };

  /* ===== ژورنال ===== */
  var JKEY = 'tx_journal_v1';
  function loadJ() { try { return JSON.parse(localStorage.getItem(JKEY) || '[]'); } catch (e) { return []; } }
  function saveJ(a) { try { localStorage.setItem(JKEY, JSON.stringify(a.slice(0, 300))); } catch (e) {} }
  window.addJournal = function () {
    var sym = ($('jSym') && $('jSym').value || '').trim().toUpperCase();
    var dir = +($('jDir') && $('jDir').value) || 1;
    var entry = +($('jEntry') && $('jEntry').value);
    var exit = +($('jExit') && $('jExit').value);
    var qty = +($('jQty') && $('jQty').value) || 0;
    var pl = +($('jPl') && $('jPl').value);
    var note = ($('jNote') && $('jNote').value) || '';
    if (!sym || !(entry > 0)) { if ($('jMsg')) $('jMsg').textContent = TR('نماد و قیمت ورود لازم است.','Symbol and entry price are required.'); return; }
    if (!(pl === pl) && exit > 0 && qty > 0) pl = (exit - entry) * dir * qty;
    var rec = { id: Date.now(), sym: sym, d: dir, e: entry, x: exit || null, q: qty, pl: pl || 0, note: note, t: Date.now() };
    var a = loadJ(); a.unshift(rec); saveJ(a);
    if ($('jMsg')) $('jMsg').textContent = TR('✓ ثبت شد','✓ Saved');
    window.renderJournal();
  };
  window.renderJournal = function () {
    var a = loadJ(), el = $('jList');
    if (!el) return;
    if (!a.length) { el.innerHTML = TR('<div class="c mu">هنوز موردی ثبت نشده.</div>','<div class="c mu">Nothing recorded yet.</div>'); return; }
    var sum = a.reduce(function (s, r) { return s + (r.pl || 0); }, 0);
    var html = '<div class="c"><div class="big ' + (sum >= 0 ? 'G' : 'R') + TR('">جمع P/L: ','">Total P/L: ') + (sum >= 0 ? '+' : '') + sum.toFixed(2) + ' U</div></div>';
    html += a.map(function (r) {
      return '<div class="c lite"><div class="sg"><span><b>' + r.sym + '</b> ' + (r.d > 0 ? TR('🟢 لانگ','🟢 Long') : TR('🔴 شورت','🔴 Short')) +
        '<br><span class="mu">' + new Date(r.t).toLocaleString('fa-IR') + (r.note ? ' · ' + r.note : '') + '</span></span>' +
        '<b class="' + (r.pl >= 0 ? 'G' : 'R') + '" dir="ltr">' + (r.pl >= 0 ? '+' : '') + (+r.pl).toFixed(2) + '</b></div></div>';
    }).join('');
    el.innerHTML = html;
  };
  window.clearJournal = function () {
    if (confirm(TR('ژورنال پاک شود؟','Clear the journal?'))) { saveJ([]); window.renderJournal(); }
  };
  window.exportJournal = function () {
    var a = loadJ();
    var csv = 'time,symbol,dir,entry,exit,qty,pl,note\n' + a.map(function (r) {
      return [new Date(r.t).toISOString(), r.sym, r.d > 0 ? 'LONG' : 'SHORT', r.e, r.x || '', r.q, r.pl, JSON.stringify(r.note || '')].join(',');
    }).join('\n');
    var blob = new Blob([csv], { type: 'text/csv' });
    var ael = document.createElement('a');
    ael.href = URL.createObjectURL(blob);
    ael.download = 'journal.csv';
    ael.click();
  };

  /* enhance: load td key on start */
  window.addEventListener('load', function () {
    try {
      var k = localStorage.getItem('td_key');
      if (k && $('tdk')) $('tdk').value = k;
    } catch (e) {}
  });

  window.TX = { getX: getX, getDepth: getDepth, btc: getBtcCtx, fg: getFearGreed, bars: analyzeBars, cal: function () { return calState; }, getK: getK, analyze: fullAnalyze, planFrom: planFrom, ema: ema, fp: fp, getTD: getTD, corr: function () { return window.TXCorr; } };

  document.addEventListener('gesturestart', function (e) { e.preventDefault(); }, { passive: false });
})();
