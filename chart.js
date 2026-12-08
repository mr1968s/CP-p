/* نمودار کندلی — TradingView Lightweight Charts + ویجت کامل TradingView */
(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); };
  var LIB = ['https://cdn.jsdelivr.net/npm/lightweight-charts@4.2.0/dist/lightweight-charts.standalone.production.js',
    'https://unpkg.com/lightweight-charts@4.2.0/dist/lightweight-charts.standalone.production.js'];
  var TVMAP = { XAU: 'OANDA:XAUUSD', XAG: 'OANDA:XAGUSD', CL: 'TVC:USOIL', BZ: 'TVC:UKOIL', COPPER: 'COMEX:HG1!', NATGAS: 'NYMEX:NG1!' };
  var TVI = { '15m': '15', '1h': '60', '4h': '240', '1d': 'D' };
  var st = { sym: 'BTCUSDT', tf: '1h', mode: 'smart', on: { ema: 1, bb: 0, vol: 1, lv: 1 }, sub: 'rsi', tool: 0 };
  var ch = null, sb = null, S = {}, bars = [], an = null, lines = [], hl = [], timer = null, busy = 0, sync = 0, inited = 0;
  var TZ = -new Date().getTimezoneOffset() * 60;

  function msg(t) { var m = $('cMsg'); if (m) m.textContent = t; }
  function loadLib() {
    if (window.LightweightCharts) return Promise.resolve();
    function add(u) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
    return add(LIB[0]).catch(function () { return add(LIB[1]); });
  }
  function opt(h, tv) {
    return {
      autoSize: true, height: h,
      layout: { background: { color: '#071A3A' }, textColor: '#8BA8C8', fontFamily: 'Vazirmatn, system-ui' },
      grid: { vertLines: { color: 'rgba(90,150,255,.07)' }, horzLines: { color: 'rgba(90,150,255,.07)' } },
      crosshair: { mode: 0 },
      rightPriceScale: { borderColor: 'rgba(90,150,255,.25)' },
      timeScale: { borderColor: 'rgba(90,150,255,.25)', timeVisible: true, secondsVisible: false, rightOffset: 6, visible: tv },
      handleScale: { pinch: true, mouseWheel: true, axisPressedMouseMove: true },
      handleScroll: { pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false }
    };
  }

  /* ---- اندیکاتورها ---- */
  function rsiArr(c, n) {
    var o = [], g = 0, l = 0, i, d;
    for (i = 1; i < c.length; i++) {
      d = c[i] - c[i - 1];
      if (i <= n) { g += Math.max(d, 0); l += Math.max(-d, 0); if (i === n) { g /= n; l /= n; o[i] = l ? 100 - 100 / (1 + g / l) : 100; } }
      else { g = (g * (n - 1) + Math.max(d, 0)) / n; l = (l * (n - 1) + Math.max(-d, 0)) / n; o[i] = l ? 100 - 100 / (1 + g / l) : 100; }
    }
    return o;
  }
  function pts(T, arr, from) {
    var o = [];
    for (var i = from || 0; i < arr.length; i++) if (arr[i] != null && isFinite(arr[i])) o.push({ time: T[i], value: arr[i] });
    return o;
  }

  /* ---- ساخت نمودار ---- */
  function build() {
    var box = $('lwMain'); box.innerHTML = '';
    ch = LightweightCharts.createChart(box, opt(360, true));
    S.c = ch.addCandlestickSeries({ upColor: '#22C55E', downColor: '#F43F5E', borderVisible: false, wickUpColor: '#22C55E', wickDownColor: '#F43F5E' });
    S.v = ch.addHistogramSeries({ priceFormat: { type: 'volume' }, priceScaleId: 'vol', lastValueVisible: false, priceLineVisible: false });
    ch.priceScale('vol').applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
    var lo = function (col, w) { return ch.addLineSeries({ color: col, lineWidth: w || 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }); };
    S.e20 = lo('#38BDF8'); S.e50 = lo('#FBBF24'); S.e200 = lo('#E879F9', 2);
    S.bu = lo('rgba(148,163,184,.8)'); S.bm = lo('rgba(148,163,184,.45)'); S.bl = lo('rgba(148,163,184,.8)');
    ch.subscribeCrosshairMove(function (p) {
      var d = p && p.seriesData && p.seriesData.get(S.c), L = $('lwLeg');
      if (!d && bars.length) { var b = bars[bars.length - 1]; d = { open: b[0], high: b[1], low: b[2], close: b[3] }; }
      if (!d || !L) return;
      var up = d.close >= d.open, cls = up ? 'G' : 'R', pc = d.open ? (d.close - d.open) / d.open * 100 : 0;
      L.innerHTML = st.sym + ' · O ' + TX.fp(d.open) + ' H ' + TX.fp(d.high) + ' L ' + TX.fp(d.low) + ' C <b class="' + cls + '">' + TX.fp(d.close) + '</b> <span class="' + cls + '">' + (pc >= 0 ? '+' : '') + pc.toFixed(2) + '%</span>';
    });
    ch.subscribeClick(function (p) {
      if (!st.tool || !p || !p.point) return;
      var pr = S.c.coordinateToPrice(p.point.y);
      if (pr == null) return;
      hl.push(S.c.createPriceLine({ price: pr, color: '#FBBF24', lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: TR('خط','Line') }));
    });
    ch.timeScale().subscribeVisibleLogicalRangeChange(function (r) {
      if (r && sb && !sync) { sync = 1; try { sb.timeScale().setVisibleLogicalRange(r); } catch (e) {} sync = 0; }
    });
    buildSub();
  }
  function buildSub() {
    var box = $('lwSub');
    if (sb) { try { sb.remove(); } catch (e) {} sb = null; }
    box.innerHTML = '';
    if (st.sub === 'none') { box.style.display = 'none'; return; }
    box.style.display = 'block';
    sb = LightweightCharts.createChart(box, opt(110, false));
    var lo = function (col) { return sb.addLineSeries({ color: col, lineWidth: 1, priceLineVisible: false, lastValueVisible: true }); };
    if (st.sub === 'rsi') {
      S.s1 = lo('#A78BFA');
      S.s1.createPriceLine({ price: 70, color: 'rgba(244,63,94,.6)', lineWidth: 1, lineStyle: 2, axisLabelVisible: false, title: '' });
      S.s1.createPriceLine({ price: 30, color: 'rgba(34,197,94,.6)', lineWidth: 1, lineStyle: 2, axisLabelVisible: false, title: '' });
    } else {
      S.s1 = lo('#38BDF8'); S.s2 = lo('#FBBF24');
      S.s3 = sb.addHistogramSeries({ priceLineVisible: false, lastValueVisible: false });
    }
    sb.timeScale().subscribeVisibleLogicalRangeChange(function (r) {
      if (r && ch && !sync) { sync = 1; try { ch.timeScale().setVisibleLogicalRange(r); } catch (e) {} sync = 0; }
    });
    if (bars.length) drawSub();
  }

  function times() { return bars.map(function (b) { return Math.floor(b[5]) + TZ; }); }
  function draw() {
    if (!ch || !bars.length) return;
    var T = times(), c = bars.map(function (b) { return b[3]; }), n = c.length, i;
    S.c.setData(bars.map(function (b, k) { return { time: T[k], open: b[0], high: b[1], low: b[2], close: b[3] }; }));
    S.v.setData(st.on.vol ? bars.map(function (b, k) { return { time: T[k], value: b[4], color: b[3] >= b[0] ? 'rgba(34,197,94,.35)' : 'rgba(244,63,94,.35)' }; }) : []);
    S.e20.setData(st.on.ema ? pts(T, TX.ema(c, 20), 20) : []);
    S.e50.setData(st.on.ema ? pts(T, TX.ema(c, 50), 50) : []);
    S.e200.setData(st.on.ema && n > 220 ? pts(T, TX.ema(c, 200), 200) : []);
    var u = [], m = [], l = [];
    if (st.on.bb) for (i = 19; i < n; i++) {
      var w = c.slice(i - 19, i + 1), mean = w.reduce(function (a, b) { return a + b; }, 0) / 20;
      var sd = Math.sqrt(w.reduce(function (a, b) { return a + (b - mean) * (b - mean); }, 0) / 20);
      u.push({ time: T[i], value: mean + 2 * sd }); m.push({ time: T[i], value: mean }); l.push({ time: T[i], value: mean - 2 * sd });
    }
    S.bu.setData(u); S.bm.setData(m); S.bl.setData(l);
    drawSub();
  }
  function drawSub() {
    if (!sb || !bars.length) return;
    var T = times(), c = bars.map(function (b) { return b[3]; });
    if (st.sub === 'rsi') S.s1.setData(pts(T, rsiArr(c, 14), 14));
    else {
      var a = TX.ema(c, 12), b = TX.ema(c, 26), ml = a.map(function (x, i) { return x - b[i]; }), sg = TX.ema(ml, 9);
      S.s1.setData(pts(T, ml, 26)); S.s2.setData(pts(T, sg, 26));
      S.s3.setData(T.map(function (t, i) { var h = ml[i] - sg[i]; return { time: t, value: h, color: h >= 0 ? 'rgba(34,197,94,.55)' : 'rgba(244,63,94,.55)' }; }).slice(26));
    }
  }
  function drawLv() {
    lines.forEach(function (l) { try { S.c.removePriceLine(l); } catch (e) {} }); lines = [];
    var box = $('cPlan'); if (box) box.innerHTML = '';
    if (!st.on.lv || !an) return;
    function L(p, col, t, ls) { if (p == null || !isFinite(p)) return; lines.push(S.c.createPriceLine({ price: p, color: col, lineWidth: 1, lineStyle: ls, axisLabelVisible: true, title: t })); }
    L(an.sup, '#64748B', TR('حمایت','Support'), 2); L(an.res, '#64748B', TR('مقاومت','Resistance'), 2);
    var d = an.bias || (an.s >= 2 ? 1 : 0), cl = an.bias > 0 ? 'G' : an.bias < 0 ? 'R' : 'Y';
    var h = TR('<div>سوگیری: <b class="','<div>Bias: <b class="') + cl + '">' + (an.bias > 0 ? TR('صعودی','Bullish') : an.bias < 0 ? TR('نزولی','Bearish') : TR('بدون سیگنال واضح','No clear signal')) + TR('</b> · امتیاز ','</b> · score ') + an.s.toFixed(1) + ' · conf ' + an.conf + TR('٪</div>','%</div>');
    if (d) {
      var p = TX.planFrom(an, d, true, 1000, 0.01, 10);
      L(an.P, '#3B8CFF', TR('ورود','Entry'), 0); L(p.sl, '#F43F5E', 'SL', 0);
      p.t.forEach(function (x, i) { L(x, '#22C55E', 'TP' + (i + 1), 2); });
      h += TR('<div class="mu">خطوط روی نمودار: ورود ','<div class="mu">Lines on chart: entry ') + TX.fp(an.P) + ' · SL ' + TX.fp(p.sl) + ' · TP1 ' + TX.fp(p.t[0]) + '</div>';
    } else h += TR('<div class="mu">فعلاً پلان معاملاتی رسم نشد (جهت واضح نیست).</div>','<div class="mu">No trade plan drawn (direction unclear).</div>');
    if (box) box.innerHTML = h;
  }

  /* ---- داده ---- */
  function load(full) {
    if (busy) return; busy = 1; msg(TR('دریافت…','Fetching…'));
    var p = full ? TX.analyze(st.sym, st.tf) : TX.getK(st.sym, st.tf).then(function (k) { return k && { src: k[0], bars: k[1], an: an }; });
    p.then(function (r) {
      if (!r) { msg(TR('❌ داده دریافت نشد (VPN/نماد را بررسی کنید)','❌ No data (check VPN/symbol)')); return; }
      var seen = {};
      bars = r.bars.filter(function (b) { if (!b[5] || seen[b[5]]) return false; seen[b[5]] = 1; return true; }).sort(function (a, b) { return a[5] - b[5]; });
      if (full) an = r.an;
      draw(); drawLv();
      if (full) ch.timeScale().setVisibleLogicalRange({ from: Math.max(0, bars.length - 110), to: bars.length + 6 });
      msg('✓ ' + r.src + ' · ' + new Date().toLocaleTimeString('fa-IR'));
    }).catch(function () { msg(TR('❌ خطای شبکه','❌ Network error')); }).then(function () { busy = 0; });
  }

  /* ---- ویجت کامل TradingView ---- */
  function tvSym() {
    var b = st.sym.replace(/USDT$/, '');
    return TVMAP[b] || ('BINANCE:' + st.sym);
  }
  function tvDraw() {
    var box = $('tvBox');
    box.innerHTML = '<div class="tradingview-widget-container" style="height:100%;width:100%"><div class="tradingview-widget-container__widget" style="height:100%;width:100%"></div></div>';
    var s = document.createElement('script');
    s.src = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js'; s.async = true;
    s.text = JSON.stringify({
      autosize: true, symbol: tvSym(), interval: TVI[st.tf], timezone: 'Asia/Tehran', theme: 'dark', style: '1', locale: 'en',
      backgroundColor: '#071A3A', gridColor: 'rgba(90,150,255,0.07)', allow_symbol_change: true, withdateranges: true,
      hide_side_toolbar: false, save_image: true, calendar: false, support_host: 'https://www.tradingview.com'
    });
    box.firstChild.appendChild(s);
  }

  function setMode() {
    var tv = st.mode === 'tv';
    $('smartBox').style.display = tv ? 'none' : 'block';
    $('tvBox').style.display = tv ? 'block' : 'none';
    $('cTools').style.display = tv ? 'none' : 'block';
    if (tv) tvDraw();
  }
  function chips(id, attr, fn) {
    document.querySelectorAll('#' + id + ' .chip').forEach(function (b) {
      b.addEventListener('click', function () { fn(b, b.getAttribute(attr)); });
    });
  }
  function init() {
    if (inited) return Promise.resolve(); inited = 1;
    chips('cTf', 'data-tf', function (b, v) {
      st.tf = v; document.querySelectorAll('#cTf .chip').forEach(function (x) { x.classList.toggle('on', x === b); });
      if (st.mode === 'tv') tvDraw(); else load(true);
    });
    chips('cInd', 'data-ind', function (b, v) { st.on[v] = st.on[v] ? 0 : 1; b.classList.toggle('on', !!st.on[v]); draw(); drawLv(); });
    $('cSub').addEventListener('change', function () { st.sub = this.value; buildSub(); });
    $('cMode').addEventListener('change', function () { st.mode = this.value; setMode(); });
    $('cSym').addEventListener('change', function () { st.sym = this.value.toUpperCase().trim(); if (st.mode === 'tv') tvDraw(); else load(true); });
    $('cTool').addEventListener('click', function () { st.tool = st.tool ? 0 : 1; this.classList.toggle('on', !!st.tool); msg(st.tool ? TR('روی نمودار بزنید تا خط افقی بگذارید','Tap the chart to place a horizontal line') : ''); });
    $('cClear').addEventListener('click', function () { hl.forEach(function (l) { try { S.c.removePriceLine(l); } catch (e) {} }); hl = []; });
    $('cReload').addEventListener('click', function () { if (st.mode === 'tv') tvDraw(); else load(true); });
    $('cLive').addEventListener('change', function () {
      clearInterval(timer);
      if (this.checked) timer = setInterval(function () { if ($('panel-chart').classList.contains('on') && st.mode === 'smart') load(false); }, 15000);
    });
    return loadLib().then(function () { build(); }).catch(function () { msg(TR('❌ بارگذاری کتابخانه نمودار ممکن نشد؛ اینترنت/VPN را بررسی کنید.','❌ Chart library failed to load; check internet/VPN.')); inited = 0; });
  }

  window.__chartShow = function () {
    $('cSym').value = st.sym;
    var p = init() || Promise.resolve();
    p.then(function () { if (ch && !bars.length && st.mode === 'smart') load(true); });
  };
  window.openChart = function (sym, tf) {
    if (sym) st.sym = String(sym).toUpperCase();
    if (tf) { st.tf = tf; document.querySelectorAll('#cTf .chip').forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-tf') === tf); }); }
    bars = []; an = null;
    if (window.__goTab) window.__goTab('chart');
  };
})();
