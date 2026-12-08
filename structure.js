/* structure.js — ساختار بازار روی OHLCV موجود (بدون داده ساختگی)
   ورودی کندل: [open, high, low, close, volume, timeSec]
   خروجی صرفاً از قیمت/حجم همان سری محاسبه می‌شود. */
(function (root) {
  'use strict';

  function ema(arr, n) {
    var k = 2 / (n + 1), out = [], p = arr[0], i;
    for (i = 0; i < arr.length; i++) {
      p = i ? arr[i] * k + p * (1 - k) : arr[0];
      out.push(p);
    }
    return out;
  }

  function atr(R, n) {
    n = n || 14;
    var out = [], p = 0, i, tr;
    for (i = 0; i < R.length; i++) {
      tr = i
        ? Math.max(R[i][1] - R[i][2], Math.abs(R[i][1] - R[i - 1][3]), Math.abs(R[i][2] - R[i - 1][3]))
        : R[i][1] - R[i][2];
      p = i < n ? (p * i + tr) / (i + 1) : (p * (n - 1) + tr) / n;
      out.push(p);
    }
    return out;
  }

  function swingPoints(R, left, right) {
    left = left || 3; right = right || 3;
    var highs = [], lows = [], i, j, ok;
    for (i = left; i < R.length - right; i++) {
      ok = true;
      for (j = i - left; j <= i + right; j++) {
        if (j === i) continue;
        if (R[j][1] >= R[i][1]) { ok = false; break; }
      }
      if (ok) highs.push({ i: i, price: R[i][1] });
      ok = true;
      for (j = i - left; j <= i + right; j++) {
        if (j === i) continue;
        if (R[j][2] <= R[i][2]) { ok = false; break; }
      }
      if (ok) lows.push({ i: i, price: R[i][2] });
    }
    return { highs: highs, lows: lows };
  }

  /** BOS / CHoCH تقریبی بر اساس آخرین سوئینگ‌ها */
  function marketStructure(R) {
    if (!R || R.length < 30) return { bias: 0, bos: 0, choch: 0, lastHigh: null, lastLow: null, events: [] };
    var sw = swingPoints(R, 3, 3);
    var events = [];
    var bias = 0;
    if (sw.highs.length >= 2 && sw.lows.length >= 2) {
      var h1 = sw.highs[sw.highs.length - 2], h2 = sw.highs[sw.highs.length - 1];
      var l1 = sw.lows[sw.lows.length - 2], l2 = sw.lows[sw.lows.length - 1];
      if (h2.price > h1.price && l2.price > l1.price) bias = 1;
      else if (h2.price < h1.price && l2.price < l1.price) bias = -1;
    }
    var lastH = sw.highs.length ? sw.highs[sw.highs.length - 1].price : null;
    var lastL = sw.lows.length ? sw.lows[sw.lows.length - 1].price : null;
    var P = R[R.length - 1][3];
    var bos = 0, choch = 0;
    if (lastH != null && P > lastH) {
      bos = 1;
      events.push({ type: 'BOS', dir: 1, level: lastH });
      if (bias < 0) { choch = 1; events.push({ type: 'CHoCH', dir: 1, level: lastH }); }
    }
    if (lastL != null && P < lastL) {
      bos = -1;
      events.push({ type: 'BOS', dir: -1, level: lastL });
      if (bias > 0) { choch = -1; events.push({ type: 'CHoCH', dir: -1, level: lastL }); }
    }
    return {
      bias: bias,
      bos: bos,
      choch: choch,
      lastHigh: lastH,
      lastLow: lastL,
      events: events.slice(-6)
    };
  }

  /** Fair Value Gaps ساده روی ۳ کندل آخرِ واجد شرایط */
  function fairValueGaps(R, lookback) {
    lookback = lookback || 80;
    var s = R.slice(-lookback), gaps = [], i;
    for (i = 2; i < s.length; i++) {
      var a = s[i - 2], b = s[i - 1], c = s[i];
      // bullish FVG: low of c > high of a
      if (c[2] > a[1]) gaps.push({ dir: 1, top: c[2], bottom: a[1], i: i });
      // bearish FVG: high of c < low of a
      if (c[1] < a[2]) gaps.push({ dir: -1, top: a[2], bottom: c[1], i: i });
    }
    return gaps.slice(-8);
  }

  /** Order block تقریبی: آخرین کندل مخالف قبل از حرکت انبساطی */
  function orderBlocks(R, lookback) {
    lookback = lookback || 60;
    var s = R.slice(-lookback), A = atr(s, 14), blocks = [], i;
    for (i = 3; i < s.length - 1; i++) {
      var body = Math.abs(s[i][3] - s[i][0]);
      var range = s[i][1] - s[i][2];
      if (range <= 0) continue;
      var move = s[i + 1][3] - s[i][3];
      if (Math.abs(move) > (A[i] || 0) * 1.2) {
        if (move > 0 && s[i][3] < s[i][0]) {
          blocks.push({ dir: 1, top: s[i][1], bottom: s[i][2], mid: (s[i][1] + s[i][2]) / 2 });
        }
        if (move < 0 && s[i][3] > s[i][0]) {
          blocks.push({ dir: -1, top: s[i][1], bottom: s[i][2], mid: (s[i][1] + s[i][2]) / 2 });
        }
      }
    }
    return blocks.slice(-6);
  }

  /** Liquidity sweep: نقض سوئینگ و برگشت داخل */
  function liquiditySweeps(R) {
    if (!R || R.length < 40) return [];
    var sw = swingPoints(R, 2, 2), out = [], i, n = R.length;
    var lastH = sw.highs.length ? sw.highs[sw.highs.length - 1] : null;
    var lastL = sw.lows.length ? sw.lows[sw.lows.length - 1] : null;
    var bar = R[n - 1], prev = R[n - 2];
    if (lastH && bar[1] > lastH.price && bar[3] < lastH.price) {
      out.push({ type: 'sweep_high', level: lastH.price, dir: -1 });
    }
    if (lastL && bar[2] < lastL.price && bar[3] > lastL.price) {
      out.push({ type: 'sweep_low', level: lastL.price, dir: 1 });
    }
    return out;
  }

  function vwap(R, lookback) {
    lookback = Math.min(lookback || 48, R.length);
    var s = R.slice(-lookback), sumPV = 0, sumV = 0, i, tp, v;
    for (i = 0; i < s.length; i++) {
      tp = (s[i][1] + s[i][2] + s[i][3]) / 3;
      v = s[i][4] || 0;
      sumPV += tp * v;
      sumV += v;
    }
    return sumV > 0 ? sumPV / sumV : R[R.length - 1][3];
  }

  /** Volume profile ساده: سطل‌های قیمت در lookback */
  function volumeProfile(R, bins, lookback) {
    bins = bins || 12;
    lookback = Math.min(lookback || 100, R.length);
    var s = R.slice(-lookback);
    var lo = Infinity, hi = -Infinity, i;
    for (i = 0; i < s.length; i++) {
      if (s[i][2] < lo) lo = s[i][2];
      if (s[i][1] > hi) hi = s[i][1];
    }
    if (!(hi > lo)) return { bins: [], poc: R[R.length - 1][3] };
    var step = (hi - lo) / bins, levels = [], maxV = 0, poc = lo;
    for (i = 0; i < bins; i++) levels.push({ lo: lo + i * step, hi: lo + (i + 1) * step, vol: 0 });
    for (i = 0; i < s.length; i++) {
      var mid = (s[i][1] + s[i][2]) / 2;
      var idx = Math.min(bins - 1, Math.max(0, Math.floor((mid - lo) / step)));
      levels[idx].vol += s[i][4] || 0;
    }
    for (i = 0; i < levels.length; i++) {
      if (levels[i].vol > maxV) { maxV = levels[i].vol; poc = (levels[i].lo + levels[i].hi) / 2; }
    }
    return { bins: levels, poc: poc };
  }

  function regime(R) {
    if (!R || R.length < 40) return { name: 'unknown', adxProxy: 0, volRatio: 1 };
    var A = atr(R, 14), n = R.length;
    var atrNow = A[n - 1], atrAvg = 0, i;
    for (i = n - 30; i < n; i++) atrAvg += A[i];
    atrAvg /= 30;
    var volRatio = atrAvg > 0 ? atrNow / atrAvg : 1;
    var c = R.map(function (x) { return x[3]; });
    var e20 = ema(c, 20), e50 = ema(c, 50);
    var trend = e20[n - 1] > e50[n - 1] ? 1 : -1;
    var slope = Math.abs(e20[n - 1] - e20[n - 6]) / (A[n - 1] || 1);
    var name = 'transition';
    if (volRatio > 1.7) name = 'volatile';
    else if (slope > 0.35 && volRatio < 1.5) name = 'trend';
    else if (slope < 0.15) name = 'range';
    return { name: name, volRatio: volRatio, trendHint: trend, slope: slope };
  }

  /** واگرایی ساده RSI با قیمت روی سوئینگ‌های اخیر */
  function rsiDivergence(R) {
    if (!R || R.length < 50) return { bull: false, bear: false };
    var c = R.map(function (x) { return x[3]; });
    var r = [], g = 0, l = 0, i, d, n = 14;
    for (i = 0; i < c.length; i++) {
      if (i === 0) { r.push(50); continue; }
      d = c[i] - c[i - 1];
      if (i <= n) { g += Math.max(d, 0) / n; l += Math.max(-d, 0) / n; }
      else { g = (g * (n - 1) + Math.max(d, 0)) / n; l = (l * (n - 1) + Math.max(-d, 0)) / n; }
      r.push(l === 0 ? 100 : 100 - 100 / (1 + g / l));
    }
    var sw = swingPoints(R, 2, 2);
    var bull = false, bear = false;
    if (sw.lows.length >= 2) {
      var a = sw.lows[sw.lows.length - 2], b = sw.lows[sw.lows.length - 1];
      if (b.price < a.price && r[b.i] > r[a.i]) bull = true;
    }
    if (sw.highs.length >= 2) {
      var x = sw.highs[sw.highs.length - 2], y = sw.highs[sw.highs.length - 1];
      if (y.price > x.price && r[y.i] < r[x.i]) bear = true;
    }
    return { bull: bull, bear: bear };
  }

  /**
   * شکست کاذب: نقض سوئینگ و برگشت سریع داخل محدوده + حجم ضعیف اختیاری
   */
  function falseBreakouts(R, lookback) {
    lookback = lookback || 40;
    if (!R || R.length < lookback) return [];
    var sw = swingPoints(R, 2, 2);
    var out = [], n = R.length;
    var lastH = sw.highs.length ? sw.highs[sw.highs.length - 1] : null;
    var lastL = sw.lows.length ? sw.lows[sw.lows.length - 1] : null;
    var i0 = Math.max(2, n - 8);
    for (var i = i0; i < n; i++) {
      var bar = R[i], prev = R[i - 1];
      if (lastH && bar[1] > lastH.price && bar[3] < lastH.price && bar[3] < prev[3]) {
        out.push({ type: 'false_break_high', level: lastH.price, dir: -1, i: i });
      }
      if (lastL && bar[2] < lastL.price && bar[3] > lastL.price && bar[3] > prev[3]) {
        out.push({ type: 'false_break_low', level: lastL.price, dir: 1, i: i });
      }
    }
    return out.slice(-5);
  }

  /** تحلیل کامل ساختار برای یک سری کندل */
  function analyze(R) {
    if (!R || R.length < 40) {
      return { ok: false, reason: 'insufficient_bars' };
    }
    var ms = marketStructure(R);
    var fvg = fairValueGaps(R);
    var ob = orderBlocks(R);
    var sweeps = liquiditySweeps(R);
    var vw = vwap(R, 48);
    var vp = volumeProfile(R, 12, 100);
    var reg = regime(R);
    var div = rsiDivergence(R);
    var fb = falseBreakouts(R);
    var P = R[R.length - 1][3];
    var score = 0;
    var reasons = [];
    if (ms.bos === 1) { score += 1.2; reasons.push(['BOS up', 1.2]); }
    if (ms.bos === -1) { score -= 1.2; reasons.push(['BOS down', -1.2]); }
    if (ms.choch === 1) { score += 1.5; reasons.push(['CHoCH up', 1.5]); }
    if (ms.choch === -1) { score -= 1.5; reasons.push(['CHoCH down', -1.5]); }
    if (ms.bias === 1) { score += 0.6; reasons.push(['Structure bullish', 0.6]); }
    if (ms.bias === -1) { score -= 0.6; reasons.push(['Structure bearish', 0.6]); }
    sweeps.forEach(function (s) {
      score += s.dir * 0.9;
      reasons.push([s.type, s.dir * 0.9]);
    });
    if (P > vw) { score += 0.4; reasons.push(['Above VWAP', 0.4]); }
    else { score -= 0.4; reasons.push(['Below VWAP', -0.4]); }
    if (div.bull) { score += 0.8; reasons.push(['RSI bull div', 0.8]); }
    if (div.bear) { score -= 0.8; reasons.push(['RSI bear div', -0.8]); }
    fb.forEach(function (f) {
      score += f.dir * 0.7;
      reasons.push([f.type, f.dir * 0.7]);
    });
    if (reg.name === 'range') { score *= 0.7; reasons.push(['Range regime dampen', 0]); }
    if (reg.name === 'volatile') { reasons.push(['High volatility', 0]); }

    return {
      ok: true,
      score: score,
      bias: score >= 1.2 ? 1 : score <= -1.2 ? -1 : 0,
      structure: ms,
      fvg: fvg,
      orderBlocks: ob,
      sweeps: sweeps,
      vwap: vw,
      volumeProfile: { poc: vp.poc },
      regime: reg,
      divergence: div,
      falseBreakouts: fb,
      reasons: reasons.slice(0, 10),
      price: P
    };
  }

  var API = {
    analyze: analyze,
    marketStructure: marketStructure,
    fairValueGaps: fairValueGaps,
    orderBlocks: orderBlocks,
    liquiditySweeps: liquiditySweeps,
    vwap: vwap,
    volumeProfile: volumeProfile,
    regime: regime,
    rsiDivergence: rsiDivergence,
    falseBreakouts: falseBreakouts
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.TXStructure = API;
})(typeof window !== 'undefined' ? window : global);
