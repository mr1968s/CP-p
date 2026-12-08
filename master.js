/* master.js — موتور «تریدر ارشد»: همگرایی چندلایه، ساختار بازار، شکار نقدینگی، رژیم بازار، چک‌لیست حرفه‌ای و بررسی تاریخی */
(function () {
  'use strict';
  var TRf = function (a, b) { return window.TR ? window.TR(a, b) : a; };
  var $ = function (i) { return document.getElementById(i); };
  var ICON = function (n) { return '<svg class="ic"><use href="#i-' + n + '"/></svg>'; };
  function fp(x) { if (window.TX && TX.fp) return TX.fp(x); var a = Math.abs(x); return a >= 100 ? x.toFixed(2) : a >= 1 ? x.toFixed(3) : x.toPrecision(4); }
  var clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };

  /* ---------- اندیکاتورها ---------- */
  function ema(a, n) { var k = 2 / (n + 1), o = [], p = a[0], i; for (i = 0; i < a.length; i++) { p = i ? a[i] * k + p * (1 - k) : a[0]; o.push(p); } return o; }
  function atrS(R, n) { var o = [], p = 0, i, t; for (i = 0; i < R.length; i++) { t = i ? Math.max(R[i][1] - R[i][2], Math.abs(R[i][1] - R[i - 1][3]), Math.abs(R[i][2] - R[i - 1][3])) : R[i][1] - R[i][2]; p = i < n ? (p * i + t) / (i + 1) : (p * (n - 1) + t) / n; o.push(p); } return o; }
  function rsi(c, n) { n = n || 14; var g = 0, l = 0, i, d, r = 50; for (i = 1; i < c.length; i++) { d = c[i] - c[i - 1]; if (i <= n) { g += Math.max(d, 0) / n; l += Math.max(-d, 0) / n; } else { g = (g * (n - 1) + Math.max(d, 0)) / n; l = (l * (n - 1) + Math.max(-d, 0)) / n; } r = l === 0 ? 100 : 100 - 100 / (1 + g / l); } return r; }
  function adx(R, n) {
    n = n || 14; var tr = [], pd = [], md = [], i, up, dn;
    for (i = 1; i < R.length; i++) { up = R[i][1] - R[i - 1][1]; dn = R[i - 1][2] - R[i][2]; pd.push(up > dn && up > 0 ? up : 0); md.push(dn > up && dn > 0 ? dn : 0); tr.push(Math.max(R[i][1] - R[i][2], Math.abs(R[i][1] - R[i - 1][3]), Math.abs(R[i][2] - R[i - 1][3]))); }
    function sm(a) { var o = [], s = 0; for (var k = 0; k < a.length; k++) { if (k < n) { s += a[k]; o.push(k === n - 1 ? s : NaN); } else { s = s - s / n + a[k]; o.push(s); } } return o; }
    var T = sm(tr), Pp = sm(pd), Mm = sm(md), dx = [], pi = 0, mi = 0;
    for (i = 0; i < T.length; i++) { if (isNaN(T[i])) continue; pi = 100 * Pp[i] / T[i]; mi = 100 * Mm[i] / T[i]; dx.push(100 * Math.abs(pi - mi) / ((pi + mi) || 1)); }
    if (dx.length < n) return { adx: 20, pdi: pi, mdi: mi };
    var a = dx.slice(0, n).reduce(function (x, y) { return x + y; }, 0) / n; for (i = n; i < dx.length; i++) a = (a * (n - 1) + dx[i]) / n;
    return { adx: a, pdi: pi, mdi: mi };
  }
  function pivots(R, k, from) {
    var H = [], L = [], i, j, hi, lo;
    for (i = Math.max(k, from); i < R.length - k; i++) {
      hi = -Infinity; lo = Infinity; for (j = i - k; j <= i + k; j++) { hi = Math.max(hi, R[j][1]); lo = Math.min(lo, R[j][2]); }
      if (R[i][1] === hi) H.push({ i: i, v: R[i][1] }); if (R[i][2] === lo) L.push({ i: i, v: R[i][2] });
    }
    return { H: H, L: L };
  }
  function agg(R, f) { var o = [], i, j, h, l; for (i = 0; i + f <= R.length; i += f) { h = -Infinity; l = Infinity; var v = 0; for (j = i; j < i + f; j++) { h = Math.max(h, R[j][1]); l = Math.min(l, R[j][2]); v += R[j][4]; } o.push([R[i][0], h, l, R[i + f - 1][3], v]); } return o; }
  function median(a) { var s = a.slice().sort(function (x, y) { return x - y; }); return s[Math.floor(s.length / 2)]; }

  /* ---------- رأی‌دهندهٔ A: موتور ساختاری ---------- */
  function evalStruct(R, opt) {
    opt = opt || {}; var n = R.length; if (n < 120) return null;
    var c = R.map(function (x) { return x[3]; }), P = c[n - 1], i;
    var e20 = ema(c, 20), e50 = ema(c, 50), e200 = ema(c, Math.min(200, n - 1)), AS = atrS(R, 14), A = AS[n - 1] || 1e-9;
    var AD = adx(R, 14), rs = rsi(c, 14);
    var m12 = ema(c, 12), m26 = ema(c, 26), ml = m12.map(function (x, k) { return x - m26[k]; }), sg = ema(ml, 9), hist = ml.map(function (x, k) { return x - sg[k]; });
    var htf = opt.htf;
    if (htf === undefined || htf === null) { var HT = agg(R, 4), hc = HT.map(function (x) { return x[3]; }), h20 = ema(hc, 20), h50 = ema(hc, 50), hn = hc.length - 1; htf = hc[hn] > h50[hn] && h20[hn] > h50[hn] ? 1 : hc[hn] < h50[hn] && h20[hn] < h50[hn] ? -1 : 0; }
    var pv = pivots(R, 3, n - 90), ph = pv.H, pl = pv.L, st = 0;
    if (ph.length >= 2 && pl.length >= 2) { var hh = ph[ph.length - 1].v > ph[ph.length - 2].v, hl = pl[pl.length - 1].v > pl[pl.length - 2].v; if (hh && hl) st = 1; else if (!hh && !hl) st = -1; }
    var lastH = ph.length ? ph[ph.length - 1].v : null, lastL = pl.length ? pl[pl.length - 1].v : null;
    var bos = (lastH !== null && P > lastH) ? 1 : (lastL !== null && P < lastL) ? -1 : 0;
    var sweep = 0, swLvl = null, b, hiP, loP, k;
    for (k = 1; k <= 3 && !sweep; k++) {
      b = n - k; hiP = -Infinity; loP = Infinity; for (i = b - 20; i < b; i++) { if (i < 0) continue; hiP = Math.max(hiP, R[i][1]); loP = Math.min(loP, R[i][2]); }
      if (R[b][1] > hiP && R[b][3] < hiP && c[n - 1] < hiP) { sweep = -1; swLvl = R[b][1]; }
      else if (R[b][2] < loP && R[b][3] > loP && c[n - 1] > loP) { sweep = 1; swLvl = R[b][2]; }
    }
    var ext = (P - e20[n - 1]) / A, volR = AS[n - 1] / (median(AS.slice(-100)) || 1);
    var vs = 0; for (i = n - 21; i < n - 1; i++) vs += R[i][4]; var vavg = vs / 20, vr = vavg ? R[n - 1][4] / vavg : 1;
    var ob = 0; for (i = n - 20; i < n; i++) ob += R[i][3] > R[i - 1][3] ? R[i][4] : R[i][3] < R[i - 1][3] ? -R[i][4] : 0;
    var stk = e20[n - 1] > e50[n - 1] && e50[n - 1] > e200[n - 1] ? 1 : e20[n - 1] < e50[n - 1] && e50[n - 1] < e200[n - 1] ? -1 : 0;
    var side = P > e50[n - 1] ? 1 : -1;
    var regime = volR > 1.8 ? 'volatile' : AD.adx >= 23 && (e20[n - 1] > e50[n - 1]) === (P > e50[n - 1]) ? 'trend' : AD.adx < 18 ? 'range' : 'transition';
    var B = 0, S = 0;
    function vote(w, dir, frac) { frac = clamp(frac == null ? 1 : frac, 0, 1); if (dir > 0) B += w * frac; else if (dir < 0) S += w * frac; }
    vote(20, stk || side, stk ? 1 : 0.45); vote(20, htf, 1); vote(15, st, 0.7); vote(15, bos, 0.3);
    var hd = hist[n - 1], hp = hist[n - 2];
    vote(12, hd > 0 ? 1 : -1, (hd > hp ? 1 : 0.5) * (rs > 45 && rs < 72 || rs < 55 && rs > 28 ? 1 : 0.5));
    vote(10, side, ext * side <= -0.3 ? 0.5 : (Math.abs(ext) <= 1.2 ? 1 : Math.abs(ext) <= 2.5 ? 0.5 : 0));
    vote(8, ob > 0 ? 1 : -1, vr > 1.2 ? 1 : 0.6); vote(10, sweep, 1);
    var stDir = 1, fu, fl, bu, bl, mid; for (i = 10; i < n; i++) { mid = (R[i][1] + R[i][2]) / 2; bu = mid + 3 * AS[i]; bl = mid - 3 * AS[i]; if (i === 10) { fu = bu; fl = bl; } else { fu = (bu < fu || c[i - 1] > fu) ? bu : fu; fl = (bl > fl || c[i - 1] < fl) ? bl : fl; } if (d0(stDir, c[i], fl, fu) !== stDir) stDir = -stDir; }
    function d0(d, cc, l, u) { return d === 1 && cc < l ? -1 : d === -1 && cc > u ? 1 : d; }
    vote(5, stDir, 1);
    return { B: B, S: S, v: clamp((B - S) / 55, -1, 1), ctx: { P: P, A: A, e20: e20[n - 1], ph: ph, pl: pl, lastH: lastH, lastL: lastL, sweep: sweep, swLvl: swLvl, ext: ext, volR: volR, vr: vr, ob: ob, stk: stk, st: st, htf: htf, hd: hd, rs: rs, regime: regime, adx: AD.adx } };
  }

  /* ---------- رأی‌دهندهٔ C: زمینهٔ مشتقات و احساسات (ایدهٔ نسخهٔ Grok) ---------- */
  function evalContext(x, sym, price, bars) {
    var pts = 0, why = [], n = bars ? bars.length : 0;
    function add(w, fa, en) { pts += w; why.push([TRf(fa, en), w]); }
    if (!x) return { v: 0, pts: 0, why: why, has: false };
    var has = false;
    if (x.fund != null && !isNaN(x.fund)) { has = true;
      if (x.fund > 0.08) add(-1.6, 'فاندینگ خیلی بالا (ازدحام لانگ)', 'Very high funding (crowded longs)');
      else if (x.fund < -0.04) add(1.6, 'فاندینگ منفی (ازدحام شورت)', 'Negative funding (crowded shorts)');
      else if (Math.abs(x.fund) > 0.03) add(x.fund > 0 ? -0.4 : 0.4, 'فاندینگ متوسط', 'Moderate funding'); }
    if (x.ls != null && !isNaN(x.ls)) { has = true;
      if (x.ls > 2.2) add(-0.9, 'ازدحام لانگ‌ها (L/S بالا)', 'Long crowding (high L/S)');
      else if (x.ls < 0.55) add(0.9, 'ازدحام شورت‌ها (L/S پایین)', 'Short crowding (low L/S)'); }
    if (x.oi && n > 25) { has = true; var ch = price - bars[Math.max(0, n - 21)][3];
      if (x.oi > 0 && ch > 0) add(0.7, 'OI↑ و قیمت↑ (ورود پول واقعی)', 'OI↑ with price↑ (real inflow)');
      else if (x.oi > 0 && ch < 0) add(-0.8, 'OI↑ و قیمت↓ (فشار شورت / تله)', 'OI↑ with price↓ (short build-up / trap)');
      else if (x.oi < 0 && ch > 0) add(-0.3, 'OI↓ و قیمت↑ (رشد ضعیف)', 'OI↓ with price↑ (weak rally)');
      else if (x.oi < 0 && ch < 0) add(0.3, 'OI↓ و قیمت↓ (تخلیه)', 'OI↓ with price↓ (flush)'); }
    if (x.fg != null) { has = true; if (x.fg <= 20) add(0.8, 'ترس شدید بازار', 'Extreme market fear'); else if (x.fg >= 80) add(-0.8, 'طمع شدید بازار', 'Extreme market greed'); }
    if (x.btc && sym !== 'BTCUSDT' && /USDT$/.test(sym) && !/^(XAU|XAG|PAXG|XAUT|CL|BZ|NG|HG)/.test(sym)) { has = true; if (x.btc) add(x.btc * 0.8, 'همسویی با BTC', 'BTC alignment'); }
    return { v: clamp(pts / 4, -1, 1), pts: pts, why: why, has: has };
  }


  /* ---------- شورای ۱۰۰ تریدر (مدل‌سازی مکاتب اصلی تاریخ معاملات) ----------
     هر مکتب نمایندهٔ ده‌ها تریدر شناخته‌شده است (Trend: Livermore/Turtles،
     Breakout: momentum pros، MeanRev: fade specialists، SMC: ICT/liquidity،
     Volume: Wyckoff، Crypto: funding/OI specialists، MultiTF: institutional،
     Risk: risk-first pros). رأی هر مکتب روی بازار فعلی مقایسه و اجماع گرفته می‌شود. */
  function schoolVotes(R, o) {
    o = o || {};
    var n = R.length; if (n < 50) return null;
    var c = R.map(function (x) { return x[3]; }), h = R.map(function (x) { return x[1]; }), l = R.map(function (x) { return x[2]; }), v = R.map(function (x) { return x[4]; });
    var P = c[n - 1];
    var e20 = ema(c, 20), e50 = ema(c, 50), e200 = n > 210 ? ema(c, 200) : null;
    var A = atrS(R, 14), atr = A[n - 1] || 1;
    var rs = rsi(c, 14);
    var vs = 0, i; for (i = n - 21; i < n - 1; i++) vs += v[i];
    var vAvg = vs / 20, vr = vAvg > 0 ? v[n - 1] / vAvg : 1;
    var side = e20[n - 1] > e50[n - 1] ? 1 : -1;
    var slope = e20[n - 1] - e20[Math.max(0, n - 6)];
    var ext = (P - e20[n - 1]) / atr;
    var hh = Math.max.apply(null, h.slice(-20)), ll = Math.min.apply(null, l.slice(-20));
    var bosUp = P > hh * 0.998 && c[n - 1] > c[n - 2], bosDn = P < ll * 1.002 && c[n - 1] < c[n - 2];
    var sweepHi = h[n - 1] > hh && c[n - 1] < h[n - 1] - atr * 0.15;
    var sweepLo = l[n - 1] < ll && c[n - 1] > l[n - 1] + atr * 0.15;
    var htf = o.htf || 0;
    var fund = o.x && o.x.fund, ls = o.x && o.x.ls, oi = o.x && o.x.oi, fg = o.x && o.x.fg;
    var calL = o.calRisk && o.calRisk.level;
    var blackout = calL === 'blackout';

    function S(id, nameFa, nameEn, dir, conf, whyFa, whyEn) {
      return { id: id, name: TRf(nameFa, nameEn), dir: dir, conf: Math.round(clamp(conf, 5, 95)), why: TRf(whyFa, whyEn) };
    }
    var list = [];

    // 1) Trend Following — Livermore, Dennis, Turtles, trend CTAs
    var tDir = 0, tConf = 30, tWhy = 'بدون روند واضح';
    if (side && slope * side > 0 && (!e200 || (side > 0 ? P > e200[n-1] : P < e200[n-1]))) {
      tDir = side; tConf = 55 + Math.min(25, Math.abs(ext) * 6) + (htf === side ? 12 : 0);
      tWhy = 'هم‌جهت EMA20/50' + (e200 ? ' و EMA200' : '') + (htf === side ? ' + HTF' : '');
    } else if (side && htf === side) { tDir = side; tConf = 48; tWhy = 'فقط همسویی HTF'; }
    if (Math.abs(ext) > 3.2) { tConf -= 18; tWhy += ' · کشیده'; }
    list.push(S('trend', 'دنبال‌کننده روند', 'Trend Following', tDir, tConf, tWhy, tWhy));

    // 2) Breakout / Momentum
    var bDir = 0, bConf = 28, bWhy = 'بدون شکست';
    if (bosUp) { bDir = 1; bConf = 58 + (vr > 1.3 ? 12 : 0) + (rs > 52 && rs < 78 ? 8 : 0); bWhy = 'شکست سقف + ' + (vr > 1.3 ? 'حجم' : 'حجم ضعیف'); }
    else if (bosDn) { bDir = -1; bConf = 58 + (vr > 1.3 ? 12 : 0) + (rs < 48 && rs > 22 ? 8 : 0); bWhy = 'شکست کف + ' + (vr > 1.3 ? 'حجم' : 'حجم ضعیف'); }
    list.push(S('break', 'بریک‌اوت / مومنتوم', 'Breakout / Momentum', bDir, bConf, bWhy, bWhy));

    // 3) Mean Reversion — fade extremes
    var mDir = 0, mConf = 25, mWhy = 'بدون اشباع';
    if (rs > 78 && ext > 2.2) { mDir = -1; mConf = 52 + Math.min(20, (rs - 70)); mWhy = 'اشباع خرید RSI ' + rs.toFixed(0); }
    else if (rs < 22 && ext < -2.2) { mDir = 1; mConf = 52 + Math.min(20, (30 - rs)); mWhy = 'اشباع فروش RSI ' + rs.toFixed(0); }
    else if (rs > 70 && fund != null && fund > 0.06) { mDir = -1; mConf = 48; mWhy = 'RSI بالا + فاندینگ سنگین'; }
    else if (rs < 30 && fund != null && fund < -0.03) { mDir = 1; mConf = 48; mWhy = 'RSI پایین + فاندینگ منفی'; }
    list.push(S('mean', 'بازگشت به میانگین', 'Mean Reversion', mDir, mConf, mWhy, mWhy));

    // 4) Smart Money / Liquidity (ICT-style simplified)
    var sDir = 0, sConf = 30, sWhy = 'بدون شکار نقدینگی واضح';
    if (sweepLo && side >= 0) { sDir = 1; sConf = 62 + (htf >= 0 ? 10 : 0); sWhy = 'سوئیپ کف + بازگشت'; }
    else if (sweepHi && side <= 0) { sDir = -1; sConf = 62 + (htf <= 0 ? 10 : 0); sWhy = 'سوئیپ سقف + بازگشت'; }
    else if (bosUp && htf > 0) { sDir = 1; sConf = 50; sWhy = 'BOS صعودی با HTF'; }
    else if (bosDn && htf < 0) { sDir = -1; sConf = 50; sWhy = 'BOS نزولی با HTF'; }
    list.push(S('smc', 'اسمارت مانی / نقدینگی', 'Smart Money / Liquidity', sDir, sConf, sWhy, sWhy));

    // 5) Volume / Wyckoff-style
    var vDir = 0, vConf = 28, vWhy = 'حجم خنثی';
    if (vr > 1.6 && c[n-1] > c[n-2] && side > 0) { vDir = 1; vConf = 58; vWhy = 'حجم بالا روی کندل صعودی'; }
    else if (vr > 1.6 && c[n-1] < c[n-2] && side < 0) { vDir = -1; vConf = 58; vWhy = 'حجم بالا روی کندل نزولی'; }
    else if (vr < 0.7) { vDir = 0; vConf = 20; vWhy = 'حجم بسیار ضعیف — صبر'; }
    else if (vr > 1.2) { vDir = side; vConf = 42; vWhy = 'حجم نسبی ' + vr.toFixed(2) + 'x'; }
    list.push(S('vol', 'حجم / وایکوف', 'Volume / Wyckoff', vDir, vConf, vWhy, vWhy));

    // 6) Crypto-native — funding, OI, F&G
    var cDir = 0, cConf = 25, cWhy = 'بدون سیگنال مشتقه';
    if (fund != null && !isNaN(fund)) {
      if (fund > 0.08) { cDir = -1; cConf = 60; cWhy = 'فاندینگ افراطی مثبت → شورت'; }
      else if (fund < -0.04) { cDir = 1; cConf = 60; cWhy = 'فاندینگ منفی → لانگ'; }
      else if (fund > 0.04) { cDir = -1; cConf = 40; cWhy = 'فاندینگ بالا'; }
      else if (fund < -0.02) { cDir = 1; cConf = 40; cWhy = 'فاندینگ منفی ملایم'; }
    }
    if (fg != null) {
      if (fg <= 20) { cDir = cDir || 1; cConf = Math.max(cConf, 55); cWhy += (cWhy ? ' · ' : '') + 'ترس شدید'; }
      else if (fg >= 80) { cDir = cDir || -1; cConf = Math.max(cConf, 55); cWhy += (cWhy ? ' · ' : '') + 'طمع شدید'; }
    }
    if (ls != null && ls > 2.5) { cDir = -1; cConf = Math.max(cConf, 48); cWhy += ' · ازدحام لانگ'; }
    else if (ls != null && ls < 0.5) { cDir = 1; cConf = Math.max(cConf, 48); cWhy += ' · ازدحام شورت'; }
    list.push(S('crypto', 'کریپتو‌نیتیو', 'Crypto-native', cDir, cConf, cWhy || 'خنثی', cWhy || 'Flat'));

    // 7) Multi-TF Institutional
    var iDir = 0, iConf = 30, iWhy = 'بدون همگرایی';
    if (htf && side === htf) { iDir = htf; iConf = 68 + (Math.abs(ext) < 2 ? 8 : 0); iWhy = 'همگرایی کامل TF فعلی + بالاتر'; }
    else if (htf && side !== htf) { iDir = 0; iConf = 22; iWhy = 'تضاد تایم‌فریم‌ها — صبر نهادی'; }
    else if (htf) { iDir = htf; iConf = 45; iWhy = 'فقط HTF'; }
    list.push(S('mtf', 'چندتایم‌فریم نهادی', 'Institutional Multi-TF', iDir, iConf, iWhy, iWhy));

    // 8) Risk-First filter school (many pros: only trade when calendar clear + RR potential)
    var rDir = 0, rConf = 30, rWhy = 'ریسک‌اول: شرایط متوسط';
    if (blackout) { rDir = 0; rConf = 10; rWhy = 'پنجره خبری High — ورود ممنوع'; }
    else if (calL === 'caution') { rDir = side; rConf = 35; rWhy = 'نزدیک خبر — سایز نصف'; }
    else {
      var ok = (tDir || bDir || sDir) && vr >= 0.85;
      if (ok) { rDir = tDir || bDir || sDir; rConf = 55 + (htf === rDir ? 15 : 0); rWhy = 'تقویم باز + ستاپ قابل قبول'; }
      else { rDir = 0; rConf = 25; rWhy = 'ستاپ برای ریسک‌اول کافی نیست'; }
    }
    list.push(S('risk', 'ریسک‌اول (حرفه‌ای‌ها)', 'Risk-First Pros', rDir, rConf, rWhy, rWhy));

    // Consensus weighted vote
    var weights = { trend: 1.15, break: 1.0, mean: 0.85, smc: 1.1, vol: 0.95, crypto: 1.05, mtf: 1.25, risk: 1.2 };
    var up = 0, dn = 0, flatW = 0, totalW = 0;
    list.forEach(function (s) {
      var w = (weights[s.id] || 1) * (s.conf / 100);
      totalW += w;
      if (s.dir > 0) up += w;
      else if (s.dir < 0) dn += w;
      else flatW += w;
    });
    var consDir = 0;
    if (up > dn * 1.15 && up > flatW * 0.7) consDir = 1;
    else if (dn > up * 1.15 && dn > flatW * 0.7) consDir = -1;
    var agree = list.filter(function (s) { return s.dir && s.dir === consDir; }).length;
    var consConf = consDir ? clamp(40 + agree * 6 + (up + dn) / Math.max(totalW, 0.01) * 25, 8, 92) : clamp(25 - Math.abs(up - dn) * 20, 5, 40);

    return { schools: list, dir: consDir, conf: Math.round(consConf), agree: agree, total: list.length, up: up, dn: dn };
  }


  /* ---------- ترکیب سه رأی‌دهنده ---------- */
  var HTF_OF = { '5m': '15m', '15m': '1h', '1h': '4h', '4h': '1d' };
  function ensemble(R, o) {
    o = o || {}; var A = evalStruct(R, { htf: o.htf }); if (!A) return null;
    var cx = A.ctx, n = R.length, i;
    var an = null; try { if (window.TX && TX.bars) an = TX.bars(R, { htf: o.htf == null ? cx.htf : o.htf, fund: o.x && o.x.fund, ls: o.x && o.x.ls, oi: o.x && o.x.oi, btcBias: o.x && o.x.btc, fg: o.x && o.x.fg, calRisk: o.calRisk }); } catch (e) {}
    var vB = an ? clamp(an.s / 5, -1, 1) : 0, C = evalContext(o.x, o.sym || '', cx.P, R);
    var W = { A: 0.45, B: an ? 0.35 : 0, C: C.has ? 0.20 : 0 }, ws = W.A + W.B + W.C;
    var total = (W.A * A.v + W.B * vB + W.C * C.v) / ws;
    var dir = total >= 0.22 ? 1 : total <= -0.22 ? -1 : 0;
    var votes = [['A', A.v, W.A], ['B', vB, W.B], ['C', C.v, W.C]].filter(function (x) { return x[2] > 0; });
    var agree = dir ? votes.filter(function (x) { return x[1] * dir >= 0.12; }).length : 0, need = votes.length;
    var flags = [], pen = 0, ext = cx.ext, rs = cx.rs, htf = cx.htf, sweep = cx.sweep, regime = cx.regime;
    var calL = o.calRisk && o.calRisk.level, blackout = calL === 'blackout';
    if (dir) {
      if (regime === 'range' && !sweep) { flags.push(TRf('بازار رنج/بی‌جهت است؛ معامله‌گر حرفه‌ای صبر می‌کند', 'Range-bound chop; pros stay out')); pen += 16; }
      if (htf && htf !== dir && sweep !== dir) { flags.push(TRf('خلاف روند تایم‌فریم بالاتر', 'Against higher-timeframe trend')); pen += 14; }
      if (ext * dir > 2.8) { flags.push(TRf('قیمت از EMA20 دور شده؛ دنبال‌کردن قیمت پرریسک است', 'Price is extended from EMA20; chasing is risky')); pen += 14; }
      if ((dir > 0 && rs > 78) || (dir < 0 && rs < 22)) { flags.push(TRf('اشباع شدید مومنتوم', 'Momentum exhaustion')); pen += 10; }
      if (regime === 'volatile') { flags.push(TRf('نوسان غیرعادی؛ حجم را نصف کنید', 'Abnormal volatility; halve the size')); pen += 6; }
      if (cx.vr < 0.6) { flags.push(TRf('حجم معاملات ضعیف است', 'Weak trading volume')); pen += 6; }
      if (blackout) { flags.push(TRf('پنجرهٔ خبری High؛ تا بعد از خبر صبر یا حجم کم', 'High-impact news window; wait or trade small')); pen += 12; }
      else if (calL === 'caution') { flags.push(TRf('نزدیک خبر مهم اقتصادی', 'Near major economic news')); pen += 5; }
      if (need >= 2 && agree < 2) { flags.push(TRf('تحلیل‌های مستقل با هم هم‌نظر نیستند', 'Independent analyses disagree')); pen += 10; }
    }
    var conf = dir ? clamp(40 + Math.abs(total) * 55 + (agree - 1) * 6 + (o.htf != null && o.htf === dir ? 7 : 0) + (regime === 'trend' ? 4 : 0) - pen, 5, 94) : clamp(30 - Math.abs(total) * 40, 5, 35);
    if (dir && ((dir > 0 && rs > 82) || (dir < 0 && rs < 18))) conf = Math.min(conf, 62);
    var grade = !dir ? 'WAIT' : (conf >= 76 && agree >= Math.min(need, 3)) ? 'A' : conf >= 64 ? 'B' : conf >= 53 ? 'C' : 'WAIT';
    if (blackout && Math.abs(total) < 0.55) grade = 'WAIT';
    var plan = null;
    if (dir && grade !== 'WAIT') {
      var entry = ext * dir > 1.8 ? cx.e20 : cx.P, dist, struct = dir > 0 ? (cx.lastL !== null ? cx.lastL : cx.P - 2 * cx.A) : (cx.lastH !== null ? cx.lastH : cx.P + 2 * cx.A);
      if (sweep === dir && cx.swLvl !== null) struct = cx.swLvl;
      dist = clamp(Math.abs(entry - struct) + 0.3 * cx.A, 0.8 * cx.A, 3 * cx.A); if (calL === 'blackout') dist = Math.min(dist * 1.25, 3.5 * cx.A);
      var opp = null, arr = dir > 0 ? cx.ph : cx.pl; for (i = 0; i < arr.length; i++) { var lv = arr[i].v; if ((lv - entry) * dir > 0 && (opp === null || (lv - entry) * dir < (opp - entry) * dir)) opp = lv; }
      var rrS = opp !== null ? Math.abs(opp - entry) / dist : null;
      plan = { entry: entry, pullback: entry !== cx.P, sl: entry - dir * dist, t1: entry + dir * 1.5 * dist, t2: entry + dir * 2.5 * dist, t3: entry + dir * 4 * dist, dist: dist, rrLevel: rrS, size: (grade === 'A' ? 1 : grade === 'B' ? 0.75 : 0.5) * (regime === 'volatile' || blackout ? 0.5 : 1) };
      if (rrS !== null && rrS < 1.2) { flags.push(TRf('سطح مقابل نزدیک است (R:R کم تا ساختار)', 'Opposing level is close (low R:R to structure)')); conf = Math.max(0, conf - 8); if (conf < 53) { grade = 'WAIT'; plan = null; } }
    }
    var up = Math.round(100 / (1 + Math.exp(-total * 2.6)));
    var ck = [
      [TRf('روند تایم‌فریم بالاتر', 'Higher-timeframe trend'), htf === 0 ? 0 : (htf === dir ? 1 : -1), htf > 0 ? TRf('صعودی', 'Up') : htf < 0 ? TRf('نزولی', 'Down') : TRf('خنثی', 'Flat')],
      [TRf('ساختار بازار (HH/HL ، LH/LL)', 'Market structure (HH/HL, LH/LL)'), cx.st === 0 ? 0 : (cx.st === dir ? 1 : -1), cx.st > 0 ? 'HH/HL' : cx.st < 0 ? 'LH/LL' : TRf('مبهم', 'Unclear')],
      [TRf('چینش EMA 20/50/200', 'EMA 20/50/200 stack'), cx.stk === 0 ? 0 : (cx.stk === dir ? 1 : -1), cx.stk > 0 ? TRf('صعودی', 'Bullish') : cx.stk < 0 ? TRf('نزولی', 'Bearish') : TRf('درهم', 'Mixed')],
      [TRf('مومنتوم (MACD + RSI)', 'Momentum (MACD + RSI)'), dir ? ((cx.hd > 0 ? 1 : -1) === dir ? 1 : -1) : 0, 'RSI ' + rs.toFixed(0)],
      [TRf('جای ورود (فاصله از EMA20)', 'Entry location (distance from EMA20)'), dir ? (ext * dir > 2.8 ? -1 : Math.abs(ext) <= 1.5 ? 1 : 0) : 0, ext.toFixed(1) + ' ATR'],
      [TRf('تأیید حجم / OBV', 'Volume / OBV confirmation'), dir ? ((cx.ob > 0 ? 1 : -1) === dir ? (cx.vr > 1.1 ? 1 : 0) : -1) : 0, cx.vr.toFixed(1) + 'x'],
      [TRf('شکار نقدینگی (Sweep)', 'Liquidity sweep'), sweep === 0 ? 0 : (sweep === dir ? 1 : -1), sweep > 0 ? TRf('زیر حمایت', 'Below support') : sweep < 0 ? TRf('بالای مقاومت', 'Above resistance') : TRf('ندارد', 'None')],
      [TRf('رژیم بازار', 'Market regime'), regime === 'trend' ? 1 : regime === 'range' || regime === 'volatile' ? -1 : 0, { trend: TRf('روندی', 'Trending'), range: TRf('رنج', 'Range'), volatile: TRf('پرنوسان', 'Volatile'), transition: TRf('گذار', 'Transition') }[regime] + ' · ADX ' + cx.adx.toFixed(0)],
      [TRf('مشتقات و احساسات', 'Derivatives & sentiment'), C.has ? (dir ? (C.v * dir > 0.1 ? 1 : C.v * dir < -0.1 ? -1 : 0) : 0) : 0, C.has ? (C.pts >= 0 ? '+' : '') + C.pts.toFixed(1) : TRf('بدون داده', 'No data')],
      [TRf('تقویم اقتصادی', 'Economic calendar'), blackout ? -1 : calL === 'caution' ? 0 : 1, blackout ? TRf('پنجرهٔ خبری', 'News window') : calL === 'caution' ? TRf('احتیاط', 'Caution') : TRf('آرام', 'Calm')],
      [TRf('R:R تا ساختار ≥ ۲', 'R:R to structure ≥ 2'), plan && plan.rrLevel !== null ? (plan.rrLevel >= 2 ? 1 : plan.rrLevel >= 1.2 ? 0 : -1) : 0, plan && plan.rrLevel !== null ? plan.rrLevel.toFixed(1) : '—']
    ];
    return { dir: dir, grade: grade, conf: Math.round(conf), up: up, total: total, agree: agree, need: need, voters: { A: A.v, B: vB, C: C.has ? C.v : null }, ctxWhy: C.why.sort(function (a, b) { return Math.abs(b[1]) - Math.abs(a[1]); }).slice(0, 6), plan: plan, flags: flags, checks: ck, price: cx.P, regime: regime };
  }

  /* ---------- بررسی تاریخی (A + B، بدون مشتقات) ---------- */
  function backtest(R) {
    var n = R.length, res = [], i = 130, j, ev, p, out, d, entry;
    while (i < n - 2) {
      ev = ensemble(R.slice(0, i + 1), {});
      if (ev && ev.plan && (ev.grade === 'A' || ev.grade === 'B')) {
        p = ev.plan; d = ev.dir; out = null; entry = R[i][3];
        for (j = i + 1; j < Math.min(n, i + 31); j++) {
          var hit1 = d > 0 ? R[j][1] >= p.t1 : R[j][2] <= p.t1, hitS = d > 0 ? R[j][2] <= p.sl : R[j][1] >= p.sl;
          if (hitS) { out = -1; break; } if (hit1) { out = 1.5; break; }
        }
        if (out === null) { j = Math.min(n - 1, i + 30); out = clamp(d * (R[j][3] - entry) / p.dist, -1, 1.5); }
        res.push(out); i = j + 1;
      } else i++;
    }
    var w = res.filter(function (x) { return x > 0; }).length, tot = res.reduce(function (a, x) { return a + x; }, 0);
    return { n: res.length, wr: res.length ? w / res.length * 100 : 0, avg: res.length ? tot / res.length : 0, tot: tot };
  }

  /* ---------- نمایش ---------- */
  var manualRun = false, LAST = { sym: 'BTCUSDT', tf: '1h', bal: 1000, risk: 1 }, timer = null, runId = 0;
  function ring(conf, col) {
    var C = 2 * Math.PI * 44, off = C * (1 - conf / 100);
    return '<svg viewBox="0 0 100 100" class="ring"><circle cx="50" cy="50" r="44" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="7"/><circle cx="50" cy="50" r="44" fill="none" stroke="' + col + '" stroke-width="7" stroke-linecap="round" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '" transform="rotate(-90 50 50)"/><text x="50" y="55" text-anchor="middle" class="ringT">' + conf + '</text></svg>';
  }
  function voter(name, v) {
    if (v === null) return '<div class="vt na"><span>' + name + '</span><i><b style="width:0"></b></i><em>—</em></div>';
    var w = Math.round(Math.abs(v) * 100), col = v > 0.12 ? '#4ADE80' : v < -0.12 ? '#FB7185' : '#FBBF24';
    return '<div class="vt"><span>' + name + '</span><i><b style="width:' + w + '%;background:' + col + '"></b></i><em style="color:' + col + '">' + (v > 0 ? '▲' : v < 0 ? '▼' : '◆') + '</em></div>';
  }
  function render(ev, bt, ms, sym, tf, bal, rk) {
    var out = $('mOut'); if (!ev) { out.innerHTML = '<div class="c"><div class="warn-box">' + TRf('کندل کافی نیست (حداقل ۱۲۰).', 'Not enough candles (min 120).') + '</div></div>'; return; }
    var go = ev.dir && ev.grade !== 'WAIT', col = !go ? '#FBBF24' : ev.dir > 0 ? '#4ADE80' : '#FB7185';
    var title = go ? (ev.dir > 0 ? TRf('خرید (لانگ)', 'BUY (Long)') : TRf('فروش (شورت)', 'SELL (Short)')) : TRf('صبر / بدون معامله', 'WAIT / No trade');
    var h = '<div class="c verdict" style="--vc:' + col + '"><div class="vrow">' + ring(ev.conf, col) + '<div class="vtxt"><div class="mu">' + sym + ' · ' + tf + ' · ' + fp(ev.price) + '</div><div class="vbig" style="color:' + col + '">' + title + '</div>' +
      '<div class="chips" style="margin:6px 0 0"><span class="badge ' + (ev.grade === 'WAIT' ? 'flat' : 'up') + '">' + TRf('درجه ', 'Grade ') + ev.grade + '</span><span class="badge flat">' + TRf('اطمینان ', 'Confidence ') + ev.conf + '%</span><span class="badge flat">⚡ ' + ms + 'ms</span></div></div></div>' +
      '<div class="prob"><div class="pl"><span class="R">' + TRf('نزول ', 'Down ') + (100 - ev.up) + '%</span><span class="G">' + TRf('صعود ', 'Up ') + ev.up + '%</span></div><div class="pb"><i style="width:' + ev.up + '%"></i></div></div>' +
      '<div class="vts">' + voter(TRf('ساختار بازار', 'Structure'), ev.voters.A) + voter(TRf('تکنیکال کلاسیک', 'Classic technicals'), ev.voters.B) + voter(TRf('مشتقات/احساسات', 'Derivatives/sentiment'), ev.voters.C) + '</div>' +
      (go ? '<div class="mu" style="margin-top:8px">' + TRf('هم‌نظری تحلیل‌ها: ', 'Agreement: ') + ev.agree + '/' + ev.need + '</div>' : '') + '</div>';
    h += '<div class="c"><h2>' + ICON('check') + ' ' + TRf('چک‌لیست تریدر حرفه‌ای', 'Pro trader checklist') + '</h2>' + ev.checks.map(function (x) {
      var s = x[1] > 0 ? ['ok', 'check'] : x[1] < 0 ? ['no', 'x'] : ['na', 'dash'];
      return '<div class="chk ' + s[0] + '">' + ICON(s[1]) + '<span>' + x[0] + '</span><b dir="ltr">' + x[2] + '</b></div>';
    }).join('') + ev.flags.map(function (f) { return '<div class="warn-box">' + f + '</div>'; }).join('') + '</div>';
    if (ev.ctxWhy.length) h += '<div class="c lite"><h2>' + ICON('bolt') + ' ' + TRf('دلایل مشتقات و احساسات', 'Derivatives & sentiment drivers') + '</h2>' + ev.ctxWhy.map(function (r) { return '<div class="sg"><span>' + r[0] + '</span><b class="' + (r[1] > 0 ? 'G' : 'R') + '" dir="ltr">' + (r[1] > 0 ? '+' : '') + r[1].toFixed(1) + '</b></div>'; }).join('') + '</div>';
    if (ev.plan) {
      var p = ev.plan, riskAmt = bal * rk / 100 * p.size, qty = riskAmt / (p.dist + 0.0012 * p.entry);
      h += '<div class="c"><h2>' + ICON('target') + ' ' + TRf('پلان معامله', 'Trade plan') + '</h2><table>' +
        '<tr><td>' + (p.pullback ? TRf('ورود (حد پولبک EMA20)', 'Entry (EMA20 pullback limit)') : TRf('ورود (بازار)', 'Entry (market)')) + '</td><td dir="ltr">' + fp(p.entry) + '</td></tr>' +
        '<tr><td>SL</td><td class="R" dir="ltr">' + fp(p.sl) + ' (' + (Math.abs(p.sl - p.entry) / p.entry * 100).toFixed(2) + '%)</td></tr>' +
        '<tr><td>TP1 · 1.5R</td><td class="G" dir="ltr">' + fp(p.t1) + '</td></tr><tr><td>TP2 · 2.5R</td><td class="G" dir="ltr">' + fp(p.t2) + '</td></tr><tr><td>TP3 · 4R</td><td class="G" dir="ltr">' + fp(p.t3) + '</td></tr>' +
        '<tr><td>' + TRf('ریسک این معامله', 'Risk of this trade') + '</td><td dir="ltr">' + riskAmt.toFixed(2) + ' U (' + p.size.toFixed(2) + '×)</td></tr>' +
        '<tr><td>' + TRf('حجم (واحد)', 'Quantity') + '</td><td dir="ltr">' + qty.toPrecision(4) + '</td></tr></table>' +
        '<div class="mu" style="margin-top:8px">' + TRf('مدیریت: ۵۰٪ در TP1 ببندید و SL را به ورود بیاورید، ۳۰٪ در TP2، بقیه با تریل.', 'Management: close 50% at TP1 and move SL to entry, 30% at TP2, trail the rest.') + '</div>' +
        '<div class="g2"><button type="button" class="g" onclick="paperFor(\'' + sym + '\',\'' + tf + '\')">' + ICON('flask') + TRf('معامله آزمایشی', 'Paper trade') + '</button><button type="button" class="s" onclick="__goTab(\'tools\')">' + ICON('calc') + TRf('ماشین‌حساب حجم', 'Size calculator') + '</button></div></div>';
    }
    
    if (ev && ev.schools) {
      var sc = ev.schools;
      var dCls = sc.dir > 0 ? 'G' : sc.dir < 0 ? 'R' : 'Y';
      var dTxt = sc.dir > 0 ? TRf('اجماع صعودی', 'Bullish consensus') : sc.dir < 0 ? TRf('اجماع نزولی', 'Bearish consensus') : TRf('بدون اجماع — صبر', 'No consensus — wait');
      h += '<div class="c ai-card" style="margin-top:12px"><h2>' + ICON('master') + ' ' + TRf('شورای مکاتب تریدرهای بزرگ', 'Legendary Traders Council') + '</h2>';
      h += '<div class="big ' + dCls + '">' + dTxt + '</div>';
      h += '<div class="statrow"><div class="stat"><span>' + TRf('توافق', 'Agreement') + '</span><b>' + sc.agree + '/' + sc.total + '</b></div>';
      h += '<div class="stat"><span>' + TRf('اطمینان اجماع', 'Consensus conf') + '</span><b class="' + dCls + '">' + sc.conf + '%</b></div>';
      h += '<div class="stat"><span>' + TRf('مکاتب', 'Schools') + '</span><b>8</b></div></div>';
      h += '<div class="mu" style="margin:8px 0 4px">' + TRf('رأی هر مکتب روی بازار فعلی (نمایندهٔ ده‌ها تریدر شناخته‌شده):', 'Each school vote on current market (proxy for dozens of known traders):') + '</div>';
      h += '<table style="font-size:.78rem">';
      sc.schools.forEach(function (s) {
        var arrow = s.dir > 0 ? '<span class="G">▲</span>' : s.dir < 0 ? '<span class="R">▼</span>' : '<span class="Y">◆</span>';
        h += '<tr><td style="width:42%">' + s.name + '</td><td style="text-align:center">' + arrow + '</td><td style="text-align:center;font-weight:800">' + s.conf + '%</td><td class="mu" style="font-size:.7rem">' + s.why + '</td></tr>';
      });
      h += '</table>';
      h += '<div class="mu" style="margin-top:8px">' + TRf('نتیجهٔ بهینه: فقط وقتی ≥۵ مکتب هم‌جهت و اطمینان اجماع ≥۶۰٪ پیشنهاد ورود فعال است. در غیر این صورت صبر حرفه‌ای.', 'Optimal rule: only act when ≥5 schools align and consensus conf ≥60%. Otherwise professional patience.') + '</div></div>';
      // Override / reinforce direction if strong school consensus
      if (sc.agree >= 5 && sc.conf >= 60 && sc.dir) {
        ev.dir = sc.dir;
        ev.conf = Math.max(ev.conf || 0, sc.conf);
        ev.grade = sc.conf >= 75 ? 'A' : 'B';
      }
    }
    
    if (ev && ev.qc && window.TXQuality) h += TXQuality.renderQualityCard(ev.qc);
    if (bt && window.TXQuality && TXQuality.renderBacktestCard) h += TXQuality.renderBacktestCard(bt);
    else if (bt) h += '<div class="c lite"><h2>' + ICON('history') + ' ' + TRf('بررسی تاریخی همین نماد', 'Historical check on this symbol') + '</h2>' +
      (bt.n ? '<div class="statrow"><div class="stat"><span>' + TRf('معاملات', 'Trades') + '</span><b>' + bt.n + '</b></div><div class="stat"><span>' + TRf('نرخ برد', 'Win rate') + '</span><b>' + bt.wr.toFixed(0) + '%</b></div><div class="stat"><span>' + TRf('میانگین R', 'Avg R') + '</span><b class="' + (bt.avg >= 0 ? 'G' : 'R') + '">' + (bt.avg >= 0 ? '+' : '') + bt.avg.toFixed(2) + '</b></div></div>' : '<div class="mu">' + TRf('در این بازهٔ تاریخی سیگنال درجه A/B نبود.', 'No A/B grade signals in this window.') + '</div>') +
      '<div class="mu" style="margin-top:8px">' + TRf('فقط تحلیل ساختاری و کلاسیک (بدون مشتقات)، بدون کارمزد؛ نمونهٔ کوچک است و ضمانت آینده نیست.', 'Structure + classic voters only (no derivatives), no fees; small sample, no guarantee of future results.') + (bt.n && bt.n < 10 ? ' ' + TRf('تعداد معاملات کم است، به عدد تکیه نکنید.', 'Few trades — do not rely on the number.') : '') + '</div></div>';
    out.innerHTML = h;
  }
  function rows(k) { return k && k[1] && k[1].length ? k[1] : (Array.isArray(k) && k.length > 5 && Array.isArray(k[0]) ? k : null); }
  function run() {
    var sym = ($('mSym').value || 'BTCUSDT').trim().toUpperCase(), tf = $('mTf').value, msg = $('mMsg'), id = ++runId;
    var bal = parseFloat($('mBal').value) || 1000, rk = parseFloat($('mRisk').value) || 1;
    LAST = { sym: sym, tf: tf, bal: bal, risk: rk }; try { localStorage.setItem('tx_master_v1', JSON.stringify(LAST)); } catch (e) {}
    if (!window.TX || !TX.getK) { msg.textContent = TRf('موتور داده آماده نیست.', 'Data engine not ready.'); return; }
    msg.innerHTML = '<span class="spin"></span> ' + TRf('دریافت داده از چند منبع و تحلیل…', 'Fetching multi-source data & analyzing…');
    var hf = HTF_OF[tf], nul = function () { return null; };
    Promise.all([
      TX.getK(sym, tf),
      hf ? TX.getK(sym, hf).catch(nul) : Promise.resolve(null),
      TX.getX ? TX.getX(sym, tf).catch(nul) : Promise.resolve(null),
      TX.btc ? TX.btc(tf).catch(nul) : Promise.resolve(null),
      TX.fg ? TX.fg().catch(nul) : Promise.resolve(null),
      window.loadCalendar ? Promise.resolve(window.loadCalendar(false)).catch(nul) : Promise.resolve(null),
      TX.getDepth ? TX.getDepth(sym).catch(nul) : Promise.resolve(null)
    ]).then(function (a) {
      if (id !== runId) return;
      var R = rows(a[0]); if (!R || R.length < 60) { msg.textContent = TRf('❌ داده دریافت نشد (VPN/نماد را بررسی کنید)', '❌ No data (check VPN/symbol)'); return; }
      var t0 = Date.now(), htfRows = rows(a[1]), htf = null;
      if (htfRows && htfRows.length > 40 && TX.bars) { try { htf = TX.bars(htfRows, {}).bias; } catch (e) {} }
      var x = a[2] || {}; x.btc = a[3] ? a[3].bias : 0; x.fg = a[4] ? a[4].value : null;
      var depthBias = 0, depthRes = null;
      try {
        if (a[6] && window.TXOrderBook) {
          depthRes = TXOrderBook.analyze(a[6]);
          if (depthRes && depthRes.ok) depthBias = depthRes.bias || 0;
        }
      } catch (e) {}
      var cal = TX.cal ? TX.cal() : null, calRisk = cal && cal.risk ? cal.risk : null;
      var ev = ensemble(R, { x: x, htf: htf, calRisk: calRisk, sym: sym }), bt = null, schools = null, qc = null;
      try { schools = schoolVotes(R, { x: x, htf: htf, calRisk: calRisk, sym: sym }); } catch (e) {}
      if (ev && schools) { ev.schools = schools; }
      if (ev && depthBias) ev.depthBias = depthBias;
      try {
        if (window.TXQuality && TXQuality.advancedBacktest) bt = TXQuality.advancedBacktest(R, { costR: 0.08 });
        else bt = ev ? backtest(R) : null;
      } catch (e) { try { bt = ev ? backtest(R) : null; } catch (e2) {} }
      try {
        if (window.TXQuality && TXQuality.evaluateSignal) qc = TXQuality.evaluateSignal(R, (a[0] && a[0][0]) || '', ev, schools);
      } catch (e) {}
      if (ev && qc) ev.qc = qc;
      // Quality gate: suppress weak signals
      if (ev && qc && qc.quality && !qc.quality.gate) {
        ev.flags = (ev.flags || []).concat([TRf('دروازه کیفیت عبور نکرد — پیشنهاد ورود غیرفعال', 'Quality gate failed — entry suggestion disabled')]);
        if (ev.grade === 'A' || ev.grade === 'B') ev.grade = 'C';
      }
      render(ev, bt, Date.now() - t0, sym, tf, bal, rk); msg.textContent = '';
      /* تأیید چندتایم‌فریمی: فقط با اجرای دستی (نه رفرش خودکار ۴۵ثانیه‌ای) و برای همان نماد */
      if (manualRun && window.TXProDecision && TXProDecision.runFor) { manualRun = false; try { TXProDecision.runFor(sym, bal, rk); } catch (e) {} }
      try {
        if (ev && qc && qc.quality && qc.quality.gate && ev.grade === 'A' && window.TXQuality) {
          var alA = document.getElementById('alGradeA'), alQ = document.getElementById('alQuality');
          if ((!alA || alA.checked) && (!alQ || alQ.checked))
            TXQuality.maybeNotify(sym + ' Grade A', (ev.dir > 0 ? 'LONG' : 'SHORT') + ' · conf ' + ev.conf + '%');
        }
      } catch (e) {}
      /* آنچین/مشتقات: فقط دادهٔ واقعی؛ بقیه Data Unavailable */
      if (window.TXOnchain && TXOnchain.snapshot && id === runId) {
        TXOnchain.snapshot(sym, tf).then(function (snap) {
          if (id !== runId) return;
          var outEl = $('mOut');
          if (outEl && TXOnchain.renderCard) outEl.innerHTML += TXOnchain.renderCard(snap);
        }).catch(function () {});
      }
      /* عمق بازار — همان پاسخ موازی (بدون درخواست تکراری) */
      if (window.TXOrderBook && TXOrderBook.renderCard && id === runId) {
        var outEl = $('mOut');
        if (outEl) {
          var res = depthRes || { ok: false, status: 'unavailable', reason: a[6] ? 'analyze_failed' : 'fetch_failed' };
          if (res.ok && a[6] && a[6].source) res.source = a[6].source;
          outEl.innerHTML += TXOrderBook.renderCard(res, sym);
        }
      }
    }).catch(function () { if (id === runId) msg.textContent = TRf('❌ خطای شبکه', '❌ Network error'); });
  }
  function auto() { clearInterval(timer); timer = null; var el = $('mAuto'); if (el && el.checked) timer = setInterval(function () { var p = $('panel-master'); if (p && p.classList.contains('on')) run(); }, 45000); }
  function build() {
    var root = $('masterRoot'); if (!root) return; var s = {}; try { s = JSON.parse(localStorage.getItem('tx_master_v1') || '{}'); } catch (e) {}
    var chips = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XRPUSDT', 'XAUUSDT', 'BNBUSDT'].map(function (x) { return '<button type="button" class="chip" data-s="' + x + '">' + x.replace('USDT', '') + '</button>'; }).join('');
    function L(fa, en) { return '<span data-fa="' + fa + '" data-en="' + en + '">' + TRf(fa, en) + '</span>'; }
    root.innerHTML = '<div class="c"><h2>' + ICON('master') + ' ' + L('تریدر ارشد', 'Master Trader') + '</h2>' +
      '<div class="mu">' + L('سه تحلیل مستقل (ساختار بازار، تکنیکال کلاسیک، مشتقات و احساسات) با هم رأی می‌دهند؛ اگر هم‌نظر نباشند، پیشنهاد «صبر» است.', 'Three independent analyses (structure, classic technicals, derivatives & sentiment) vote together; if they disagree, the call is to wait.') + '</div>' +
      '<div class="chips" id="mChips">' + chips + '</div>' +
      '<div class="g2"><div><label>' + L('نماد', 'Symbol') + '</label><input id="mSym" dir="ltr" autocapitalize="characters" value="' + (s.sym || 'BTCUSDT') + '"></div>' +
      '<div><label>' + L('تایم‌فریم', 'Timeframe') + '</label><select id="mTf"><option value="5m">5m</option><option value="15m">15m</option><option value="1h">1h</option><option value="4h">4h</option><option value="1d">1d</option></select></div>' +
      '<div><label>' + L('موجودی (USDT)', 'Balance (USDT)') + '</label><input id="mBal" type="number" step="any" dir="ltr" value="' + (s.bal || 1000) + '"></div>' +
      '<div><label>' + L('ریسک ٪', 'Risk %') + '</label><input id="mRisk" type="number" step="any" dir="ltr" value="' + (s.risk || 1) + '"></div></div>' +
      '<div class="chk-row"><input type="checkbox" id="mAuto"><label for="mAuto" style="margin:0">' + L('به‌روزرسانی خودکار هر ۴۵ ثانیه', 'Auto-refresh every 45s') + '</label></div>' +
      '<button type="button" class="g" id="mGo">' + ICON('bolt') + L('تحلیل تریدر ارشد', 'Run Master analysis') + '</button><div id="mMsg"></div></div>' +
      '<div id="mOut"></div><div class="mu" style="text-align:center;padding:0 10px 10px">' + L('ابزار کمکی تصمیم است و پیش‌بینی قطعی یا توصیهٔ مالی نیست.', 'A decision aid — not a certain prediction or financial advice.') + '</div>';
    $('mTf').value = s.tf || '1h'; $('mGo').onclick = function () { manualRun = true; run(); }; $('mAuto').onchange = auto;
    [].forEach.call(document.querySelectorAll('#mChips .chip'), function (b) { b.onclick = function () { $('mSym').value = b.getAttribute('data-s'); run(); }; });
  }
  document.addEventListener('DOMContentLoaded', build);
  window.addEventListener('txlang', function () { [].forEach.call(document.querySelectorAll('#masterRoot [data-fa]'), function (e) { e.textContent = TRf(e.getAttribute('data-fa'), e.getAttribute('data-en')); }); if ($('mOut') && $('mOut').innerHTML) run(); });
  window.TXMaster = { ensemble: ensemble, schoolVotes: schoolVotes, backtest: backtest, run: run, onShow: function () { if (!$('mOut').innerHTML) run(); } };
})();
