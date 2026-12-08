/* paper-engine.js — منطق خالص Paper Trading (بدون DOM / localStorage)
   قابل آزمون در Node. UI در paper.js این موتور را صدا می‌زند. */
(function (root) {
  'use strict';

  var SCALE = [0.5, 0.3, 0.2]; /* TP1 / TP2 / TP3 */

  function defaultState(start) {
    start = start > 0 ? start : 1000;
    return {
      v: 2,
      start: start,
      cash: start,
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
      eq: [start],
      day: { key: '', realized: 0, halted: false }
    };
  }

  function migrate(j) {
    if (!j || typeof j !== 'object') return defaultState(1000);
    if (j.v === 2) return j;
    j.v = 2;
    j.maxPos = j.maxPos != null ? j.maxPos : 3;
    j.dailyLossPct = j.dailyLossPct != null ? j.dailyLossPct : 3;
    j.trailAfterTp1 = j.trailAfterTp1 !== false;
    j.trailR = j.trailR != null ? j.trailR : 0.8;
    j.day = j.day || { key: '', realized: 0, halted: false };
    return j;
  }

  function dayKey(d) {
    d = d || new Date();
    return d.getUTCFullYear() + '-' + (d.getUTCMonth() + 1) + '-' + d.getUTCDate();
  }

  function ensureDay(state, now) {
    var k = dayKey(now);
    if (!state.day || state.day.key !== k) {
      state.day = { key: k, realized: 0, halted: false };
    }
    return state;
  }

  function dailyLimitCash(state) {
    return state.start * (Math.max(0.5, state.dailyLossPct || 3) / 100);
  }

  function isHalted(state, now) {
    ensureDay(state, now);
    return !!state.day.halted;
  }

  function checkDailyHalt(state, now) {
    ensureDay(state, now);
    if (state.day.realized <= -dailyLimitCash(state)) {
      state.day.halted = true;
      return true;
    }
    return false;
  }

  function equity(state) {
    var e = state.cash;
    (state.pos || []).forEach(function (p) {
      var px = p.px != null ? p.px : p.e;
      e += p.m * p.rem + (px - p.e) * p.d * p.q * p.rem;
    });
    return e;
  }

  /**
   * بستن بخشی از پوزیشن
   * state و p را in-place به‌روز می‌کند
   */
  function partClose(state, p, frac, px, why, now) {
    frac = Math.min(frac, p.rem);
    if (frac <= 0) return null;
    var pnl = (px - p.e) * p.d * p.q * frac;
    var fee = px * p.q * frac * (p.fut ? state.feeF : state.feeS) / 100;
    state.cash += Math.max(0, p.m * frac + pnl - fee);
    p.real = (p.real || 0) + pnl - fee;
    p.rem -= frac;
    p.xs = (p.xs || 0) + px * frac;
    p.xf = (p.xf || 0) + frac;
    p.cf = (p.cf || 0) + fee;
    if (p.rem < 1e-9) return finishPos(state, p, why, now);
    return null;
  }

  function finishPos(state, p, why, now) {
    p.dead = 1;
    state.pos = state.pos.filter(function (x) { return x.id !== p.id; });
    var net = (p.real || 0) - (p.of || 0);
    var rec = {
      sym: p.sym, d: p.d, fut: p.fut, lev: p.lev,
      e: p.e, x: p.xf ? p.xs / p.xf : p.e, m: p.m,
      fees: (p.of || 0) + (p.cf || 0),
      net: net,
      gross: net + (p.of || 0) + (p.cf || 0),
      pct: p.m ? net / p.m * 100 : 0,
      r: p.risk ? net / p.risk : 0,
      why: why,
      to: (p.ts || 0) * 1000,
      tc: (now || new Date()).getTime ? (now || new Date()).getTime() : Date.now()
    };
    state.hist = state.hist || [];
    state.hist.unshift(rec);
    state.hist = state.hist.slice(0, 200);
    ensureDay(state, now);
    state.day.realized += net;
    checkDailyHalt(state, now);
    state.eq = state.eq || [];
    state.eq.push(equity(state));
    state.eq = state.eq.slice(-200);
    return rec;
  }

  function applyTrail(state, p, hi, lo) {
    if (!state.trailAfterTp1 || p.k < 1 || !p.riskDist) return;
    var trail = Math.max(p.riskDist * (state.trailR || 0.8), p.riskDist * 0.4);
    if (p.d === 1) {
      var newSl = hi - trail;
      /* SL must stay below current high; do not clamp to stale px */
      if (newSl > p.sl && newSl < hi) p.sl = newSl;
    } else {
      var newSlS = lo + trail;
      if (newSlS < p.sl && newSlS > lo) p.sl = newSlS;
    }
  }

  /**
   * یک گام قیمتی (hi/lo کندل یا tick)
   */
  function stepBar(state, p, hi, lo, now) {
    if (p.dead) return;
    if (p.fut && p.liq != null && (p.d === 1 ? lo <= p.liq : hi >= p.liq)) {
      partClose(state, p, p.rem, p.liq, 'Liquidation', now);
      return;
    }
    applyTrail(state, p, hi, lo);
    if (p.d === 1 ? lo <= p.sl : hi >= p.sl) {
      partClose(state, p, p.rem, p.sl, p.k ? 'SL / Trailing' : 'SL', now);
      return;
    }
    while (p.k < 3 && !p.dead && (p.d === 1 ? hi >= p.t[p.k] : lo <= p.t[p.k])) {
      var k = p.k;
      p.k++;
      if (k === 0) p.sl = p.e; /* BE after TP1 */
      partClose(state, p, SCALE[k], p.t[k], 'TP' + (k + 1), now);
      if (p.dead) return;
    }
  }

  /**
   * باز کردن پوزیشن با قواعد ریسک
   * opts: { sym, side, fut, entry, sl, tps[], qty, lev, liq, riskCash, now }
   * returns { ok, error?, pos? }
   */
  function openPosition(state, opts) {
    opts = opts || {};
    var now = opts.now || new Date();
    ensureDay(state, now);

    if (isHalted(state, now)) {
      return { ok: false, error: 'DAILY_HALT' };
    }
    if (!opts.fut && opts.side === -1) {
      return { ok: false, error: 'SPOT_NO_SHORT' };
    }
    if ((state.pos || []).length >= (state.maxPos || 3)) {
      return { ok: false, error: 'MAX_POSITIONS' };
    }
    if ((state.pos || []).some(function (p) {
      return p.sym === opts.sym && p.d === opts.side && !!p.fut === !!opts.fut;
    })) {
      return { ok: false, error: 'DUPLICATE' };
    }

    var entry = +opts.entry, sl = +opts.sl, qty = +opts.qty;
    if (!(entry > 0) || !(qty > 0) || !isFinite(sl)) {
      return { ok: false, error: 'BAD_PARAMS' };
    }
    var tps = (opts.tps || []).slice(0, 3);
    while (tps.length < 3) tps.push(entry);

    var nt = qty * entry;
    var lev = opts.fut ? Math.max(1, +opts.lev || 1) : 1;
    var margin = opts.fut ? nt / lev : nt;
    var fee = nt * (opts.fut ? state.feeF : state.feeS) / 100;
    if (margin + fee > state.cash + 1e-9) {
      return { ok: false, error: 'INSUFFICIENT_CASH' };
    }

    var riskDist = Math.abs(entry - sl) || entry * 0.01;
    state.cash -= margin + fee;
    var pos = {
      id: opts.id || Date.now(),
      sym: opts.sym,
      d: opts.side === -1 ? -1 : 1,
      fut: !!opts.fut,
      e: entry,
      sl: sl,
      t: tps,
      q: qty,
      lev: lev,
      m: margin,
      liq: opts.fut ? (opts.liq != null ? opts.liq : null) : null,
      k: 0,
      rem: 1,
      real: 0,
      of: fee,
      risk: opts.riskCash != null ? opts.riskCash : riskDist * qty,
      riskDist: riskDist,
      ts: Math.floor((now.getTime ? now.getTime() : Date.now()) / 1000),
      lastT: Math.floor((now.getTime ? now.getTime() : Date.now()) / 1000),
      px: entry
    };
    state.pos.push(pos);
    return { ok: true, pos: pos };
  }

  var API = {
    SCALE: SCALE,
    defaultState: defaultState,
    migrate: migrate,
    dayKey: dayKey,
    ensureDay: ensureDay,
    dailyLimitCash: dailyLimitCash,
    isHalted: isHalted,
    checkDailyHalt: checkDailyHalt,
    equity: equity,
    partClose: partClose,
    finishPos: finishPos,
    applyTrail: applyTrail,
    stepBar: stepBar,
    openPosition: openPosition
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.TXPaperEngine = API;
})(typeof window !== 'undefined' ? window : global);
