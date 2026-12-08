/* quality.js — موتور کنترل کیفیت، بک‌تست پیشرفته، اعتبارسنجی داده و یادگیری از نتایج */
(function () {
  'use strict';
  var TRf = function (a, b) { return window.TR ? window.TR(a, b) : a; };
  var $ = function (i) { return document.getElementById(i); };
  var clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); };
  var KEY_LOG = 'tx_qc_log_v1';
  var KEY_API = 'tx_api_keys_v1';

  /* ---------- اعتبارسنجی داده ---------- */
  function validateBars(R, src) {
    var issues = [], score = 100;
    if (!R || !R.length) return { ok: false, score: 0, issues: [TRf('بدون کندل', 'No candles')], src: src || '' };
    if (R.length < 60) { issues.push(TRf('تعداد کندل کم (<60)', 'Too few candles (<60)')); score -= 40; }
    var gaps = 0, zeros = 0, zeroVol = 0, i;
    for (i = 1; i < R.length; i++) {
      var dt = (R[i][5] || 0) - (R[i - 1][5] || 0);
      if (dt <= 0) { issues.push(TRf('ترتیب زمانی نامعتبر', 'Invalid time order')); score -= 30; break; }
      if (i > 1 && R[i - 1][5] && R[i - 2][5]) {
        var prev = R[i - 1][5] - R[i - 2][5];
        if (prev > 0 && dt > prev * 3.5) gaps++;
      }
      var o = R[i][0], h = R[i][1], l = R[i][2], c = R[i][3], v = R[i][4];
      if (!(h >= Math.max(o, c) && l <= Math.min(o, c) && h >= l)) zeros++;
      if (!v || v <= 0) zeroVol++;
    }
    if (gaps > 3) { issues.push(TRf('شکاف زمانی زیاد', 'Many time gaps')); score -= 15; }
    if (zeros > 2) { issues.push(TRf('کندل OHLC نامعتبر', 'Invalid OHLC bars')); score -= 25; }
    if (zeroVol > R.length * 0.3) { issues.push(TRf('حجم صفر در بسیاری از کندل‌ها', 'Many zero-volume bars')); score -= 20; }
    score = clamp(score, 0, 100);
    return { ok: score >= 55, score: score, issues: issues, src: src || '', n: R.length };
  }

  /* ---------- تشخیص تناقض اندیکاتورها ---------- */
  function contradictionCheck(an, schools) {
    var cons = [], score = 100;
    if (!an) return { ok: false, score: 0, items: [TRf('بدون تحلیل', 'No analysis')] };
    var bias = an.bias || 0, s = an.s || 0;
    // RSI vs trend
    if (an.RS != null) {
      if (bias > 0 && an.RS > 78) { cons.push(TRf('روند صعودی ولی RSI اشباع خرید', 'Bullish bias but RSI overbought')); score -= 12; }
      if (bias < 0 && an.RS < 22) { cons.push(TRf('روند نزولی ولی RSI اشباع فروش', 'Bearish bias but RSI oversold')); score -= 12; }
    }
    // schools disagreement
    if (schools && schools.schools) {
      var up = 0, dn = 0;
      schools.schools.forEach(function (x) { if (x.dir > 0) up++; else if (x.dir < 0) dn++; });
      if (up >= 3 && dn >= 3) { cons.push(TRf('مکاتب به‌شدت دو قطبی‌اند', 'Schools are strongly split')); score -= 18; }
      if (schools.agree < 3 && schools.dir) { cons.push(TRf('توافق مکاتب ضعیف است', 'Weak school agreement')); score -= 10; }
    }
    // HTF conflict often already in flags
    if (Math.abs(s) < 1.5 && bias) {
      cons.push(TRf('امتیاز تکنیکال ضعیف برای جهت اعلام‌شده', 'Weak technical score for stated bias'));
      score -= 10;
    }
    score = clamp(score, 0, 100);
    return { ok: score >= 60, score: score, items: cons };
  }

  /* ---------- امتیاز کیفیت موقعیت ---------- */
  function qualityScore(ev, dataVal, contra, schools) {
    var q = 50, reasons = [];
    if (dataVal) {
      q += (dataVal.score - 70) * 0.25;
      if (dataVal.score >= 85) reasons.push(TRf('داده باکیفیت', 'High-quality data'));
      if (dataVal.score < 60) reasons.push(TRf('کیفیت داده پایین', 'Low data quality'));
    }
    if (ev) {
      if (ev.grade === 'A') { q += 18; reasons.push('Grade A'); }
      else if (ev.grade === 'B') { q += 10; reasons.push('Grade B'); }
      else if (ev.grade === 'C') { q += 2; }
      else { q -= 8; reasons.push(TRf('درجه ضعیف', 'Weak grade')); }
      q += clamp((ev.conf || 0) - 50, -20, 25) * 0.35;
      if (ev.agree && ev.need) {
        var ratio = ev.agree / Math.max(ev.need, 1);
        q += (ratio - 0.5) * 16;
      }
      if (ev.flags && ev.flags.length) { q -= ev.flags.length * 4; reasons.push(TRf('پرچم‌های احتیاط', 'Caution flags')); }
      if (ev.regime === 'range') { q -= 8; reasons.push(TRf('رژیم رنج', 'Range regime')); }
      if (ev.regime === 'trend') { q += 6; reasons.push(TRf('رژیم روندی', 'Trend regime')); }
    }
    if (schools) {
      if (schools.agree >= 5) { q += 12; reasons.push(TRf('اجماع قوی مکاتب', 'Strong school consensus')); }
      else if (schools.agree <= 2) { q -= 10; }
      q += (schools.conf - 50) * 0.15;
    }
    if (contra) {
      q += (contra.score - 70) * 0.2;
      if (contra.items && contra.items.length) reasons.push(TRf('تناقض اندیکاتور', 'Indicator conflict'));
    }
    /* وزن‌دهی چندتایم‌فریمی اختیاری */
    if (ev && ev.mtf) {
      if (ev.mtf.htfAligned) { q += 8; reasons.push(TRf('هم‌ترازی HTF', 'HTF aligned')); }
      else if (ev.mtf.dir) { q -= 6; reasons.push(TRf('HTF تأیید نشده', 'HTF not confirmed')); }
      if (ev.mtf.ratio != null) q += (ev.mtf.ratio - 0.5) * 20;
      if (!ev.mtf.allowed) { q -= 12; }
    }
    /* عمق بازار: فقط جریمه نرم در صورت تعارض واضح — سیگنال مستقل نیست */
    if (ev && ev.dir && ev.depthBias) {
      if (ev.depthBias * ev.dir < 0) {
        q -= 7;
        reasons.push(TRf('تعارض با فشار دفتر سفارش', 'Conflicts with order-book pressure'));
      } else if (ev.depthBias * ev.dir > 0) {
        q += 3;
        reasons.push(TRf('هم‌راستا با عمق بازار', 'Aligns with order-book pressure'));
      }
    }
    q = clamp(Math.round(q), 0, 100);
    var gate = q >= 62 && (!contra || contra.ok) && (!dataVal || dataVal.ok) && ev && (ev.grade === 'A' || ev.grade === 'B');
    if (schools && schools.agree < 4) gate = false;
    if (ev && ev.mtf && !ev.mtf.allowed) gate = false;
    return { score: q, gate: !!gate, reasons: reasons.slice(0, 6) };
  }

  /* ---------- بک‌تست پیشرفته: WinRate, MaxDD, Profit Factor, رژیم‌ها ---------- */
  function advancedBacktest(R, opts) {
    opts = opts || {};
    var n = R.length, res = [], equity = [1], peak = 1, maxDD = 0, i = 130, j;
    if (!window.TXMaster || !TXMaster.ensemble) return null;
    var byRegime = { trend: [], range: [], volatile: [], transition: [] };
    while (i < n - 2) {
      var slice = R.slice(0, i + 1);
      var ev = TXMaster.ensemble(slice, {});
      if (ev && ev.plan && (ev.grade === 'A' || ev.grade === 'B') && ev.dir) {
        var p = ev.plan, d = ev.dir, out = null, entry = R[i][3], reg = ev.regime || 'transition';
        for (j = i + 1; j < Math.min(n, i + 36); j++) {
          var hit1 = d > 0 ? R[j][1] >= p.t1 : R[j][2] <= p.t1;
          var hit2 = d > 0 ? R[j][1] >= p.t2 : R[j][2] <= p.t2;
          var hitS = d > 0 ? R[j][2] <= p.sl : R[j][1] >= p.sl;
          if (hitS) { out = -1; break; }
          if (hit2) { out = 2.5; break; }
          if (hit1) { out = 1.5; break; }
        }
        if (out === null) {
          j = Math.min(n - 1, i + 35);
          out = clamp(d * (R[j][3] - entry) / Math.max(p.dist, 1e-9), -1.2, 2.0);
        }
        res.push(out);
        if (byRegime[reg]) byRegime[reg].push(out);
        var eq = equity[equity.length - 1] * (1 + out * 0.01); // 1% risk unit
        equity.push(eq);
        if (eq > peak) peak = eq;
        var dd = (peak - eq) / peak;
        if (dd > maxDD) maxDD = dd;
        i = j + 1;
      } else i++;
    }
    var wins = res.filter(function (x) { return x > 0; });
    var losses = res.filter(function (x) { return x <= 0; });
    var sumW = wins.reduce(function (a, x) { return a + x; }, 0);
    var sumL = Math.abs(losses.reduce(function (a, x) { return a + x; }, 0));
    var pf = sumL > 0 ? sumW / sumL : (sumW > 0 ? 99 : 0);
    var wr = res.length ? wins.length / res.length * 100 : 0;
    var avg = res.length ? res.reduce(function (a, x) { return a + x; }, 0) / res.length : 0;
    function regStats(arr) {
      if (!arr.length) return { n: 0, wr: 0, avg: 0 };
      var w = arr.filter(function (x) { return x > 0; }).length;
      return { n: arr.length, wr: w / arr.length * 100, avg: arr.reduce(function (a, x) { return a + x; }, 0) / arr.length };
    }
    var base = {
      n: res.length,
      wr: wr,
      avg: avg,
      pf: pf,
      maxDD: maxDD * 100,
      equity: equity,
      regimes: {
        trend: regStats(byRegime.trend),
        range: regStats(byRegime.range),
        volatile: regStats(byRegime.volatile),
        transition: regStats(byRegime.transition)
      },
      expectancy: avg,
      sharpe: 0,
      sortino: 0
    };
    if (window.TXCalc && TXCalc.backtestMetrics && res.length) {
      try {
        var costR = opts.costR != null ? +opts.costR : 0.08;
        var netRes = TXCalc.applyTradeCosts ? TXCalc.applyTradeCosts(res, costR) : res;
        var m = TXCalc.backtestMetrics(netRes);
        base.sharpe = m.sharpe;
        base.sortino = m.sortino;
        base.expectancy = m.expectancy;
        base.pf = m.profitFactor;
        base.wr = m.winRate;
        base.maxDD = m.maxDD;
        base.maxDDIsR = true;
        base.costR = costR;
        base.grossAvg = avg;
        base.netAvg = m.expectancy;
        base.noteCosts = TRf(
          'متریک‌ها پس از کسر تقریبی هزینه ' + costR + 'R به‌ازای هر معامله (کارمزد+لغزش).',
          'Metrics after approx ' + costR + 'R cost haircut per trade (fees+slippage).'
        );
      } catch (e) {}
    }
    return base;
  }

  /* ---------- لاگ نتایج واقعی و یادگیری ---------- */
  function loadLog() {
    try { return JSON.parse(localStorage.getItem(KEY_LOG) || '[]'); } catch (e) { return []; }
  }
  function saveLog(arr) {
    try { localStorage.setItem(KEY_LOG, JSON.stringify(arr.slice(-200))); } catch (e) {}
  }
  function logTrade(entry) {
    var arr = loadLog();
    arr.push(Object.assign({ ts: Date.now() }, entry));
    saveLog(arr);
    return arr;
  }
  function performanceSummary() {
    var arr = loadLog().filter(function (x) { return x.result != null; });
    if (!arr.length) return { n: 0, wr: 0, avg: 0, byGrade: {} };
    var wins = arr.filter(function (x) { return +x.result > 0; });
    var byGrade = {};
    arr.forEach(function (x) {
      var g = x.grade || '?';
      if (!byGrade[g]) byGrade[g] = { n: 0, w: 0 };
      byGrade[g].n++;
      if (+x.result > 0) byGrade[g].w++;
    });
    return {
      n: arr.length,
      wr: wins.length / arr.length * 100,
      avg: arr.reduce(function (a, x) { return a + (+x.result || 0); }, 0) / arr.length,
      byGrade: byGrade
    };
  }

  /* ---------- API keys (آماده‌سازی اتصال صرافی در آینده) ---------- */
  function loadApiKeys() { return {}; }
  function saveApiKeys() { /* intentionally disabled — keys must not live in the browser */ }
  function apiStatus() {
    return {
      binance: false,
      bybit: false,
      enabled: false,
      note: TRf('کلید API در کلاینت ذخیره نمی‌شود؛ نیاز به سرور امن', 'API keys are not stored on the client; secure server required')
    };
  }

  /* ---------- ارزیابی کامل یک سیگنال ---------- */
  function evaluateSignal(R, src, ev, schools) {
    var dataVal = validateBars(R, src);
    var contra = contradictionCheck(ev && ev.plan ? { bias: ev.dir, s: (ev.total || 0) * 5, RS: null } : null, schools);
    // richer contra if TX.bars available on last state — optional
    var q = qualityScore(ev, dataVal, contra, schools);
    return { data: dataVal, contra: contra, quality: q };
  }

  /* ---------- رندر کارت کیفیت ---------- */
  function renderQualityCard(pack) {
    if (!pack || !pack.quality) return '';
    var q = pack.quality, d = pack.data, c = pack.contra;
    var col = q.score >= 75 ? '#4ADE80' : q.score >= 60 ? '#FBBF24' : '#FB7185';
    var gateTxt = q.gate
      ? TRf('✅ تأیید کیفیت — ارائه سیگنال مجاز', '✅ Quality gate passed — signal allowed')
      : TRf('⛔ دروازه کیفیت رد شد — سیگنال سرکوب یا با احتیاط شدید', '⛔ Quality gate failed — suppress or extreme caution');
    var h = '<div class="c"><h2>🛡️ ' + TRf('کنترل کیفیت سیگنال', 'Signal quality control') + '</h2>';
    h += '<div class="statrow"><div class="stat"><span>' + TRf('امتیاز کیفیت', 'Quality score') + '</span><b style="color:' + col + '">' + q.score + '</b></div>';
    h += '<div class="stat"><span>' + TRf('داده', 'Data') + '</span><b>' + (d ? d.score : '—') + '</b></div>';
    h += '<div class="stat"><span>' + TRf('سازگاری', 'Consistency') + '</span><b>' + (c ? c.score : '—') + '</b></div></div>';
    h += '<div class="mu" style="margin-top:8px">' + gateTxt + '</div>';
    if (q.reasons && q.reasons.length) {
      h += '<div class="mu" style="margin-top:6px">' + q.reasons.map(function (r) { return '· ' + r; }).join('<br>') + '</div>';
    }
    if (c && c.items && c.items.length) {
      h += c.items.map(function (x) { return '<div class="warn-box">' + x + '</div>'; }).join('');
    }
    if (d && d.issues && d.issues.length) {
      h += '<div class="mu" style="margin-top:6px">' + TRf('مسائل داده:', 'Data issues:') + ' ' + d.issues.join(' · ') + '</div>';
    }
    h += '</div>';
    return h;
  }

  function renderBacktestCard(bt) {
    if (!bt || !bt.n) return '<div class="c lite"><div class="mu">' + TRf('در این بازه سیگنال درجه A/B برای بک‌تست نبود.', 'No A/B signals in this window for backtest.') + '</div></div>';
    var h = '<div class="c"><h2>📊 ' + TRf('بک‌تست پیشرفته', 'Advanced backtest') + '</h2>';
    h += '<div class="statrow">';
    h += '<div class="stat"><span>' + TRf('معاملات', 'Trades') + '</span><b>' + bt.n + '</b></div>';
    h += '<div class="stat"><span>' + TRf('نرخ برد', 'Win rate') + '</span><b>' + bt.wr.toFixed(0) + '%</b></div>';
    h += '<div class="stat"><span>Profit Factor</span><b class="' + (bt.pf >= 1.3 ? 'G' : bt.pf >= 1 ? 'Y' : 'R') + '">' + (bt.pf > 20 ? '∞' : bt.pf.toFixed(2)) + '</b></div>';
    h += '</div><div class="statrow" style="margin-top:8px">';
    h += '<div class="stat"><span>Max DD</span><b class="R">' + bt.maxDD.toFixed(1) + '%</b></div>';
    h += '<div class="stat"><span>' + TRf('میانگین R', 'Avg R') + '</span><b class="' + (bt.avg >= 0 ? 'G' : 'R') + '">' + (bt.avg >= 0 ? '+' : '') + bt.avg.toFixed(2) + '</b></div>';
    h += '<div class="stat"><span>' + TRf('نمونه', 'Sample') + '</span><b>' + (bt.n < 10 ? TRf('کم', 'Low') : TRf('قابل قبول', 'OK')) + '</b></div>';
    h += '</div>';
    if (bt.sharpe != null || bt.expectancy != null) {
      h += '<div class="statrow" style="margin-top:8px">';
      h += '<div class="stat"><span>Expectancy</span><b>' + (bt.expectancy != null ? bt.expectancy.toFixed(3) : '—') + '</b></div>';
      h += '<div class="stat"><span>Sharpe*</span><b>' + (bt.sharpe != null ? bt.sharpe.toFixed(2) : '—') + '</b></div>';
      h += '<div class="stat"><span>Sortino*</span><b>' + (bt.sortino != null ? bt.sortino.toFixed(2) : '—') + '</b></div>';
      h += '</div><div class="mu">* ' + TRf('روی سری R بدون نرخ بدون‌ریسک؛ نمونه کوچک تعبیر آماری محدود دارد.', 'On R-series without risk-free rate; small samples have limited statistical meaning.') + '</div>';
    }

    if (bt.regimes) {
      h += '<div class="mu" style="margin-top:10px;font-weight:700">' + TRf('عملکرد بر اساس رژیم بازار', 'Performance by market regime') + '</div>';
      ['trend', 'range', 'volatile', 'transition'].forEach(function (k) {
        var r = bt.regimes[k];
        if (!r || !r.n) return;
        var label = { trend: TRf('روندی', 'Trend'), range: TRf('رنج', 'Range'), volatile: TRf('پرنوسان', 'Volatile'), transition: TRf('گذار', 'Transition') }[k];
        h += '<div class="sg"><span>' + label + ' (' + r.n + ')</span><b>WR ' + r.wr.toFixed(0) + '% · R ' + (r.avg >= 0 ? '+' : '') + r.avg.toFixed(2) + '</b></div>';
      });
    }
    h += '<div class="mu" style="margin-top:8px">' + TRf('بدون کارمزد و لغزش؛ نمونه تاریخی کوچک است و ضمانت آینده نیست.', 'No fees/slippage; small historical sample — not a guarantee of future results.') + '</div></div>';
    return h;
  }

  /* ---------- UI تنظیمات API و هشدار ---------- */
  function buildSettingsHTML() {
    var proxy = '';
    try { proxy = (window.getDataProxy && getDataProxy()) || localStorage.getItem('td_proxy_base') || ''; } catch (e) {}
    return '<div class="c"><h2>🔌 ' + TRf('اتصال API صرافی', 'Exchange API connection') + '</h2>' +
      '<div class="mu">' + TRf('کلید API صرافی در مرورگر ذخیره نمی‌شود. سفارش واقعی غیرفعال است. مجوز برداشت هرگز درخواست نمی‌شود.', 'Exchange API keys are not stored in the browser. Live orders are disabled. Withdrawal permission is never requested.') + '</div>' +
      '<div class="warn-box" style="margin-top:10px">' + TRf('وضعیت سفارش واقعی: غیرفعال — نیاز به Worker امن سرور.', 'Live order status: disabled — requires secure server Worker.') + '</div></div>' +
      '<div class="c"><h2>🛰 ' + TRf('پروکسی داده فقط‌خواندنی (اختیاری)', 'Optional read-only data proxy') + '</h2>' +
      '<div class="mu">' + TRf('اگر Worker فقط‌خواندنی (worker/readonly-proxy.js) را deploy کرده‌اید، آدرس پایه را وارد کنید. در غیر این صورت خالی بگذارید؛ برنامه مستقیم به منابع عمومی وصل می‌شود.', 'If you deployed the read-only Worker (worker/readonly-proxy.js), enter its base URL. Leave empty to use public sources directly.') + '</div>' +
      '<label style="margin-top:8px">Proxy base URL</label>' +
      '<input id="tdProxyUrl" dir="ltr" placeholder="https://td-readonly-proxy.example.workers.dev" value="' + String(proxy).replace(/"/g, '') + '">' +
      '<button type="button" class="s" id="tdProxySave" style="margin-top:8px">' + TRf('ذخیره پروکسی', 'Save proxy') + '</button>' +
      '<button type="button" class="s" id="tdProxyClear" style="margin-top:8px">' + TRf('پاک کردن', 'Clear') + '</button>' +
      '<div id="tdProxyMsg" class="mu" style="margin-top:6px"></div></div>' +
      '<div class="c"><h2>🔔 ' + TRf('هشدارهای هوشمند', 'Smart alerts') + '</h2>' +
      '<div class="chk-row"><input type="checkbox" id="alGradeA" checked><span class="mu" style="color:var(--tx);font-weight:700">' + TRf('هشدار فقط Grade A', 'Alert only on Grade A') + '</span></div>' +
      '<div class="chk-row"><input type="checkbox" id="alQuality" checked><span class="mu" style="color:var(--tx);font-weight:700">' + TRf('هشدار فقط با عبور از دروازه کیفیت', 'Alert only if quality gate passes') + '</span></div>' +
      '<div class="chk-row"><input type="checkbox" id="alNews"><span class="mu" style="color:var(--tx);font-weight:700">' + TRf('هشدار نزدیک خبر High', 'Alert near high-impact news') + '</span></div>' +
      '<div class="mu" style="margin-top:8px">' + TRf('هشدارها از Notification مرورگر استفاده می‌کنند (در صورت اجازه).', 'Alerts use browser notifications when permitted.') + '</div></div>';
  }

  function wireSettings() {
    var save = document.getElementById('tdProxySave');
    var clear = document.getElementById('tdProxyClear');
    var input = document.getElementById('tdProxyUrl');
    var msg = document.getElementById('tdProxyMsg');
    if (save && input) {
      save.onclick = function () {
        if (!window.setDataProxy) { if (msg) msg.textContent = 'setDataProxy unavailable'; return; }
        var r = setDataProxy(input.value);
        if (msg) msg.textContent = r.ok ? TRf('ذخیره شد. در درخواست بعدی کندل اعمال می‌شود.', 'Saved. Applies on next candle fetch.') : (r.error || 'error');
      };
    }
    if (clear && input) {
      clear.onclick = function () {
        if (window.setDataProxy) setDataProxy('');
        input.value = '';
        if (msg) msg.textContent = TRf('پروکسی پاک شد.', 'Proxy cleared.');
      };
    }
  }

  function maybeNotify(title, body) {
    try {
      if (!('Notification' in window)) return;
      if (Notification.permission === 'granted') new Notification(title, { body: body, icon: 'icons/icon-192.png' });
      else if (Notification.permission !== 'denied') Notification.requestPermission();
    } catch (e) {}
  }

  /**
   * Walk-Forward ساده بدون look-ahead:
   * - پنجره‌های غلتان in-sample برای تولید سیگنال فقط از گذشته
   * - ارزیابی روی بلوک بعدی (out-of-sample)
   * خروجی: آمار IS و OOS جدا + نسبت پایداری
   */
  function walkForward(R, opts) {
    opts = opts || {};
    var isLen = Math.max(80, opts.isLen || 120);
    var oosLen = Math.max(20, opts.oosLen || 40);
    var step = Math.max(10, opts.step || oosLen);
    var minBars = isLen + oosLen + 5;
    if (!R || R.length < minBars) {
      return { ok: false, error: 'INSUFFICIENT_BARS', n: R ? R.length : 0, need: minBars };
    }
    if (!window.TXMaster || !TXMaster.ensemble) {
      return { ok: false, error: 'NO_ENSEMBLE' };
    }

    var folds = [];
    var start = isLen;
    while (start + oosLen <= R.length) {
      var isEnd = start;
      var oosEnd = Math.min(R.length, start + oosLen);
      var isRets = [], oosRets = [];
      /* In-sample: سیگنال فقط با slice تا i (بدون آینده) */
      var i = Math.max(80, isEnd - isLen);
      while (i < isEnd - 2) {
        var sliceIS = R.slice(0, i + 1);
        var evIS = TXMaster.ensemble(sliceIS, {});
        if (evIS && evIS.plan && (evIS.grade === 'A' || evIS.grade === 'B') && evIS.dir) {
          var outIS = simTrade(R, i, evIS, 24);
          if (outIS != null) isRets.push(outIS);
          i += 4;
        } else i++;
      }
      /* Out-of-sample: همان منطق، فقط روی بلوک بعدی */
      i = isEnd;
      while (i < oosEnd - 2) {
        var sliceOOS = R.slice(0, i + 1);
        var evOOS = TXMaster.ensemble(sliceOOS, {});
        if (evOOS && evOOS.plan && (evOOS.grade === 'A' || evOOS.grade === 'B') && evOOS.dir) {
          var outOOS = simTrade(R, i, evOOS, 24);
          if (outOOS != null) oosRets.push(outOOS);
          i += 4;
        } else i++;
      }
      folds.push({
        isEnd: isEnd,
        oosEnd: oosEnd,
        is: summarizeRets(isRets),
        oos: summarizeRets(oosRets)
      });
      start += step;
    }

    var allIS = [], allOOS = [];
    folds.forEach(function (f) {
      if (f.is.rets) allIS = allIS.concat(f.is.rets);
      if (f.oos.rets) allOOS = allOOS.concat(f.oos.rets);
    });
    var sumIS = summarizeRets(allIS);
    var sumOOS = summarizeRets(allOOS);
    var stability = (sumIS.avg !== 0 && sumOOS.n)
      ? clamp(sumOOS.avg / Math.abs(sumIS.avg || 1e-9), -2, 2)
      : 0;

    return {
      ok: true,
      folds: folds.length,
      is: sumIS,
      oos: sumOOS,
      stability: stability,
      note: TRf(
        'Walk-Forward بدون نگاه به آینده؛ OOS جدا از IS. پایداری نزدیک ۱ یعنی رفتار مشابه داخل/خارج نمونه.',
        'Walk-Forward without look-ahead; OOS separate from IS. Stability near 1 means similar in/out sample behavior.'
      )
    };
  }

  function simTrade(R, i, ev, maxBars) {
    var p = ev.plan, d = ev.dir, entry = R[i][3];
    maxBars = maxBars || 24;
    var j, out = null;
    for (j = i + 1; j < Math.min(R.length, i + maxBars); j++) {
      var hit1 = d > 0 ? R[j][1] >= p.t1 : R[j][2] <= p.t1;
      var hit2 = d > 0 ? R[j][1] >= p.t2 : R[j][2] <= p.t2;
      var hitS = d > 0 ? R[j][2] <= p.sl : R[j][1] >= p.sl;
      if (hitS) { out = -1; break; }
      if (hit2) { out = 2.5; break; }
      if (hit1) { out = 1.5; break; }
    }
    if (out === null) {
      j = Math.min(R.length - 1, i + maxBars - 1);
      out = clamp(d * (R[j][3] - entry) / Math.max(p.dist, 1e-9), -1.2, 2.0);
    }
    return out;
  }

  function summarizeRets(arr) {
    if (!arr || !arr.length) return { n: 0, wr: 0, avg: 0, pf: 0, rets: [] };
    var wins = arr.filter(function (x) { return x > 0; });
    var losses = arr.filter(function (x) { return x <= 0; });
    var sumW = wins.reduce(function (a, x) { return a + x; }, 0);
    var sumL = Math.abs(losses.reduce(function (a, x) { return a + x; }, 0));
    return {
      n: arr.length,
      wr: wins.length / arr.length * 100,
      avg: arr.reduce(function (a, x) { return a + x; }, 0) / arr.length,
      pf: sumL > 0 ? sumW / sumL : (sumW > 0 ? 99 : 0),
      rets: arr.slice()
    };
  }

  /** تقسیم ساده 70/30 برای Out-of-Sample یک‌باره */
  function outOfSample(R, opts) {
    opts = opts || {};
    if (!R || R.length < 150) return { ok: false, error: 'INSUFFICIENT_BARS' };
    var split = Math.floor(R.length * (opts.ratio || 0.7));
    var isPart = R.slice(0, split);
    var oosPart = R; /* سیگنال فقط با گذشته؛ ارزیابی از split به بعد */
    var isRes = advancedBacktest(isPart, opts);
    /* OOS: ensemble فقط تا i، i از split */
    var oosRets = [];
    if (window.TXMaster && TXMaster.ensemble) {
      var i = Math.max(split, 100);
      while (i < R.length - 2) {
        var slice = R.slice(0, i + 1);
        var ev = TXMaster.ensemble(slice, {});
        if (ev && ev.plan && (ev.grade === 'A' || ev.grade === 'B') && ev.dir) {
          var out = simTrade(R, i, ev, 30);
          if (out != null) oosRets.push(out);
          i += 5;
        } else i++;
      }
    }
    var oosSum = summarizeRets(oosRets);
    return {
      ok: true,
      split: split,
      is: isRes,
      oos: oosSum,
      note: TRf('OOS فقط با دادهٔ پس از نقطهٔ تقسیم؛ بدون نشت آینده.', 'OOS uses only post-split bars; no future leakage.')
    };
  }

  function renderWalkForwardCard(wf) {
    if (!wf || !wf.ok) {
      return '<div class="c"><h2>Walk-Forward</h2><div class="warn-box">' +
        (wf && wf.error === 'INSUFFICIENT_BARS'
          ? TRf('کندل کافی نیست (حداقل ' + (wf.need || 160) + ')', 'Not enough bars (need ≥' + (wf.need || 160) + ')')
          : TRf('اجرای Walk-Forward ممکن نشد', 'Walk-Forward could not run')) +
        '</div></div>';
    }
    function row(label, s) {
      if (!s || !s.n) return '<div class="sg"><span>' + label + '</span><b class="mu">—</b></div>';
      return '<div class="sg"><span>' + label + '</span><b>' + s.n + ' trades · WR ' + s.wr.toFixed(0) + '% · AvgR ' + s.avg.toFixed(2) + ' · PF ' + (s.pf > 20 ? '∞' : s.pf.toFixed(2)) + '</b></div>';
    }
    return '<div class="c"><h2>📐 Walk-Forward / OOS</h2>' +
      '<div class="mu">' + (wf.note || '') + '</div>' +
      row(TRf('داخل نمونه (IS)', 'In-sample (IS)'), wf.is) +
      row(TRf('خارج نمونه (OOS)', 'Out-of-sample (OOS)'), wf.oos) +
      '<div class="sg"><span>' + TRf('پایداری OOS/IS', 'OOS/IS stability') + '</span><b class="' +
        (wf.stability >= 0.5 ? 'G' : wf.stability >= 0 ? 'Y' : 'R') + '">' + (wf.stability != null ? wf.stability.toFixed(2) : '—') + '</b></div>' +
      '<div class="mu">' + TRf('تعداد فولدها: ', 'Folds: ') + (wf.folds || 0) + '</div>' +
      '<div class="warn-box">' + TRf('این نتایج تاریخی است و سود آینده را تضمین نمی‌کند.', 'Historical results; does not guarantee future profit.') + '</div></div>';
  }

  window.TXQuality = {
    validateBars: validateBars,
    contradictionCheck: contradictionCheck,
    qualityScore: qualityScore,
    advancedBacktest: advancedBacktest,
    walkForward: walkForward,
    outOfSample: outOfSample,
    evaluateSignal: evaluateSignal,
    renderQualityCard: renderQualityCard,
    renderBacktestCard: renderBacktestCard,
    renderWalkForwardCard: renderWalkForwardCard,
    logTrade: logTrade,
    performanceSummary: performanceSummary,
    loadApiKeys: loadApiKeys,
    saveApiKeys: saveApiKeys,
    apiStatus: apiStatus,
    buildSettingsHTML: buildSettingsHTML,
    wireSettings: wireSettings,
    maybeNotify: maybeNotify
  };
})();

