/* AI Trading Pro — multi-timeframe confluence & decision gate
   Rule-based engine; not a predictive AI model and not a probability of profit. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var busy = false;
  var PRESETS = {
    core: ['BTCUSDT','ETHUSDT'],
    large: ['BTCUSDT','ETHUSDT','BNBUSDT','SOLUSDT','XRPUSDT','ADAUSDT','DOGEUSDT','TRXUSDT','LINKUSDT','AVAXUSDT'],
    extended: ['BTCUSDT','ETHUSDT','BNBUSDT','SOLUSDT','XRPUSDT','ADAUSDT','DOGEUSDT','TRXUSDT','LINKUSDT','AVAXUSDT','TONUSDT','DOTUSDT','LTCUSDT','BCHUSDT','UNIUSDT','NEARUSDT','APTUSDT','ATOMUSDT','ETCUSDT','FILUSDT']
  };
  function tr(fa, en) { return window.TR ? TR(fa, en) : fa; }
  function num(id, fallback) {
    var v = +(($(id) && $(id).value) || fallback);
    return isFinite(v) ? v : fallback;
  }
  function safe(s) { return String(s).replace(/[&<>"']/g, function (c) { return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]); }); }
  function fmt(v) { return isFinite(v) ? (+v).toLocaleString('en-US', {maximumFractionDigits: 6}) : '—'; }
  function build() {
    var root = $('proDecisionRoot');
    if (!root || root.dataset.ready) return;
    root.dataset.ready = '1';
    root.innerHTML =
      '<div class="c ai-card"><h2>🧠 ' + tr('تأیید چندتایم‌فریمی (۵م تا ۱ر)','Multi-timeframe confirmation (5m–1d)') + '</h2>' +
      '<div class="mu">' + tr('تأیید مستقل ۵ دقیقه، ۱۵ دقیقه، ۱ ساعت، ۴ ساعت و روزانه. فقط هم‌جهتی اکثریت (≥۶۰٪) به‌همراه حداقل دو تایم‌فریم قوی اجازه ساخت پلان می‌دهد؛ امتیاز هم‌جهتی احتمال برد نیست.','Independent 5m, 15m, 1h, 4h and 1d checks. A plan is created only on ≥60% directional majority with at least two strong timeframes; confluence is not a win probability.') + '</div>' +
      '<label style="margin-top:10px">' + tr('نمادها برای اسکن (حداکثر ۱۰ نماد در هر اجرا)','Symbols to scan (max 10 per run)') + '</label>' +
      '<textarea id="proSymbols" dir="ltr" style="height:76px">BTCUSDT,ETHUSDT</textarea>' +
      '<div class="chips"><button type="button" class="chip" data-proset="core">BTC + ETH</button><button type="button" class="chip" data-proset="large">Top 10</button><button type="button" class="chip" data-proset="extended">Extended</button></div>' +
      '<div class="g2"><div><label>' + tr('نوع بازار','Market type') + '</label><select id="proMarket"><option value="both">Spot + Futures</option><option value="spot">Spot only</option><option value="fut">Futures only</option></select></div>' +
      '<div><label>' + tr('حداقل امتیاز هر تایم‌فریم','Minimum score per timeframe') + '</label><select id="proThreshold"><option value="3">3 / 10</option><option value="4" selected>4 / 10</option><option value="5">5 / 10</option></select></div>' +
      '<div><label>' + tr('موجودی (USDT)','Balance (USDT)') + '</label><input id="proBalance" type="number" min="1" step="any" value="1000"></div>' +
      '<div><label>' + tr('ریسک هر معامله ٪','Risk per trade %') + '</label><input id="proRisk" type="number" min="0.1" max="1" step="0.1" value="0.5"></div>' +
      '<div><label>' + tr('حداکثر اهرم','Max leverage') + '</label><input id="proLev" type="number" min="1" max="5" step="1" value="3"></div>' +
      '<div><label>' + tr('حداکثر نماد در هر اجرا','Symbols per run') + '</label><select id="proLimit"><option>2</option><option>5</option><option selected>10</option></select></div></div>' +
      '<button type="button" class="g" id="proRun">🔎 ' + tr('اسکن هم‌زمان چند تایم‌فریم','Run multi-timeframe scan') + '</button>' +
      '<div id="proStatus" class="mu" style="margin-top:8px"></div></div><div id="proResults"></div>' +
      '<div class="c"><h2>🛡️ ' + tr('قواعد تصمیم‌گیری و محدودیت‌ها','Decision rules & limitations') + '</h2>' +
      '<div class="sg"><span>' + tr('هم‌جهتی ۵م / ۱۵م / ۱س / ۴س / ۱ر','5m / 15m / 1h / 4h / 1d alignment') + '</span><b>≥60% majority</b></div>' +
      '<div class="sg"><span>' + tr('تعارض جهت یا امتیاز ضعیف','Conflicting direction or weak score') + '</span><b class="Y">WAIT</b></div>' +
      '<div class="sg"><span>' + tr('ریسک پایه محافظه‌کارانه','Conservative default risk') + '</span><b>0.5%</b></div>' +
      '<div class="sg"><span>' + tr('سفارش واقعی صرافی','Live exchange orders') + '</span><b class="R">' + tr('غیرفعال','Disabled') + '</b></div>' +
      '<div class="warn-box">' + tr('این نسخه از داده کندل و موتور قوانین موجود استفاده می‌کند. داده آنچین، نقشه لیکوییدیشن، اخبار لحظه‌ای جامع و اجرای واقعی سفارش هنوز به ارائه‌دهنده داده/سرور امن نیاز دارند؛ این موارد شبیه‌سازی یا وانمود نشده‌اند.','This build uses existing candle data and rule engines. On-chain feeds, liquidation maps, comprehensive live news and live order execution still require data providers/a secure backend; they are not simulated or misrepresented.') + '</div></div>';
    [].forEach.call(root.querySelectorAll('[data-proset]'), function (b) {
      b.addEventListener('click', function () { $('proSymbols').value = PRESETS[b.dataset.proset].join(','); });
    });
    $('proRun').addEventListener('click', runScan);
  }
  function analyzeOne(sym, threshold, market, balance, risk, lev) {
    /* Full stack requested: 5m, 15m, 1h, 4h, 1d — require majority directional agreement + score gate */
    var tfs = ['5m', '15m', '1h', '4h', '1d'];
    return Promise.all(tfs.map(function (tf) {
      if (!window.TX || !TX.analyze) return Promise.reject(new Error('TX not ready'));
      return TX.analyze(sym, tf).then(function (r) {
        if (!r || !r.an) throw new Error('No analysis');
        return { tf: tf, result: r, an: r.an };
      }).catch(function () {
        return { tf: tf, result: null, an: { bias: 0, s: 0, calBlock: false, P: 0, A: 0, conf: 0 } };
      });
    })).then(function (items) {
      var mtf = null;
      if (window.TXMtfConfluence && TXMtfConfluence.evaluate) {
        mtf = TXMtfConfluence.evaluate(items.map(function (x) {
          return { tf: x.tf, bias: (x.an && x.an.bias) || 0, score: (x.an && x.an.s) || 0, calBlock: !!(x.an && x.an.calBlock) };
        }), { threshold: threshold, market: market, minStrong: 2, minWeightRatio: 0.55 });
      }
      var up = 0, dn = 0, strongUp = 0, strongDn = 0;
      items.forEach(function (x) {
        var d = x.an.bias || 0, sc = Math.abs(x.an.s || 0);
        if (d > 0) { up++; if (sc >= threshold) strongUp++; }
        else if (d < 0) { dn++; if (sc >= threshold) strongDn++; }
      });
      var need = Math.ceil(items.length * 0.6);
      var dir, allowed, newsBlocked, strong;
      if (mtf) {
        dir = mtf.dir;
        allowed = mtf.allowed;
        newsBlocked = mtf.newsBlocked;
        strong = dir > 0 ? mtf.strongUp >= 2 : dir < 0 ? mtf.strongDn >= 2 : false;
        strongUp = mtf.strongUp;
        strongDn = mtf.strongDn;
      } else {
        dir = 0;
        if (up >= need && up > dn) dir = 1;
        else if (dn >= need && dn > up) dir = -1;
        strong = dir > 0 ? strongUp >= 2 : dir < 0 ? strongDn >= 2 : false;
        newsBlocked = items.some(function (x) { return !!x.an.calBlock; });
        allowed = !!dir && strong && !newsBlocked && !(market === 'spot' && dir < 0);
      }
      var ref = items.filter(function (x) { return x.tf === '1h' && x.an && x.an.P; })[0]
        || items.filter(function (x) { return x.an && x.an.P; })[0];
      var last = ref ? ref.an : { P: 0, A: 0 };
      var plan = null;
      if (allowed && market !== 'spot' && window.TX && TX.planFrom) {
        plan = TX.planFrom(last, dir, true, balance, risk / 100, lev);
      } else if (allowed && dir > 0 && market !== 'fut' && window.TX && TX.planFrom) {
        plan = TX.planFrom(last, 1, false, balance, risk / 100, lev);
      }
      return {
        sym: sym, items: items, dir: dir, allowed: allowed,
        newsBlocked: newsBlocked, plan: plan, market: market,
        votes: { up: up, dn: dn, need: need, strongUp: strongUp, strongDn: strongDn },
        mtf: mtf
      };
    });
  }
  function card(x) {
    var rows = x.items.map(function (it) {
      var a = it.an, d = a.bias;
      return '<div class="sg"><span><b>' + it.tf + '</b> · ' + (d > 0 ? '<span class="G">LONG bias</span>' : d < 0 ? '<span class="R">SHORT bias</span>' : '<span class="Y">Neutral</span>') + '</span><b>' + (a.s != null ? a.s.toFixed(1) : '—') + ' / 10 · ' + (a.conf != null ? a.conf : '—') + '%</b></div>';
    }).join('');
    var voteLine = x.votes
      ? '<div class="mu">Votes L/S: ' + x.votes.up + '/' + x.votes.dn + ' · need ≥' + x.votes.need + ' · strong: ' + (x.dir > 0 ? x.votes.strongUp : x.votes.strongDn) +
        (x.mtf ? ' · weight ratio ' + (x.mtf.ratio * 100).toFixed(0) + '%' + (x.mtf.htfAligned ? ' · HTF✓' : ' · HTF?') : '') + '</div>'
      : '';
    var h = '<div class="c"><div class="sg"><b>' + safe(x.sym) + '</b><b class="' + (x.allowed ? (x.dir > 0 ? 'G' : 'R') : 'Y') + '">' +
      (x.allowed ? (x.dir > 0 ? 'LONG confirmed' : 'SHORT confirmed') : 'WAIT · no entry') + '</b></div>' + voteLine + rows;
    if (x.newsBlocked) h += '<div class="warn-box">News blackout detected — no entry plan.</div>';
    if (x.allowed && x.plan) {
      var p = x.plan, fut = (x.market !== 'spot');
      var px = (x.items.filter(function (i) { return i.tf === '1h' && i.an && i.an.P; })[0] || x.items[0] || {}).an || {};
      h += '<table><tr><td>Entry reference</td><td>' + fmt(px.P) + '</td></tr><tr><td>Stop loss</td><td>' + fmt(p.sl) + '</td></tr>' +
        '<tr><td>TP1 / TP2 / TP3</td><td>' + (p.t ? p.t.map(fmt).join(' / ') : '—') + '</td></tr>' +
        '<tr><td>Position notional</td><td>' + fmt(p.nt) + ' USDT</td></tr>' +
        '<tr><td>Risk to SL (estimated)</td><td>' + fmt(p.loss) + ' USDT</td></tr>' +
        (fut ? '<tr><td>Leverage / liquidation estimate</td><td>' + p.lev + 'x / ' + fmt(p.liq) + '</td></tr>' : '') + '</table>';
      (p.warn || []).forEach(function (w) { h += '<div class="warn-box">⚠️ ' + safe(w) + '</div>'; });
      h += '<div class="mu">Plan is indicative; recheck spread, slippage, fees and order-book depth before execution. Confluence score ≠ win probability.</div>';
    } else {
      h += '<div class="warn-box">No trade plan: need majority TF alignment (≥60%), at least 2 strong scores, and no high-impact news blackout. Spot never emits borrow-short.</div>';
    }
    return h + '</div>';
  }
  function runScan() {
    if (busy) return;
    var syms = ($('proSymbols').value || '').toUpperCase().split(/[,\s;]+/).map(function(s){return s.trim();}).filter(Boolean);
    syms = syms.filter(function(s,i,a){return /^[A-Z0-9]{3,20}USDT$/.test(s) && a.indexOf(s)===i;}).slice(0, Math.max(1, Math.min(10, num('proLimit',10))));
    if (!syms.length) { $('proStatus').textContent = 'Enter valid USDT symbols, e.g. BTCUSDT,ETHUSDT.'; return; }
    var threshold = num('proThreshold',4), market = $('proMarket').value;
    var balance = Math.max(0, num('proBalance',1000)), risk = Math.max(0.1, Math.min(1, num('proRisk',0.5))), lev = Math.max(1, Math.min(5, num('proLev',3)));
    busy = true; $('proRun').disabled = true; $('proResults').innerHTML = '';
    var results = [], index = 0;
    function next() {
      if (index >= syms.length) {
        $('proResults').innerHTML = results.map(card).join('');
        $('proStatus').textContent = 'Completed ' + results.length + ' / ' + syms.length + ' · ' + new Date().toLocaleTimeString();
        busy = false; $('proRun').disabled = false; return;
      }
      var sym = syms[index++];
      $('proStatus').textContent = 'Analyzing ' + sym + ' · ' + index + '/' + syms.length + ' (5m / 15m / 1h / 4h / 1d)…';
      analyzeOne(sym, threshold, market, balance, risk, lev).then(function(r){results.push(r);}).catch(function(){
        results.push({sym:sym,items:[],dir:0,allowed:false,newsBlocked:false,plan:null,market:market});
        results[results.length-1].items = [];
      }).then(next);
    }
    next();
  }
  document.addEventListener('DOMContentLoaded', build);
  /** اجرای موتور چندتایم‌فریم برای همان نماد تب ارشد (بدون فرم جداگانه) */
  function runFor(sym, balance, riskPct) {
    build();
    if ($('proSymbols')) $('proSymbols').value = String(sym || '').toUpperCase();
    if ($('proLimit')) $('proLimit').value = '2';
    if ($('proBalance') && balance > 0) $('proBalance').value = balance;
    if ($('proRisk') && riskPct > 0) $('proRisk').value = Math.min(1, riskPct);
    runScan();
  }
  window.TXProDecision = { run: runScan, runFor: runFor };
})();