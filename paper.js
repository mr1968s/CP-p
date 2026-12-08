/* معامله آزمایشی (Paper Trading) — داده‌ها فقط روی دستگاه
   v20.3: trailing stop، انتقال SL به BE، محدودیت ضرر روزانه، سقف پوزیشن هم‌زمان، توقف خودکار */
(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); };
  var KEY = 'tx_paper_v1', P, pend = null, busy = 0, W = [0.5, 0.3, 0.2];

  function def() {
    return {
      v: 2,
      start: 1000,
      cash: 1000,
      risk: 1,
      maxl: 5,
      feeS: 0.1,
      feeF: 0.05,
      maxPos: 3,
      dailyLossPct: 3,
      trailAfterTp1: true,
      trailR: 0.8,
      pos: [],
      hist: [],
      eq: [1000],
      day: { key: '', realized: 0, halted: false }
    };
  }

  function migrate(j) {
    if (!j || typeof j !== 'object') return def();
    if (j.v === 2) return j;
    /* v1 → v2 */
    j.v = 2;
    j.maxPos = j.maxPos != null ? j.maxPos : 3;
    j.dailyLossPct = j.dailyLossPct != null ? j.dailyLossPct : 3;
    j.trailAfterTp1 = j.trailAfterTp1 !== false;
    j.trailR = j.trailR != null ? j.trailR : 0.8;
    j.day = j.day || { key: '', realized: 0, halted: false };
    return j;
  }

  function load() {
    try {
      var j = JSON.parse(localStorage.getItem(KEY));
      if (j) return migrate(j);
    } catch (e) {}
    return def();
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) {}
  }
  P = load();

  var fp = function (x) { return (window.TX && TX.fp) ? TX.fp(x) : (+x).toFixed(4); };
  var f2 = function (x) { return (+x).toFixed(2); };
  var sg = function (x) { return (x > 0 ? '+' : '') + f2(x); };
  var cl = function (x) { return x > 0 ? 'G' : x < 0 ? 'R' : 'mu'; };
  function msg(t) { var el = $('pMsg'); if (el) el.textContent = t || ''; }

  function dayKey() {
    var d = new Date();
    return d.getUTCFullYear() + '-' + (d.getUTCMonth() + 1) + '-' + d.getUTCDate();
  }
  function ensureDay() {
    var k = dayKey();
    if (!P.day || P.day.key !== k) {
      P.day = { key: k, realized: 0, halted: false };
    }
  }
  function dailyLimitCash() {
    return P.start * (Math.max(0.5, P.dailyLossPct || 3) / 100);
  }
  function isHalted() {
    ensureDay();
    return !!P.day.halted;
  }
  function checkDailyHalt() {
    ensureDay();
    if (P.day.realized <= -dailyLimitCash()) {
      P.day.halted = true;
      return true;
    }
    return false;
  }

  function equity() {
    var e = P.cash;
    P.pos.forEach(function (p) {
      var px = p.px || p.e;
      e += p.m * p.rem + (px - p.e) * p.d * p.q * p.rem;
    });
    return e;
  }

  function part(p, f, px, why) {
    f = Math.min(f, p.rem);
    if (f <= 0) return;
    var pnl = (px - p.e) * p.d * p.q * f;
    var fee = px * p.q * f * (p.fut ? P.feeF : P.feeS) / 100;
    P.cash += Math.max(0, p.m * f + pnl - fee);
    p.real += pnl - fee;
    p.rem -= f;
    p.xs = (p.xs || 0) + px * f;
    p.xf = (p.xf || 0) + f;
    p.cf = (p.cf || 0) + fee;
    if (p.rem < 1e-9) finish(p, why);
  }

  function finish(p, why) {
    p.dead = 1;
    P.pos = P.pos.filter(function (x) { return x.id !== p.id; });
    var net = p.real - p.of;
    var rec = {
      sym: p.sym, d: p.d, fut: p.fut, lev: p.lev,
      e: p.e, x: p.xf ? p.xs / p.xf : p.e, m: p.m,
      fees: p.of + (p.cf || 0), net: net,
      gross: net + p.of + (p.cf || 0),
      pct: p.m ? net / p.m * 100 : 0,
      r: p.risk ? net / p.risk : 0,
      why: why, to: p.ts * 1000, tc: Date.now()
    };
    P.hist.unshift(rec);
    P.news = (P.news || []).concat([rec]);
    P.hist = P.hist.slice(0, 200);
    ensureDay();
    P.day.realized += net;
    checkDailyHalt();
    P.eq.push(equity());
    P.eq = P.eq.slice(-200);
  }

  /** trailing: بعد از TP1، SL را با فاصله trailR * riskDist دنبال کن */
  function applyTrail(p, hi, lo) {
    if (!P.trailAfterTp1 || p.k < 1 || !p.riskDist) return;
    var trail = Math.max(p.riskDist * (P.trailR || 0.8), p.riskDist * 0.4);
    if (p.d === 1) {
      var newSl = hi - trail;
      if (newSl > p.sl && newSl < hi) p.sl = newSl;
    } else {
      var newSlS = lo + trail;
      if (newSlS < p.sl && newSlS > lo) p.sl = newSlS;
    }
  }

  function step(p, hi, lo) {
    if (window.TXPaperEngine && TXPaperEngine.stepBar) {
      TXPaperEngine.stepBar(P, p, hi, lo);
      return;
    }
    if (p.fut && p.liq && (p.d === 1 ? lo <= p.liq : hi >= p.liq)) {
      part(p, p.rem, p.liq, TR('لیکویید', 'Liquidation'));
      return;
    }
    applyTrail(p, hi, lo);
    if (p.d === 1 ? lo <= p.sl : hi >= p.sl) {
      part(p, p.rem, p.sl, p.k ? TR('SL / Trailing', 'SL / Trailing') : 'SL');
      return;
    }
    while (p.k < 3 && (p.d === 1 ? hi >= p.t[p.k] : lo <= p.t[p.k])) {
      var k = p.k;
      p.k++;
      if (k === 0) p.sl = p.e;
      part(p, W[k], p.t[k], 'TP' + (k + 1));
      if (p.dead) return;
    }
  }

  function evalPos(p, b, px) {
    for (var i = 0; i < b.length - 1 && !p.dead; i++) {
      if (b[i][5] <= p.lastT) continue;
      step(p, b[i][1], b[i][2]);
      p.lastT = b[i][5];
    }
    if (!p.dead) step(p, px, px);
  }

  function refresh() {
    if (busy) return;
    if (!P.pos.length) { render(); return; }
    busy = 1;
    var syms = {};
    P.pos.forEach(function (p) { syms[p.sym] = 1; });
    if (!window.TX || !TX.getK) { busy = 0; return; }
    Promise.all(Object.keys(syms).map(function (s) {
      return TX.getK(s, '15m').then(function (k) { return { s: s, k: k }; }).catch(function () { return { s: s, k: null }; });
    })).then(function (rs) {
      rs.forEach(function (r) {
        if (!r.k) return;
        var b = r.k[1], px = b[b.length - 1][3];
        P.pos.slice().forEach(function (p) {
          if (p.sym === r.s) { p.px = px; evalPos(p, b, px); }
        });
      });
      save();
    }).then(function () { busy = 0; render(); }, function () { busy = 0; });
  }

  /* ---- پیشنهاد ---- */
  window.getPaperPlan = function () {
    var sym = ($('pSym').value || '').toUpperCase().trim(), tf = $('pTf').value, btn = $('pBtn');
    if (!sym) return;
    if (isHalted()) {
      msg(TR('⛔ معاملات به‌خاطر عبور از حد ضرر روزانه متوقف است. فردا یا پس از ریست ادامه دهید.', '⛔ Trading halted: daily loss limit reached. Resume tomorrow or after reset.'));
      return;
    }
    btn.disabled = true;
    btn.innerHTML = TR('<span class="spin"></span><span>تحلیل…</span>', '<span class="spin"></span><span>Analyzing…</span>');
    msg(TR('دریافت داده و تحلیل کامل…', 'Fetching data & full analysis…'));
    TX.analyze(sym, tf).then(function (r) {
      if (!r) { msg(TR('❌ داده دریافت نشد', '❌ No data received')); return; }
      var an = r.an, bal = P.cash, rk = P.risk / 100, ml = P.maxl, plans = [];
      /* Spot: فقط LONG */
      if (an.s >= 2 && !(an.calBlock && an.s < 4.5)) {
        plans.push({ fut: 0, d: 1, p: TX.planFrom(an, 1, false, bal, rk, ml) });
      }
      if (an.bias) {
        plans.push({ fut: 1, d: an.bias, p: TX.planFrom(an, an.bias, true, bal, rk, ml) });
      }
      pend = { sym: sym, tf: tf, an: an, plans: plans, src: r.src };
      renderPlan();
      msg('✓ ' + r.src + ' · ' + new Date().toLocaleTimeString('fa-IR'));
    }).catch(function () {
      msg(TR('❌ خطای شبکه', '❌ Network error'));
    }).then(function () {
      btn.disabled = false;
      btn.innerHTML = TR('🎯 دریافت پیشنهاد برنامه', '🎯 Get plan suggestion');
    });
  };

  function renderPlan() {
    var o = $('pPlan');
    if (!o) return;
    if (!pend) { o.innerHTML = ''; return; }
    var an = pend.an;
    var h = TR('<div class="c"><h2>پیشنهاد برای ', '<div class="c"><h2>Suggestion for ') + pend.sym + ' · ' + pend.tf + '</h2><div class="big ' + (an.bias > 0 ? 'G' : an.bias < 0 ? 'R' : 'Y') + '">' +
      (an.bias > 0 ? 'LONG bias' : an.bias < 0 ? 'SHORT bias' : 'Neutral') + ' · s=' + (an.s != null ? an.s.toFixed(1) : '—') + '</div>';
    if (isHalted()) {
      h += '<div class="warn-box">' + TR('حساب آزمایشی امروز به‌خاطر حد ضرر روزانه قفل است.', 'Paper account locked today due to daily loss limit.') + '</div>';
    }
    pend.plans.forEach(function (x, i) {
      var p = x.p;
      if (!p) return;
      h += '<div class="c lite" style="margin-top:8px"><div class="sg"><b>' + (x.fut ? 'Futures' : 'Spot') + ' · ' + (x.d > 0 ? 'LONG' : 'SHORT') + '</b>' +
        '<button type="button" class="g" style="width:auto;padding:6px 12px;min-height:34px;font-size:12px;margin:0" onclick="__pp.open(' + i + ')">' +
        TR('باز کردن آزمایشی', 'Open paper') + '</button></div>' +
        '<div class="mu" dir="ltr">Entry≈' + fp(pend.an.P) + ' · SL ' + fp(p.sl) + ' · TP ' + (p.t || []).map(fp).join(' / ') + '</div>' +
        '<div class="mu">Notional ' + f2(p.nt || 0) + ' · Risk≈' + f2(p.loss || 0) + (x.fut ? ' · Lev ' + p.lev + 'x' : '') + '</div>';
      if (p.warn && p.warn.length) p.warn.forEach(function (w) { h += '<div class="warn-box">⚠️ ' + w + '</div>'; });
      h += '</div>';
    });
    if (!pend.plans.length) h += '<div class="warn-box">' + TR('پیشنهاد قابل اجرا نیست (امتیاز ضعیف یا مسدود خبری).', 'No actionable plan (weak score or news block).') + '</div>';
    o.innerHTML = h + '</div>';
  }

  function openPos(i) {
    ensureDay();
    var x = pend && pend.plans[i];
    if (!x || !x.p) return;
    var plan = x.p, e = pend.an.P;
    if (window.TXPaperEngine) {
      var res = TXPaperEngine.openPosition(P, {
        sym: pend.sym,
        side: x.d,
        fut: x.fut,
        entry: e,
        sl: plan.sl,
        tps: (plan.t || []).slice(),
        qty: plan.q,
        lev: x.fut ? plan.lev : 1,
        liq: x.fut ? plan.liq : null,
        riskCash: plan.loss
      });
      if (!res.ok) {
        var errMap = {
          DAILY_HALT: TR('⛔ حد ضرر روزانه پر شده؛ معامله جدید باز نمی‌شود.', '⛔ Daily loss limit hit; no new trades.'),
          SPOT_NO_SHORT: TR('❌ در اسپات سیگنال شورت استقراضی مجاز نیست.', '❌ Spot does not allow borrow-short.'),
          MAX_POSITIONS: TR('⚠️ سقف تعداد پوزیشن هم‌زمان پر است.', '⚠️ Max concurrent positions reached.'),
          DUPLICATE: TR('⚠️ همین معامله از قبل باز است.', '⚠️ This trade is already open.'),
          INSUFFICIENT_CASH: TR('❌ موجودی آزمایشی کافی نیست.', '❌ Insufficient paper balance.'),
          BAD_PARAMS: TR('❌ پارامتر پلان نامعتبر است.', '❌ Invalid plan parameters.')
        };
        msg(errMap[res.error] || res.error);
        return;
      }
      save();
      msg(TR('✓ معامله آزمایشی ثبت شد.', '✓ Paper trade recorded.'));
      render();
      return;
    }
    /* fallback بدون موتور خالص */
    if (isHalted()) {
      msg(TR('⛔ حد ضرر روزانه پر شده؛ معامله جدید باز نمی‌شود.', '⛔ Daily loss limit hit; no new trades.'));
      return;
    }
    if (!x.fut && x.d < 0) {
      msg(TR('❌ در اسپات سیگنال شورت استقراضی مجاز نیست.', '❌ Spot does not allow borrow-short.'));
      return;
    }
    if (P.pos.length >= (P.maxPos || 3)) {
      msg(TR('⚠️ سقف تعداد پوزیشن هم‌زمان پر است.', '⚠️ Max concurrent positions reached.'));
      return;
    }
    if (P.pos.some(function (p) { return p.sym === pend.sym && p.d === x.d && p.fut === x.fut; })) {
      msg(TR('⚠️ همین معامله از قبل باز است.', '⚠️ This trade is already open.'));
      return;
    }
    var nt = plan.q * e, m = x.fut ? nt / plan.lev : nt;
    var fee = nt * (x.fut ? P.feeF : P.feeS) / 100;
    if (!(plan.q > 0) || m + fee > P.cash) {
      msg(TR('❌ موجودی آزمایشی کافی نیست.', '❌ Insufficient paper balance.'));
      return;
    }
    var riskDist = Math.abs(e - plan.sl) || Math.abs(plan.loss / (plan.q || 1)) || e * 0.01;
    var ts = Math.floor(Date.now() / 1000);
    P.cash -= m + fee;
    P.pos.push({
      id: Date.now(), sym: pend.sym, d: x.d, fut: x.fut, e: e, sl: plan.sl,
      t: (plan.t || []).slice(), q: plan.q, lev: x.fut ? plan.lev : 1, m: m,
      liq: x.fut ? plan.liq : null, k: 0, rem: 1, real: 0, of: fee, risk: plan.loss,
      riskDist: riskDist, ts: ts, lastT: ts, px: e
    });
    save();
    msg(TR('✓ معامله آزمایشی ثبت شد.', '✓ Paper trade recorded.'));
    render();
  }

  window.__pp = {
    open: openPos,
    close: function (id) {
      var p = P.pos.filter(function (x) { return x.id === id; })[0];
      if (!p) return;
      part(p, p.rem, p.px || p.e, TR('بستن دستی', 'Close manually'));
      save();
      render();
    },
    reset: function () {
      if (!confirm(TR('همه معاملات و موجودی آزمایشی ریست شود؟', 'Reset all paper trades and balance?'))) return;
      var s = +($('pStart') && $('pStart').value) || 1000;
      var o = def();
      o.start = o.cash = s;
      o.eq = [s];
      o.risk = P.risk;
      o.maxl = P.maxl;
      o.feeS = P.feeS;
      o.feeF = P.feeF;
      o.maxPos = P.maxPos;
      o.dailyLossPct = P.dailyLossPct;
      o.trailAfterTp1 = P.trailAfterTp1;
      o.trailR = P.trailR;
      P = o;
      pend = null;
      save();
      if ($('pPlan')) $('pPlan').innerHTML = '';
      render();
    },
    resumeDay: function () {
      ensureDay();
      P.day.halted = false;
      save();
      msg(TR('قفل روزانه برداشته شد (دستی).', 'Daily halt cleared (manual).'));
      render();
    },
    ack: function () {
      P.news = [];
      save();
      var m = $('pModal');
      if (m) m.remove();
    },
    set: function () {
      if ($('pRisk')) P.risk = Math.max(0.1, +$('pRisk').value || 1);
      if ($('pMaxl')) P.maxl = Math.max(1, +$('pMaxl').value || 5);
      if ($('pFeeS')) P.feeS = Math.max(0, +$('pFeeS').value);
      if ($('pFeeF')) P.feeF = Math.max(0, +$('pFeeF').value);
      if ($('pMaxPos')) P.maxPos = Math.max(1, Math.min(10, +$('pMaxPos').value || 3));
      if ($('pDailyLoss')) P.dailyLossPct = Math.max(0.5, Math.min(20, +$('pDailyLoss').value || 3));
      if ($('pTrailR')) P.trailR = Math.max(0.3, Math.min(2, +$('pTrailR').value || 0.8));
      if ($('pTrailOn')) P.trailAfterTp1 = !!$('pTrailOn').checked;
      save();
      render();
    }
  };

  function render() {
    ensureDay();
    var eq = equity(), tot = eq - P.start, h = P.hist;
    var w = h.filter(function (x) { return x.net > 0; });
    var gp = w.reduce(function (a, x) { return a + x.net; }, 0);
    var gl = -h.filter(function (x) { return x.net < 0; }).reduce(function (a, x) { return a + x.net; }, 0);
    var avgR = h.length ? h.reduce(function (a, x) { return a + x.r; }, 0) / h.length : 0;
    var dayPnL = P.day.realized;
    var haltNote = isHalted()
      ? TR(' <span class="badge dn">متوقف روزانه</span>', ' <span class="badge dn">Daily halt</span>')
      : '';

    if ($('pStats')) {
      $('pStats').innerHTML =
        TR('<div class="statrow"><div class="stat"><span>ارزش حساب</span><b>', '<div class="statrow"><div class="stat"><span>Account value</span><b>') + f2(eq) +
        TR('</b></div><div class="stat"><span>سود/زیان کل</span><b class="', '</b></div><div class="stat"><span>Total P/L</span><b class="') + cl(tot) + '">' + sg(tot) + ' (' + sg(tot / P.start * 100) +
        TR('٪)</b></div><div class="stat"><span>موجودی آزاد</span><b>', '%)</b></div><div class="stat"><span>Free balance</span><b>') + f2(P.cash) + '</b></div></div>' +
        TR('<div class="statrow"><div class="stat"><span>معاملات بسته</span><b>', '<div class="statrow"><div class="stat"><span>Closed trades</span><b>') + h.length +
        TR('</b></div><div class="stat"><span>نرخ برد</span><b>', '</b></div><div class="stat"><span>Win rate</span><b>') + (h.length ? Math.round(w.length / h.length * 100) + TR('٪', '%') : '—') +
        TR('</b></div><div class="stat"><span>PF · میانگین R</span><b>', '</b></div><div class="stat"><span>PF · Avg R</span><b>') + (gl ? (gp / gl).toFixed(2) : (gp ? '∞' : '—')) + ' · ' + avgR.toFixed(2) + '</b></div></div>' +
        TR('<div class="statrow"><div class="stat"><span>P/L امروز</span><b class="', '<div class="statrow"><div class="stat"><span>Today P/L</span><b class="') + cl(dayPnL) + '">' + sg(dayPnL) + haltNote +
        TR('</b></div><div class="stat"><span>حد ضرر روزانه</span><b>', '</b></div><div class="stat"><span>Daily loss limit</span><b>') + f2(dailyLimitCash()) +
        TR('</b></div><div class="stat"><span>پوزیشن باز</span><b>', '</b></div><div class="stat"><span>Open positions</span><b>') + P.pos.length + ' / ' + (P.maxPos || 3) + '</b></div></div>';
    }

    if ($('pEq')) {
      var mn = Math.min.apply(null, P.eq), mx = Math.max.apply(null, P.eq);
      $('pEq').innerHTML = P.eq.length > 1
        ? '<svg viewBox="0 0 280 60" style="width:100%;margin-top:10px"><polyline points="' +
          P.eq.map(function (y, k) {
            return (k / (P.eq.length - 1) * 280).toFixed(1) + ',' + (56 - (y - mn) / ((mx - mn) || 1) * 52).toFixed(1);
          }).join(' ') +
          '" fill="none" stroke="#3B8CFF" stroke-width="2"/></svg>'
        : '';
    }

    if ($('pPos')) {
      var ph = '';
      if (isHalted()) {
        ph += '<div class="warn-box">' + TR('معاملات جدید امروز متوقف است (حد ضرر روزانه). می‌توانید پوزیشن‌های باز را مدیریت کنید یا با «ازسرگیری» قفل را بردارید.', 'New trades halted today (daily loss limit). You may manage open positions or clear the lock.') +
          ' <button type="button" class="s" style="width:auto;display:inline-flex;padding:6px 10px;min-height:32px;margin:0 6px" onclick="__pp.resumeDay()">' + TR('ازسرگیری دستی', 'Resume manually') + '</button></div>';
      }
      P.pos.forEach(function (p) {
        var px = p.px || p.e;
        var up = (px - p.e) * p.d * p.q * p.rem + p.real;
        var pct = p.risk ? up / p.risk : 0;
        ph += '<div class="rank-item" style="align-items:flex-start"><div style="flex:1"><b>' + p.sym + '</b> <span class="badge ' + (p.d > 0 ? 'up' : 'dn') + '">' +
          (p.d > 0 ? TR('لانگ', 'Long') : TR('شورت', 'Short')) + (p.fut ? ' ' + p.lev + 'x' : TR(' اسپات', ' Spot')) + '</span>' +
          TR('<div class="mu" dir="ltr" style="text-align:right">ورود ', '<div class="mu" dir="ltr" style="text-align:right">Entry ') + fp(p.e) +
          TR(' · الان ', ' · now ') + fp(px) + '</div>' +
          '<div class="mu" dir="ltr" style="text-align:right">SL ' + fp(p.sl) + ' · TP ' + p.t.map(fp).join(' / ') + '</div>' +
          TR('<div class="mu">TP رسیده: ', '<div class="mu">TP hit: ') + p.k + TR('/3 · باقی‌مانده ', '/3 · remaining ') + Math.round(p.rem * 100) +
          TR('٪ · تریلینگ: ', '% · trailing: ') + (P.trailAfterTp1 && p.k >= 1 ? 'ON' : 'off') + '</div></div>' +
          '<div style="text-align:left"><b class="' + cl(up) + '">' + sg(up) + 'U</b><div class="mu ' + cl(up) + '">' + pct.toFixed(2) + 'R</div>' +
          '<button type="button" class="s" style="width:auto;margin:6px 0 0;padding:6px 12px;min-height:34px;font-size:12px" onclick="__pp.close(' + p.id + ')">' +
          TR('بستن', 'Close') + '</button></div></div>';
      });
      if (!P.pos.length && !isHalted()) ph = '<div class="mu">' + TR('پوزیشن بازی نیست.', 'No open positions.') + '</div>';
      $('pPos').innerHTML = ph;
    }

    if ($('pHist')) {
      var hh = '';
      h.slice(0, 20).forEach(function (x) {
        hh += '<div class="sg"><span>' + x.sym + ' ' + (x.d > 0 ? 'L' : 'S') + (x.fut ? 'F' : 'S') + ' · ' + (x.why || '') + '</span><b class="' + cl(x.net) + '">' + sg(x.net) + ' · ' + x.r.toFixed(2) + 'R</b></div>';
      });
      $('pHist').innerHTML = hh || '<div class="mu">' + TR('تاریخچه‌ای نیست.', 'No history yet.') + '</div>';
    }

    /* sync settings inputs if present */
    if ($('pMaxPos')) $('pMaxPos').value = P.maxPos || 3;
    if ($('pDailyLoss')) $('pDailyLoss').value = P.dailyLossPct || 3;
    if ($('pTrailR')) $('pTrailR').value = P.trailR || 0.8;
    if ($('pTrailOn')) $('pTrailOn').checked = P.trailAfterTp1 !== false;
  }

  function showNews() {
    var n = P.news || [];
    if (!n.length) return;
    var m = document.createElement('div');
    m.id = 'pModal';
    m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px';
    var box = '<div class="c" style="max-width:360px;width:100%"><h2>' + TR('بسته شد', 'Closed') + '</h2>';
    n.slice(-3).reverse().forEach(function (x) {
      box += '<div class="sg"><span>' + x.sym + '</span><b class="' + cl(x.net) + '">' + sg(x.net) + '</b></div>';
    });
    box += '<button type="button" class="g" onclick="__pp.ack()">' + TR('باشه', 'Got it') + '</button></div>';
    m.innerHTML = box;
    document.body.appendChild(m);
  }

  window.paperFor = function (sym, tf) {
    if (sym && $('pSym')) $('pSym').value = sym;
    if (tf && $('pTf')) $('pTf').value = tf;
    if (window.__goTab) window.__goTab('paper');
    getPaperPlan();
  };
  window.__paperShow = function () { render(); refresh(); };

  setInterval(function () {
    if ($('panel-paper') && $('panel-paper').classList.contains('on')) refresh();
  }, 20000);

  /* after DOM: inject extra settings if panel exists */
  function enhanceSettings() {
    var box = $('panel-paper');
    if (!box || box.dataset.riskEnhanced) return;
    var settings = box.querySelector('.c:last-of-type') || box;
    /* find the settings card that has pStart */
    var cards = box.querySelectorAll('.c');
    var target = null;
    for (var i = 0; i < cards.length; i++) {
      if (cards[i].querySelector('#pStart')) { target = cards[i]; break; }
    }
    if (!target) return;
    box.dataset.riskEnhanced = '1';
    var extra = document.createElement('div');
    extra.className = 'g3';
    extra.style.marginTop = '8px';
    extra.innerHTML =
      '<div><label>' + TR('سقف پوزیشن هم‌زمان', 'Max concurrent') + '</label><input id="pMaxPos" type="number" min="1" max="10" value="' + (P.maxPos || 3) + '" onchange="__pp.set()"></div>' +
      '<div><label>' + TR('حد ضرر روزانه ٪', 'Daily loss limit %') + '</label><input id="pDailyLoss" type="number" min="0.5" max="20" step="0.5" value="' + (P.dailyLossPct || 3) + '" onchange="__pp.set()"></div>' +
      '<div><label>' + TR('فاصله تریلینگ (R)', 'Trailing distance (R)') + '</label><input id="pTrailR" type="number" min="0.3" max="2" step="0.1" value="' + (P.trailR || 0.8) + '" onchange="__pp.set()"></div>';
    target.appendChild(extra);
    var trailRow = document.createElement('div');
    trailRow.className = 'chk-row';
    trailRow.style.marginTop = '10px';
    trailRow.innerHTML = '<input id="pTrailOn" type="checkbox" ' + (P.trailAfterTp1 !== false ? 'checked' : '') + ' onchange="__pp.set()"><span class="mu" style="color:var(--tx);font-weight:700">' +
      TR('تریلینگ استاپ پس از TP1 + انتقال SL به ورود', 'Trailing stop after TP1 + move SL to entry') + '</span>';
    target.appendChild(trailRow);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { enhanceSettings(); render(); });
  } else {
    enhanceSettings();
    render();
  }
})();
