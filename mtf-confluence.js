/* mtf-confluence.js — هم‌جهتی وزن‌دار چندتایم‌فریم (خالص، بدون DOM)
   وزن بالاتر = تایم‌فریم بالاتر. خروجی gate برای جلوگیری از ورود ضعیف. */
(function (root) {
  'use strict';

  /** وزن‌های پیش‌فرض: 1d غالب، 5m کم‌اثر */
  var DEFAULT_WEIGHTS = {
    '5m': 0.8,
    '15m': 1.0,
    '1h': 1.4,
    '4h': 1.8,
    '1d': 2.2
  };

  /**
   * items: [{ tf, bias, score, conf?, calBlock? }]
   * bias: -1|0|1, score: قدر مطلق قدرت تکنیکال (مثلاً 0..10)
   */
  function evaluate(items, opts) {
    opts = opts || {};
    var weights = opts.weights || DEFAULT_WEIGHTS;
    var threshold = opts.threshold != null ? +opts.threshold : 4;
    var minStrong = opts.minStrong != null ? +opts.minStrong : 2;
    var minWeightRatio = opts.minWeightRatio != null ? +opts.minWeightRatio : 0.55;
    var allowSpotShort = !!opts.allowSpotShort;
    var market = opts.market || 'both';

    var wUp = 0, wDn = 0, wFlat = 0, wTotal = 0;
    var strongUp = 0, strongDn = 0;
    var newsBlocked = false;
    var detail = [];

    (items || []).forEach(function (it) {
      var tf = it.tf || '1h';
      var w = weights[tf] != null ? weights[tf] : 1;
      var bias = it.bias === -1 || it.bias === 1 ? it.bias : (it.an && it.an.bias) || 0;
      var score = it.score != null ? Math.abs(it.score) : Math.abs((it.an && it.an.s) || 0);
      var cal = it.calBlock != null ? it.calBlock : !!(it.an && it.an.calBlock);
      if (cal) newsBlocked = true;
      wTotal += w;
      if (bias > 0) {
        wUp += w;
        if (score >= threshold) strongUp++;
      } else if (bias < 0) {
        wDn += w;
        if (score >= threshold) strongDn++;
      } else {
        wFlat += w;
      }
      detail.push({ tf: tf, w: w, bias: bias, score: score, strong: score >= threshold });
    });

    var dir = 0;
    if (wTotal > 0) {
      if (wUp / wTotal >= minWeightRatio && wUp > wDn) dir = 1;
      else if (wDn / wTotal >= minWeightRatio && wDn > wUp) dir = -1;
    }

    var strong = dir > 0 ? strongUp >= minStrong : dir < 0 ? strongDn >= minStrong : false;
    var htfAligned = false;
    if (dir) {
      var htf = detail.filter(function (d) { return d.tf === '4h' || d.tf === '1d'; });
      if (htf.length) {
        htfAligned = htf.every(function (d) { return d.bias === 0 || d.bias === dir; }) &&
          htf.some(function (d) { return d.bias === dir; });
      }
    }

    var blockedSpotShort = market === 'spot' && dir < 0 && !allowSpotShort;
    var allowed = !!dir && strong && !newsBlocked && !blockedSpotShort;

    /* conf 0..100 — وزن جهت غالب + قدرت + هم‌ترازی HTF */
    var conf = 0;
    if (dir) {
      var maj = dir > 0 ? wUp : wDn;
      conf = 35 + (maj / Math.max(wTotal, 1e-9)) * 40;
      conf += Math.min(15, (dir > 0 ? strongUp : strongDn) * 5);
      if (htfAligned) conf += 10;
      if (wFlat / Math.max(wTotal, 1e-9) > 0.35) conf -= 8;
      conf = Math.max(5, Math.min(94, Math.round(conf)));
    }

    return {
      dir: dir,
      allowed: allowed,
      conf: conf,
      newsBlocked: newsBlocked,
      blockedSpotShort: blockedSpotShort,
      htfAligned: htfAligned,
      strongUp: strongUp,
      strongDn: strongDn,
      weights: { up: wUp, dn: wDn, flat: wFlat, total: wTotal },
      ratio: wTotal ? Math.max(wUp, wDn) / wTotal : 0,
      detail: detail,
      reasons: buildReasons(dir, allowed, newsBlocked, blockedSpotShort, htfAligned, strong, minStrong)
    };
  }

  function buildReasons(dir, allowed, news, spotBlock, htf, strong, minStrong) {
    var r = [];
    if (!dir) r.push('no_majority');
    if (dir && !strong) r.push('insufficient_strong_tfs');
    if (news) r.push('news_blackout');
    if (spotBlock) r.push('spot_no_short');
    if (dir && htf) r.push('htf_aligned');
    if (dir && !htf) r.push('htf_not_confirmed');
    if (allowed) r.push('gate_pass');
    else r.push('gate_block');
    return r;
  }

  var API = {
    DEFAULT_WEIGHTS: DEFAULT_WEIGHTS,
    evaluate: evaluate
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.TXMtfConfluence = API;
})(typeof window !== 'undefined' ? window : global);
