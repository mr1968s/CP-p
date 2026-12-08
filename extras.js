/* extras.js — اندیکاتورهای تکمیلی، ماشین‌حساب ریسک، فیبوناچی/پیووت، محافظ ریسک (FA/EN) */
(function () {
  'use strict';
  var TRf = function (a, b) { return window.TR ? window.TR(a, b) : a; };
  var $ = function (i) { return document.getElementById(i); };
  var num = function (id) { var e = $(id); var v = e ? parseFloat(e.value) : NaN; return isNaN(v) ? NaN : v; };
  var f2 = function (x) { return (isFinite(x) ? x : 0).toFixed(2); };
  function fp(x) {
    if (window.TX && TX.fp) return TX.fp(x);
    var a = Math.abs(x); return a >= 100 ? x.toFixed(2) : a >= 1 ? x.toFixed(3) : x.toPrecision(4);
  }
  function L(fa, en) { return '<span data-fa="' + fa + '" data-en="' + en + '">' + TRf(fa, en) + '</span>'; }

  /* ---------- اندیکاتورها ---------- */
  function ema(a, n) { var k = 2 / (n + 1), o = [], p = a[0], i; for (i = 0; i < a.length; i++) { p = i ? a[i] * k + p * (1 - k) : a[0]; o.push(p); } return o; }
  function rsiArr(c, n) {
    n = n || 14; var o = [], g = 0, l = 0, i, d;
    for (i = 0; i < c.length; i++) {
      if (i === 0) { o.push(50); continue; }
      d = c[i] - c[i - 1];
      if (i <= n) { g += Math.max(d, 0) / n; l += Math.max(-d, 0) / n; }
      else { g = (g * (n - 1) + Math.max(d, 0)) / n; l = (l * (n - 1) + Math.max(-d, 0)) / n; }
      o.push(l === 0 ? 100 : 100 - 100 / (1 + g / l));
    }
    return o;
  }
  function atrArr(R, n) {
    var o = [], p = 0, i, tr;
    for (i = 0; i < R.length; i++) {
      tr = i ? Math.max(R[i][1] - R[i][2], Math.abs(R[i][1] - R[i - 1][3]), Math.abs(R[i][2] - R[i - 1][3])) : R[i][1] - R[i][2];
      p = i < n ? (p * i + tr) / (i + 1) : (p * (n - 1) + tr) / n; o.push(p);
    }
    return o;
  }
  function supertrend(R, p, m) {
    p = p || 10; m = m || 3;
    var A = atrArr(R, p), dir = [], line = [], fu = 0, fl = 0, d = 1, i, mid, bu, bl;
    for (i = 0; i < R.length; i++) {
      if (i < p) { dir.push(0); line.push(NaN); continue; }
      mid = (R[i][1] + R[i][2]) / 2; bu = mid + m * A[i]; bl = mid - m * A[i];
      if (i === p) { fu = bu; fl = bl; }
      else { fu = (bu < fu || R[i - 1][3] > fu) ? bu : fu; fl = (bl > fl || R[i - 1][3] < fl) ? bl : fl; }
      if (d === 1 && R[i][3] < fl) d = -1; else if (d === -1 && R[i][3] > fu) d = 1;
      dir.push(d); line.push(d === 1 ? fl : fu);
    }
    return { dir: dir, line: line };
  }
  function swing(R, k) {
    var s = R.slice(-(k || 100)), hi = -Infinity, lo = Infinity, ih = 0, il = 0, i;
    for (i = 0; i < s.length; i++) { if (s[i][1] > hi) { hi = s[i][1]; ih = i; } if (s[i][2] < lo) { lo = s[i][2]; il = i; } }
    return { hi: hi, lo: lo, up: il < ih };
  }

  /* سیگنال‌های اضافه برای موتور تحلیل: [[متن, امتیاز], ...] */
  function signals(R) {
    var out = [], n = R.length; if (n < 40) return out;
    var c = R.map(function (x) { return x[3]; }), P = c[n - 1], a = R[n - 1], b = R[n - 2], i;
    var ST = supertrend(R), d = ST.dir[n - 1], flip = ST.dir[n - 2] !== d || ST.dir[n - 3] !== d;
    if (d) out.push([d > 0 ? TRf('Supertrend صعودی', 'Supertrend bullish') : TRf('Supertrend نزولی', 'Supertrend bearish'), (flip ? 1 : 0.6) * d]);
    if (R.reduce(function (s, x) { return s + x[4]; }, 0) > 0) {
      var o = 0, ob = [0]; for (i = 1; i < n; i++) { o += R[i][3] > R[i - 1][3] ? R[i][4] : R[i][3] < R[i - 1][3] ? -R[i][4] : 0; ob.push(o); }
      var od = ob[n - 1] - ob[Math.max(0, n - 21)];
      out.push([od > 0 ? TRf('OBV صعودی (ورود پول)', 'OBV rising (inflow)') : TRf('OBV نزولی (خروج پول)', 'OBV falling (outflow)'), od > 0 ? 0.5 : -0.5]);
    }
    var e20 = ema(c, 20)[n - 1], body = Math.abs(a[3] - a[0]), up = a[1] - Math.max(a[3], a[0]), lw = Math.min(a[3], a[0]) - a[2];
    if (b[3] < b[0] && a[3] > a[0] && a[3] >= b[0] && a[0] <= b[3]) out.push([TRf('الگوی انگلفینگ صعودی', 'Bullish engulfing'), 1]);
    else if (b[3] > b[0] && a[3] < a[0] && a[3] <= b[0] && a[0] >= b[3]) out.push([TRf('الگوی انگلفینگ نزولی', 'Bearish engulfing'), -1]);
    else if (body > 0 && lw >= 2 * body && up <= body && a[3] < e20) out.push([TRf('پین‌بار صعودی (چکش)', 'Bullish pin bar (hammer)'), 0.5]);
    else if (body > 0 && up >= 2 * body && lw <= body && a[3] > e20) out.push([TRf('پین‌بار نزولی (ستاره دنباله‌دار)', 'Bearish pin bar (shooting star)'), -0.5]);
    var rs = rsiArr(c), pl = [], ph = [], lo, hi, j;
    for (i = Math.max(20, n - 60); i < n - 3; i++) {
      lo = Infinity; hi = -Infinity; for (j = i - 3; j <= i + 3; j++) { lo = Math.min(lo, R[j][2]); hi = Math.max(hi, R[j][1]); }
      if (R[i][2] === lo) pl.push(i); if (R[i][1] === hi) ph.push(i);
    }
    if (pl.length >= 2) { var p1 = pl[pl.length - 2], q1 = pl[pl.length - 1]; if (R[q1][2] < R[p1][2] && rs[q1] > rs[p1] + 2) out.push([TRf('واگرایی صعودی RSI', 'Bullish RSI divergence'), 1]); }
    if (ph.length >= 2) { var p2 = ph[ph.length - 2], q2 = ph[ph.length - 1]; if (R[q2][1] > R[p2][1] && rs[q2] < rs[p2] - 2) out.push([TRf('واگرایی نزولی RSI', 'Bearish RSI divergence'), -1]); }
    var S = swing(R, 100), rng = S.hi - S.lo;
    if (rng > 0) {
      var rt = S.up ? (S.hi - P) / rng : (P - S.lo) / rng;
      if (rt >= 0.5 && rt <= 0.66) out.push([S.up ? TRf('ناحیه طلایی فیبو (خرید در اصلاح)', 'Fib golden zone (buy the dip)') : TRf('ناحیه طلایی فیبو (فروش در پولبک)', 'Fib golden zone (sell the bounce)'), S.up ? 0.6 : -0.6]);
    }
    return out;
  }

  /* ---------- ماشین‌حساب ریسک ---------- */
  function calc() {
    var box = $('rcOut'); if (!box) return;
    var fut = $('rcMode').value === 'fut', long = $('rcDir').value === '1', bal = num('rcBal'), rk = num('rcRisk'), E = num('rcE'), SL = num('rcSL'), TP = num('rcTP'),
      lev = fut ? Math.max(1, num('rcLev') || 1) : 1, fee = (num('rcFee') || 0) / 100, wr = (num('rcWr') || 50) / 100, msg = [];
    if (!(bal > 0 && rk > 0 && E > 0 && SL > 0)) { box.innerHTML = '<div class="mu">' + TRf('موجودی، ریسک٪، ورود و SL را وارد کنید.', 'Enter balance, risk %, entry and SL.') + '</div>'; return; }
    var d = long ? 1 : -1, dist = Math.abs(E - SL);
    if ((E - SL) * d <= 0) { box.innerHTML = '<div class="warn-box">' + TRf('SL باید پایین‌تر از ورود (لانگ) یا بالاتر از ورود (شورت) باشد.', 'SL must be below entry for long, above entry for short.') + '</div>'; return; }
    var risk = bal * rk / 100, qty = risk / (dist + fee * (E + SL)), notional = qty * E, margin = notional / lev;
    if (margin > bal) { qty = bal * lev / E; notional = qty * E; margin = bal; msg.push(TRf('مارجین کافی نیست؛ حجم به سقف موجودی محدود شد و ریسک واقعی کمتر از هدف است.', 'Insufficient margin; size capped at balance so real risk is below target.')); }
    var lossSL = qty * dist + fee * qty * (E + SL), mm = 0.005, liq = fut ? (long ? E * (1 - 1 / lev + mm) : E * (1 + 1 / lev - mm)) : null;
    if (fut && ((long && liq >= SL) || (!long && liq <= SL))) msg.push(TRf('⛔ قیمت لیکویید قبل از SL است؛ اهرم را کم کنید.', '⛔ Liquidation comes before SL; reduce leverage.'));
    var h = '<table><tr><td>' + TRf('حجم (واحد)', 'Quantity') + '</td><td dir="ltr">' + qty.toPrecision(5) + '</td></tr>' +
      '<tr><td>' + TRf('ارزش پوزیشن', 'Position value') + '</td><td dir="ltr">' + f2(notional) + ' U</td></tr>' +
      '<tr><td>' + TRf('مارجین لازم', 'Margin required') + '</td><td dir="ltr">' + f2(margin) + ' U (' + f2(margin / bal * 100) + '%)</td></tr>' +
      '<tr><td>' + TRf('ضرر در SL (با کارمزد)', 'Loss at SL (incl. fees)') + '</td><td class="R" dir="ltr">-' + f2(lossSL) + ' U</td></tr>';
    if (fut) h += '<tr><td>' + TRf('لیکویید تقریبی', 'Approx. liquidation') + '</td><td dir="ltr">' + fp(liq) + '</td></tr>';
    if (TP > 0 && (TP - E) * d > 0) {
      var rr = Math.abs(TP - E) / dist, win = qty * Math.abs(TP - E) - fee * qty * (E + TP), be = 1 / (1 + rr), kel = wr - (1 - wr) / rr;
      h += '<tr><td>R:R</td><td dir="ltr">1 : ' + rr.toFixed(2) + '</td></tr>' +
        '<tr><td>' + TRf('سود خالص در TP', 'Net profit at TP') + '</td><td class="G" dir="ltr">+' + f2(win) + ' U</td></tr>' +
        '<tr><td>' + TRf('نرخ برد سربه‌سر', 'Break-even win rate') + '</td><td dir="ltr">' + (be * 100).toFixed(1) + '%</td></tr>' +
        '<tr><td>' + TRf('کلی (نصف) · ریسک٪ پیشنهادی', 'Half-Kelly · suggested risk %') + '</td><td dir="ltr">' + (kel > 0 ? (kel * 50).toFixed(1) + '%' : '0%') + '</td></tr>';
      if (kel <= 0) msg.push(TRf('با نرخ برد واردشده، امید ریاضی منفی است؛ ورود نکنید یا TP را دورتر بگذارید.', 'With this win rate the edge is negative; skip or set a farther TP.'));
      if (rr < 1.5) msg.push(TRf('R:R کمتر از 1.5 است؛ برای بیشتر استراتژی‌ها ضعیف است.', 'R:R is below 1.5, weak for most strategies.'));
    } else if (TP > 0) msg.push(TRf('TP در سمت اشتباه ورود است.', 'TP is on the wrong side of entry.'));
    if (rk > 2) msg.push(TRf('ریسک بالای ۲٪ در هر معامله خطر ورشکستگی را زیاد می‌کند.', 'Risking over 2% per trade raises ruin risk.'));
    h += '</table>' + msg.map(function (m) { return '<div class="warn-box" style="margin-top:8px">' + m + '</div>'; }).join('');
    box.innerHTML = h;
  }

  /* ---------- سطوح: فیبوناچی + پیووت ---------- */
  function levels() {
    var out = $('lvOut'), sym = ($('lvSym').value || 'BTCUSDT').trim().toUpperCase(), tf = $('lvTf').value;
    if (!window.TX || !TX.getK) { out.innerHTML = '<div class="warn-box">' + TRf('موتور داده آماده نیست.', 'Data engine not ready.') + '</div>'; return; }
    out.innerHTML = '<div class="mu">' + TRf('دریافت…', 'Fetching…') + '</div>';
    TX.getK(sym, tf).then(function (K) {
      var R = K && K[1] ? K[1] : K;
      if (!R || R.length < 40) { out.innerHTML = '<div class="warn-box">' + TRf('کندل کافی نیست', 'Not enough candles') + '</div>'; return; }
      var n = R.length, P = R[n - 1][3], S = swing(R, 100), rng = S.hi - S.lo, last = R[n - 2], H = last[1], Lw = last[2], C = last[3], pv = (H + Lw + C) / 3, i;
      var ks = [0.236, 0.382, 0.5, 0.618, 0.786], ext = [1.272, 1.618];
      var fr = ks.map(function (k) { return [k, S.up ? S.hi - rng * k : S.lo + rng * k]; });
      var fe = ext.map(function (k) { return [k, S.up ? S.lo + rng * k : S.hi - rng * k]; });
      var pivots = [['R3', H + 2 * (pv - Lw)], ['R2', pv + (H - Lw)], ['R1', 2 * pv - Lw], ['P', pv], ['S1', 2 * pv - H], ['S2', pv - (H - Lw)], ['S3', Lw - 2 * (H - pv)]];
      var A = atrArr(R, 14)[n - 1], ST = supertrend(R), row = function (a, b, c) { return '<tr><td>' + a + '</td><td dir="ltr">' + fp(b) + '</td><td class="mu" dir="ltr">' + (c >= 0 ? '+' : '') + c.toFixed(2) + '%</td></tr>'; };
      var h = '<div class="mu">' + sym + ' · ' + tf + ' · ' + TRf('قیمت', 'Price') + ' <b dir="ltr">' + fp(P) + '</b> · ATR <b dir="ltr">' + fp(A) + '</b> (' + (A / P * 100).toFixed(2) + '%) · Supertrend <b class="' + (ST.dir[n - 1] > 0 ? 'G' : 'R') + '">' + (ST.dir[n - 1] > 0 ? TRf('صعودی', 'Bullish') : TRf('نزولی', 'Bearish')) + '</b></div>';
      h += '<h3 style="margin:12px 0 4px">' + TRf('فیبوناچی (۱۰۰ کندل اخیر)', 'Fibonacci (last 100 candles)') + ' · ' + (S.up ? TRf('موج صعودی', 'up-swing') : TRf('موج نزولی', 'down-swing')) + '</h3><table>';
      fr.forEach(function (x) { h += row((x[0] * 100).toFixed(1) + '%', x[1], (x[1] / P - 1) * 100); });
      fe.forEach(function (x) { h += row(TRf('اکستنشن ', 'Ext ') + x[0], x[1], (x[1] / P - 1) * 100); });
      h += '</table><h3 style="margin:12px 0 4px">' + TRf('پیووت کلاسیک (کندل بسته قبلی)', 'Classic pivots (previous closed candle)') + '</h3><table>';
      pivots.forEach(function (x) { h += row(x[0], x[1], (x[1] / P - 1) * 100); });
      out.innerHTML = h + '</table><div class="mu" style="margin-top:8px">' + TRf('سطوح ابزار کمکی‌اند، نه سیگنال مستقل؛ با روند و تقویم ترکیب کنید.', 'Levels are aids, not standalone signals; combine with trend and calendar.') + '</div>';
    }).catch(function () { out.innerHTML = '<div class="warn-box">' + TRf('❌ خطای شبکه', '❌ Network error') + '</div>'; });
  }

  /* ---------- محافظ ریسک ---------- */
  var GK = 'tx_guard_v1';
  function gset() { try { return Object.assign({ dll: 3, cl: 3, mxo: 3 }, JSON.parse(localStorage.getItem(GK) || '{}')); } catch (e) { return { dll: 3, cl: 3, mxo: 3 }; } }
  function guardMsgs() {
    var s = gset(), P; try { P = JSON.parse(localStorage.getItem('tx_paper_v1')); } catch (e) {} if (!P || !P.hist) return [];
    var w = [], d0 = new Date(); d0.setHours(0, 0, 0, 0);
    var today = P.hist.filter(function (x) { return x.tc >= d0.getTime(); }).reduce(function (a, x) { return a + x.net; }, 0), lim = s.dll / 100 * P.start;
    if (s.dll && today <= -lim) w.push(TRf('⛔ سقف ضرر روزانه پر شد (' + lim.toFixed(1) + ' U)؛ امروز معامله جدید نکنید.', '⛔ Daily loss limit hit (' + lim.toFixed(1) + ' U); no new trades today.'));
    var rc = P.hist.slice(0, s.cl); if (s.cl && rc.length >= s.cl && rc.every(function (x) { return x.net < 0; }) && Date.now() - rc[0].tc < 864e5) w.push(TRf('⛔ ' + s.cl + ' ضرر پشت‌سرهم؛ استراحت کنید و استراتژی را مرور کنید.', '⛔ ' + s.cl + ' losses in a row; pause and review your strategy.'));
    if (s.mxo && P.pos && P.pos.length >= s.mxo) w.push(TRf('⚠️ ' + P.pos.length + ' پوزیشن باز دارید (سقف ' + s.mxo + '). ریسک‌ها معمولاً همبسته‌اند.', '⚠️ ' + P.pos.length + ' open positions (limit ' + s.mxo + '). Open risks are usually correlated.'));
    return w;
  }
  function renderGuard() {
    var m = guardMsgs(), html = m.map(function (x) { return '<div class="warn-box" style="margin-bottom:8px">' + x + '</div>'; }).join('');
    [].forEach.call(document.querySelectorAll('.txGuard'), function (el) { el.innerHTML = html; });
  }
  function saveGuard() { var s = { dll: num('gDll') || 0, cl: num('gCl') || 0, mxo: num('gMxo') || 0 }; try { localStorage.setItem(GK, JSON.stringify(s)); } catch (e) {} renderGuard(); }

  /* ---------- رابط ---------- */
  function build() {
    var root = $('toolsRoot'); if (!root) return; var g = gset();
    root.innerHTML =
      '<div class="txGuard"></div>' +
      '<div class="c"><h2>🧮 ' + L('ماشین‌حساب ریسک و حجم', 'Risk & size calculator') + '</h2>' +
      '<div class="g2"><div><label>' + L('بازار', 'Market') + '</label><select id="rcMode"><option value="spot">' + TRf('اسپات', 'Spot') + '</option><option value="fut">' + TRf('فیوچرز', 'Futures') + '</option></select></div>' +
      '<div><label>' + L('جهت', 'Direction') + '</label><select id="rcDir"><option value="1">' + TRf('لانگ', 'Long') + '</option><option value="-1">' + TRf('شورت', 'Short') + '</option></select></div>' +
      '<div><label>' + L('موجودی (USDT)', 'Balance (USDT)') + '</label><input id="rcBal" type="number" step="any" dir="ltr" value="1000"></div>' +
      '<div><label>' + L('ریسک ٪', 'Risk %') + '</label><input id="rcRisk" type="number" step="any" dir="ltr" value="1"></div>' +
      '<div><label>' + L('ورود', 'Entry') + '</label><input id="rcE" type="number" step="any" dir="ltr"></div>' +
      '<div><label>SL</label><input id="rcSL" type="number" step="any" dir="ltr"></div>' +
      '<div><label>TP</label><input id="rcTP" type="number" step="any" dir="ltr"></div>' +
      '<div><label>' + L('اهرم', 'Leverage') + '</label><input id="rcLev" type="number" step="any" dir="ltr" value="5"></div>' +
      '<div><label>' + L('کارمزد هر سمت ٪', 'Fee per side %') + '</label><input id="rcFee" type="number" step="any" dir="ltr" value="0.06"></div>' +
      '<div><label>' + L('نرخ برد تخمینی ٪', 'Est. win rate %') + '</label><input id="rcWr" type="number" step="any" dir="ltr" value="50"></div></div>' +
      '<button type="button" class="g" id="rcBtn" style="margin-top:10px">' + L('محاسبه', 'Calculate') + '</button><div id="rcOut" style="margin-top:10px"></div></div>' +
      '<div class="c"><h2>📐 ' + L('فیبوناچی و پیووت', 'Fibonacci & pivots') + '</h2>' +
      '<div class="g2"><div><label>' + L('نماد', 'Symbol') + '</label><input id="lvSym" dir="ltr" value="BTCUSDT" autocapitalize="characters"></div>' +
      '<div><label>' + L('تایم‌فریم', 'Timeframe') + '</label><select id="lvTf"><option value="15m">15m</option><option value="1h" selected>1h</option><option value="4h">4h</option><option value="1d">1d</option></select></div></div>' +
      '<button type="button" class="g" id="lvBtn" style="margin-top:10px">' + L('دریافت و محاسبه', 'Fetch & compute') + '</button><div id="lvOut" style="margin-top:10px"></div></div>' +
      '<div class="c"><h2>🛡️ ' + L('قوانین محافظ ریسک', 'Risk guard rules') + '</h2><div class="mu">' + L('روی معاملات حساب آزمایشی اعمال می‌شود و هشدار می‌دهد.', 'Applied to the paper account; shows warnings.') + '</div>' +
      '<div class="g2" style="margin-top:8px"><div><label>' + L('سقف ضرر روزانه ٪', 'Daily loss cap %') + '</label><input id="gDll" type="number" step="any" dir="ltr" value="' + g.dll + '"></div>' +
      '<div><label>' + L('ضرر پشت‌سرهم', 'Consecutive losses') + '</label><input id="gCl" type="number" dir="ltr" value="' + g.cl + '"></div>' +
      '<div><label>' + L('حداکثر پوزیشن باز', 'Max open positions') + '</label><input id="gMxo" type="number" dir="ltr" value="' + g.mxo + '"></div></div>' +
      '<button type="button" class="s" id="gBtn" style="margin-top:10px">' + L('ذخیره قوانین', 'Save rules') + '</button></div>';
    $('rcBtn').onclick = calc; $('lvBtn').onclick = levels; $('gBtn').onclick = saveGuard;
    ['rcMode', 'rcDir'].forEach(function (i) { $(i).onchange = calc; }); renderGuard();
  }
  function relang() {
    [].forEach.call(document.querySelectorAll('[data-fa]'), function (e) { e.textContent = TRf(e.getAttribute('data-fa'), e.getAttribute('data-en')); });
    var m = $('rcMode'), d = $('rcDir'); if (m) { m.options[0].text = TRf('اسپات', 'Spot'); m.options[1].text = TRf('فیوچرز', 'Futures'); }
    if (d) { d.options[0].text = TRf('لانگ', 'Long'); d.options[1].text = TRf('شورت', 'Short'); }
    if ($('rcOut') && $('rcOut').innerHTML) calc(); renderGuard();
  }
  window.addEventListener('txlang', relang);
  document.addEventListener('DOMContentLoaded', build);
  setInterval(renderGuard, 30000);
  window.TXExtra = { signals: signals, supertrend: supertrend, swing: swing, onTab: function (t) { if (t === 'tools' || t === 'paper') renderGuard(); } };
})();
