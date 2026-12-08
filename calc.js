/* calc.js — محاسبات معاملاتی مستقل و قابل آزمون
   همه توابع خالص‌اند؛ وابستگی به DOM ندارند.
   هشدار: برآورد لیکوییدیشن تقریبی است و جایگزین مدل رسمی صرافی نیست. */
(function (root) {
  'use strict';

  function assertFin(x, name) {
    if (typeof x !== 'number' || !isFinite(x)) throw new Error('invalid number: ' + (name || '?'));
    return x;
  }

  /** فاصله قیمت به درصد */
  function pct(a, b) {
    assertFin(a, 'a'); assertFin(b, 'b');
    if (b === 0) return 0;
    return ((a - b) / b) * 100;
  }

  /**
   * اندازه پوزیشن بر اساس ریسک ثابت
   * riskPct: درصد موجودی (مثلاً 1 = 1%)
   * stopDist: فاصله مطلق Entry تا SL
   * برای Spot: notional محدود به موجودی
   * برای Futures: با اهرم، مارجین ≤ موجودی
   */
  function positionSize(opts) {
    var bal = assertFin(opts.balance, 'balance');
    var riskPct = assertFin(opts.riskPct, 'riskPct');
    var entry = assertFin(opts.entry, 'entry');
    var stopDist = Math.abs(assertFin(opts.stopDist, 'stopDist'));
    var lev = Math.max(1, opts.leverage || 1);
    var fut = !!opts.futures;
    if (bal <= 0 || riskPct <= 0 || entry <= 0 || stopDist <= 0) {
      return { qty: 0, notional: 0, margin: 0, riskCash: 0, leverage: lev };
    }
    var riskCash = bal * (riskPct / 100);
    var qty = riskCash / stopDist;
    var notional = qty * entry;
    if (fut) {
      var maxNotional = bal * lev;
      if (notional > maxNotional) {
        notional = maxNotional;
        qty = notional / entry;
        riskCash = qty * stopDist;
      }
    } else {
      if (notional > bal) {
        notional = bal;
        qty = notional / entry;
        riskCash = qty * stopDist;
      }
      lev = 1;
    }
    var margin = fut ? notional / lev : notional;
    return {
      qty: qty,
      notional: notional,
      margin: margin,
      riskCash: riskCash,
      leverage: lev
    };
  }

  /**
   * پلان SL/TP از فاصله ریسک (R)
   * side: 1 long, -1 short
   * spot: اگر true و side=-1 → خطا (شورت استقراضی در اسپات پشتیبانی نمی‌شود)
   */
  function buildPlan(opts) {
    var entry = assertFin(opts.entry, 'entry');
    var side = opts.side === -1 ? -1 : 1;
    var spot = !!opts.spot;
    if (spot && side === -1) {
      return { ok: false, error: 'SPOT_NO_SHORT', message: 'Spot does not support borrow-short signals' };
    }
    var atr = Math.max(assertFin(opts.atr || entry * 0.01, 'atr'), entry * 1e-8);
    var stopDist = opts.stopDist != null ? Math.abs(assertFin(opts.stopDist, 'stopDist')) : atr * 1.5;
    stopDist = Math.min(Math.max(stopDist, atr * 0.5), atr * 4);
    if (opts.widen && opts.widen > 1) stopDist = Math.min(stopDist * opts.widen, atr * 4.5);

    var sl = entry - side * stopDist;
    var tps = [1.5, 2.5, 4].map(function (r) { return entry + side * r * stopDist; });
    if (opts.tpRs && opts.tpRs.length) {
      tps = opts.tpRs.map(function (r) { return entry + side * r * stopDist; });
    }

    var bal = opts.balance != null ? +opts.balance : 1000;
    var riskPct = opts.riskPct != null ? +opts.riskPct : 1;
    var maxLev = opts.maxLeverage != null ? +opts.maxLeverage : 10;
    var fut = !spot;
    var lev = 1;
    if (fut) {
      lev = Math.max(1, Math.min(maxLev, Math.floor(0.5 / (stopDist / entry)) || 1));
      if (opts.newsBlackout) lev = Math.max(1, Math.min(lev, 3));
    }
    var sz = positionSize({
      balance: bal,
      riskPct: riskPct,
      entry: entry,
      stopDist: stopDist,
      leverage: lev,
      futures: fut
    });

    var tick = +opts.tickSize || 0, step = +opts.stepSize || 0, minNot = +opts.minNotional || 0;
    var wantedRisk = bal * (riskPct / 100);
    if (tick > 0) {
      sl = roundToTick(sl, tick);
      tps = tps.map(function (t) { return roundToTick(t, tick); });
      stopDist = Math.abs(entry - sl);
    }
    if (step > 0) {
      sz.qty = floorToStep(sz.qty, step);
      sz.notional = sz.qty * entry;
      sz.margin = fut ? sz.notional / sz.leverage : sz.notional;
      sz.riskCash = sz.qty * stopDist;
    }

    var rr1 = stopDist > 0 ? Math.abs(tps[0] - entry) / stopDist : 0;
    var feeRate = opts.feeRate != null ? +opts.feeRate : (fut ? 0.0005 : 0.001);
    var slipRate = opts.slippageRate != null ? +opts.slippageRate : 0.0003;
    var feesRoundTrip = sz.notional * feeRate * 2;
    var slipCost = sz.notional * slipRate * 2;
    var be = breakEvenPrice(entry, side, feeRate, slipRate);
    var liq = fut ? approxLiquidation(entry, side, sz.leverage, opts.mmr || 0.004) : null;

    var costR = costInR(entry, stopDist, feeRate, slipRate);
    var rr1Net = netRR(entry, stopDist, Math.abs(tps[0] - entry), feeRate, slipRate);
    var fundingCost = (fut && opts.fundingRatePct != null)
      ? estimateFunding(sz.notional, +opts.fundingRatePct, opts.holdHours || 24, side) : 0;
    var warnings = [];
    function W(code, sev, fa, en) { warnings.push({ code: code, severity: sev, fa: fa, en: en }); }
    var rp = +riskPct;
    if (rp > 10) W('RISK_EXTREME', 'danger', 'ریسک بیش از ۱۰٪ موجودی در هر معامله بسیار خطرناک است', 'Risk above 10% per trade is extremely dangerous');
    else if (rp > 2) W('RISK_HIGH', 'warn', 'ریسک بالای ۲٪ توصیه نمی‌شود', 'Risk above 2% per trade is not recommended');
    if (sz.qty <= 0) W('ZERO_SIZE', 'danger', 'حجم قابل معامله صفر شد (موجودی/قدم لات کافی نیست)', 'Tradable size is zero (balance or lot step too small)');
    if (wantedRisk > 0 && sz.riskCash < wantedRisk * 0.98 && sz.qty > 0) W('SIZE_CAPPED', 'info', 'حجم به‌دلیل سقف موجودی/اهرم کاهش یافت؛ ریسک واقعی کمتر از درخواست است', 'Size capped by balance/leverage; actual risk is below requested');
    if (minNot > 0 && sz.notional < minNot) W('MIN_NOTIONAL', 'danger', 'ارزش معامله کمتر از حداقل نوشنال صرافی است', 'Order value below exchange min notional');
    if (liq !== null) {
      if ((side === 1 && liq >= sl) || (side === -1 && liq <= sl)) W('LIQ_BEFORE_SL', 'danger', 'لیکوییدیشن قبل از SL رخ می‌دهد؛ اهرم را کم کنید', 'Liquidation occurs before the stop; reduce leverage');
      else if (Math.abs(entry - liq) < 2 * stopDist) W('LIQ_CLOSE', 'warn', 'قیمت لیکوییدیشن به SL نزدیک است', 'Liquidation price is close to the stop');
    }
    if (costR > 0.25) W('COST_HIGH', 'warn', 'هزینه رفت‌وبرگشت ' + costR.toFixed(2) + 'R است؛ استاپ برای این کارمزد تنگ است', 'Round-trip cost is ' + costR.toFixed(2) + 'R; stop too tight for these fees');
    if (rr1Net < 1) W('RR_NET_LOW', 'warn', 'R:R خالص TP1 پس از هزینه کمتر از ۱ است (' + rr1Net.toFixed(2) + ')', 'Net R:R at TP1 after costs is below 1 (' + rr1Net.toFixed(2) + ')');
    if (fundingCost > 0 && sz.riskCash > 0 && fundingCost > 0.1 * sz.riskCash) W('FUNDING_COST', 'warn', 'هزینه Funding دورهٔ نگهداری بیش از ۰٫۱R است', 'Funding cost over the hold exceeds 0.1R');

    return {
      ok: true,
      costR: costR, rr1Net: rr1Net, fundingCost: fundingCost, warnings: warnings,
      side: side,
      entry: entry,
      sl: sl,
      tp1: tps[0],
      tp2: tps[1],
      tp3: tps[2],
      stopDist: stopDist,
      rr1: rr1,
      qty: sz.qty,
      notional: sz.notional,
      margin: sz.margin,
      leverage: sz.leverage,
      riskCash: sz.riskCash,
      feesRoundTrip: feesRoundTrip,
      slipCost: slipCost,
      breakEven: be,
      liquidation: liq,
      spot: spot
    };
  }

  /** قیمت سربه‌سر پس از کارمزد و لغزش تقریبی (ورود+خروج) */
  function breakEvenPrice(entry, side, feeRate, slipRate) {
    entry = assertFin(entry, 'entry');
    side = side === -1 ? -1 : 1;
    feeRate = feeRate || 0;
    slipRate = slipRate || 0;
    /* دقیق: لانگ → exit*(1-f-s) = entry*(1+f+s) ؛ شورت متقارن */
    var c = feeRate + slipRate;
    if (c >= 1) throw new Error('invalid cost rate');
    return side === 1 ? entry * (1 + c) / (1 - c) : entry * (1 - c) / (1 + c);
  }

  /**
   * برآورد تقریبی قیمت لیکوییدیشن
   * mmr = maintenance margin rate (مثلاً 0.004 = 0.4%)
   * مدل ساده isolated؛ با مدل صرافی ممکن است اختلاف داشته باشد.
   */
  function approxLiquidation(entry, side, leverage, mmr) {
    entry = assertFin(entry, 'entry');
    leverage = Math.max(1, assertFin(leverage, 'leverage'));
    mmr = mmr == null ? 0.004 : assertFin(mmr, 'mmr');
    side = side === -1 ? -1 : 1;
    if (side === 1) return entry * (1 - (1 / leverage) + mmr);
    return entry * (1 + (1 / leverage) - mmr);
  }

  /** کارمزد تخمینی یک‌طرفه */
  function estimateFee(notional, feeRate) {
    return assertFin(notional, 'notional') * (feeRate == null ? 0.001 : feeRate);
  }

  /** funding هزینه تقریبی برای holdHours ساعت با rate درصد در هر دوره 8h */
  function estimateFunding(notional, fundingRatePctPer8h, holdHours, side) {
    notional = assertFin(notional, 'notional');
    var periods = (holdHours || 8) / 8;
    var v = notional * ((fundingRatePctPer8h || 0) / 100) * periods;
    /* با side: مثبت = هزینه برای شما. نرخ مثبت → لانگ می‌پردازد، شورت دریافت می‌کند */
    if (side === 1) return v;
    if (side === -1) return -v;
    return v;
  }

  /**
   * متریک‌های بک‌تست از آرایه بازده‌های R (مثلاً +1.5, -1, +2.5)
   * بدون look-ahead — فقط روی سری از قبل محاسبه‌شده
   */
  function backtestMetrics(returns) {
    if (!returns || !returns.length) {
      return { n: 0, winRate: 0, profitFactor: 0, maxDD: 0, expectancy: 0, avgR: 0, netR: 0, sharpe: 0, sortino: 0 };
    }
    var n = returns.length;
    var wins = returns.filter(function (x) { return x > 0; });
    var losses = returns.filter(function (x) { return x <= 0; });
    var sumW = wins.reduce(function (a, b) { return a + b; }, 0);
    var sumL = Math.abs(losses.reduce(function (a, b) { return a + b; }, 0));
    var net = returns.reduce(function (a, b) { return a + b; }, 0);
    var avg = net / n;
    var pf = sumL > 0 ? sumW / sumL : (sumW > 0 ? Infinity : 0);
    var equity = 0, peak = 0, maxDD = 0;
    returns.forEach(function (r) {
      equity += r;
      if (equity > peak) peak = equity;
      var dd = peak - equity;
      if (dd > maxDD) maxDD = dd;
    });
    var mean = avg;
    var variance = returns.reduce(function (a, r) { return a + Math.pow(r - mean, 2); }, 0) / n;
    var std = Math.sqrt(variance);
    var downside = returns.filter(function (r) { return r < 0; });
    var downVar = downside.length
      ? downside.reduce(function (a, r) { return a + r * r; }, 0) / n
      : 0;
    var downStd = Math.sqrt(downVar);
    return {
      n: n,
      winRate: (wins.length / n) * 100,
      profitFactor: pf === Infinity ? 99 : pf,
      maxDD: maxDD,
      expectancy: avg,
      avgR: avg,
      netR: net,
      sharpe: std > 0 ? avg / std : 0,
      sortino: downStd > 0 ? avg / downStd : (avg > 0 ? 99 : 0)
    };
  }


  /**
   * اعمال هزینه تقریبی روی سری R
   * costR: هزینه رفت‌وبرگشت به واحد R (پیش‌فرض 0.08R ≈ کارمزد+لغزش محافظه‌کارانه)
   */
  function applyTradeCosts(returns, costR) {
    costR = costR != null ? +costR : 0.08;
    if (!returns || !returns.length) return [];
    return returns.map(function (r) { return r - costR; });
  }

  function backtestMetricsWithCosts(returns, costR) {
    return backtestMetrics(applyTradeCosts(returns, costR));
  }


  /** گرد کردن رو به پایین به مضرب step (خطای ممیز شناور مهار می‌شود) */
  function floorToStep(x, step) {
    assertFin(x, 'x');
    if (!(step > 0)) return x;
    var n = Math.floor(x / step + 1e-9);
    var dec = (String(step).split('.')[1] || '').length;
    return +(n * step).toFixed(Math.min(dec, 12));
  }
  function roundToTick(p, tick) {
    assertFin(p, 'p');
    if (!(tick > 0)) return p;
    var dec = (String(tick).split('.')[1] || '').length;
    return +(Math.round(p / tick) * tick).toFixed(Math.min(dec, 12));
  }

  /** هزینه رفت‌وبرگشت (کارمزد+لغزش) بر حسب R برای یک استاپ مشخص */
  function costInR(entry, stopDist, feeRate, slipRate) {
    entry = assertFin(entry, 'entry'); stopDist = Math.abs(assertFin(stopDist, 'stopDist'));
    if (stopDist <= 0) return 0;
    return (entry * 2 * ((feeRate || 0) + (slipRate || 0))) / stopDist;
  }

  /** R:R خالص TP1 پس از هزینه‌ها (هزینه هم سود را کم و هم ضرر SL را زیاد می‌کند) */
  function netRR(entry, stopDist, tpDist, feeRate, slipRate) {
    var c = entry * 2 * ((feeRate || 0) + (slipRate || 0));
    var den = Math.abs(stopDist) + c;
    return den > 0 ? (Math.abs(tpDist) - c) / den : 0;
  }

  var API = {
    pct: pct,
    positionSize: positionSize,
    buildPlan: buildPlan,
    breakEvenPrice: breakEvenPrice,
    approxLiquidation: approxLiquidation,
    estimateFee: estimateFee,
    floorToStep: floorToStep,
    roundToTick: roundToTick,
    costInR: costInR,
    netRR: netRR,
    estimateFunding: estimateFunding,
    backtestMetrics: backtestMetrics,
    applyTradeCosts: applyTradeCosts,
    backtestMetricsWithCosts: backtestMetricsWithCosts
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.TXCalc = API;
})(typeof window !== 'undefined' ? window : global);
