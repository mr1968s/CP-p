/* Correlation Selector — همبستگی خطی/دم برای اسکنر Pro Max */
(function () {
  'use strict';

  function closes(bars) {
    if (!bars || !bars.length) return [];
    return bars.map(function (r) { return +r[3]; }).filter(function (x) { return isFinite(x) && x > 0; });
  }

  function logRets(c) {
    var o = [];
    for (var i = 1; i < c.length; i++) {
      if (c[i - 1] > 0 && c[i] > 0) o.push(Math.log(c[i] / c[i - 1]));
    }
    return o;
  }

  function rankArr(a) {
    var n = a.length, idx = [], i, j;
    for (i = 0; i < n; i++) idx.push(i);
    idx.sort(function (i1, i2) { return a[i1] - a[i2]; });
    var ranks = new Array(n);
    for (i = 0; i < n; ) {
      j = i;
      while (j + 1 < n && a[idx[j + 1]] === a[idx[i]]) j++;
      var avg = (i + j) / 2 + 1;
      for (var k = i; k <= j; k++) ranks[idx[k]] = avg;
      i = j + 1;
    }
    return ranks;
  }

  function toUniform(a) {
    var n = a.length;
    if (n < 3) return [];
    var r = rankArr(a);
    return r.map(function (x) { return x / (n + 1); });
  }

  function pearson(x, y) {
    var n = Math.min(x.length, y.length);
    if (n < 10) return NaN;
    var sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, i, a, b;
    for (i = 0; i < n; i++) {
      a = x[i]; b = y[i];
      sx += a; sy += b;
      sxx += a * a; syy += b * b; sxy += a * b;
    }
    var num = n * sxy - sx * sy;
    var den = Math.sqrt((n * sxx - sx * sx) * (n * syy - sy * sy));
    return den < 1e-12 ? NaN : num / den;
  }

  function spearman(x, y) {
    var n = Math.min(x.length, y.length);
    if (n < 10) return NaN;
    return pearson(rankArr(x.slice(0, n)), rankArr(y.slice(0, n)));
  }

  function alignPair(ra, rb) {
    var n = Math.min(ra.length, rb.length);
    if (n < 30) return null;
    // از انتها هم‌تراز (کندل‌های مشترک اخیر)
    return {
      a: ra.slice(ra.length - n),
      b: rb.slice(rb.length - n),
      n: n
    };
  }

  function tailLambdaL(ra, rb, q) {
    q = q || 0.1;
    var al = alignPair(ra, rb);
    if (!al || al.n < 40) return NaN;
    var u = toUniform(al.a), v = toUniform(al.b);
    if (u.length < 40) return NaN;
    var thr = q, cnt = 0, hit = 0, i;
    for (i = 0; i < u.length; i++) {
      if (u[i] <= thr) {
        cnt++;
        if (v[i] <= thr) hit++;
      }
    }
    return cnt >= 5 ? hit / cnt : NaN;
  }

  function haircut(baseQty, lambdaL, w, floor) {
    w = w == null ? 0.7 : w;
    floor = floor == null ? 0.3 : floor;
    if (lambdaL == null || !isFinite(lambdaL)) return baseQty;
    return baseQty * Math.max(floor, 1 - w * lambdaL);
  }

  function avgPairCorr(mat, members) {
    if (members.length < 2) return 0;
    var s = 0, c = 0, i, j;
    for (i = 0; i < members.length; i++) {
      for (j = i + 1; j < members.length; j++) {
        var v = mat[members[i]] && mat[members[i]][members[j]];
        if (v != null && isFinite(v)) { s += v; c++; }
      }
    }
    return c ? s / c : 0;
  }

  function selectDiversified(symbols, mat, scores, k) {
    k = Math.min(k || 5, symbols.length);
    if (k <= 0) return [];
    var ordered = symbols.slice();
    if (scores) {
      ordered.sort(function (a, b) {
        return (scores[b] || -999) - (scores[a] || -999);
      });
    }
    var selected = [ordered[0]];
    while (selected.length < k) {
      var best = null, bestCost = Infinity;
      for (var i = 0; i < ordered.length; i++) {
        var s = ordered[i];
        if (selected.indexOf(s) >= 0) continue;
        var trial = selected.concat([s]);
        var avg = avgPairCorr(mat, trial);
        var mx = 0;
        for (var j = 0; j < selected.length; j++) {
          var v = Math.abs((mat[s] && mat[s][selected[j]]) || 0);
          if (v > mx) mx = v;
        }
        var cost = avg + 0.35 * mx - 0.05 * (scores && scores[s] || 0);
        if (cost < bestCost) { bestCost = cost; best = s; }
      }
      if (!best) break;
      selected.push(best);
    }
    return selected;
  }

  function clustersFromCorr(symbols, mat, thr) {
    thr = thr == null ? 0.7 : thr;
    var rem = {};
    symbols.forEach(function (s) { rem[s] = 1; });
    var groups = [];
    while (Object.keys(rem).length) {
      var seed = Object.keys(rem).sort()[0];
      var group = {};
      group[seed] = 1;
      var changed = true;
      while (changed) {
        changed = false;
        Object.keys(rem).forEach(function (s) {
          if (group[s]) return;
          var hit = Object.keys(group).some(function (g) {
            var v = mat[s] && mat[s][g];
            return v != null && Math.abs(v) >= thr;
          });
          if (hit) { group[s] = 1; changed = true; }
        });
      }
      groups.push(Object.keys(group).sort());
      Object.keys(group).forEach(function (s) { delete rem[s]; });
    }
    return groups;
  }

  /**
   * results: آرایه اسکن با {sym, ok, bars, rankScore, an}
   * benchmark: نماد مبنا مثل BTCUSDT
   */
  function analyzeScan(results, benchmark, opts) {
    opts = opts || {};
    var q = opts.q || 0.1;
    var k = opts.topK || 5;
    var thr = opts.clusterThr || 0.7;

    var ok = (results || []).filter(function (r) {
      return r && r.ok && r.bars && r.bars.length > 50;
    });
    if (ok.length < 2) {
      return { ok: false, reason: TR('حداقل دو نماد با کندل کافی لازم است','At least two symbols with enough candles are required') };
    }

    var series = {};
    var scores = {};
    ok.forEach(function (r) {
      series[r.sym] = logRets(closes(r.bars));
      scores[r.sym] = r.rankScore || (r.an ? Math.abs(r.an.s) : 0);
    });
    var symbols = Object.keys(series);

    // ماتریس Spearman
    var mat = {};
    symbols.forEach(function (a) {
      mat[a] = {};
      symbols.forEach(function (b) {
        if (a === b) { mat[a][b] = 1; return; }
        var al = alignPair(series[a], series[b]);
        mat[a][b] = al ? spearman(al.a, al.b) : NaN;
      });
    });

    // بنچمارک
    var bench = benchmark;
    if (!bench || !series[bench]) {
      bench = series['BTCUSDT'] ? 'BTCUSDT' : (series['BTC'] ? 'BTC' : symbols[0]);
    }

    var lambdaL = {};
    symbols.forEach(function (s) {
      if (s === bench) { lambdaL[s] = 1; return; }
      lambdaL[s] = tailLambdaL(series[bench], series[s], q);
    });

    var selected = selectDiversified(symbols, mat, scores, Math.min(k, symbols.length));
    var groups = clustersFromCorr(symbols, mat, thr);
    var meanC = avgPairCorr(mat, selected);

    var flags = {};
    selected.forEach(function (s) {
      var v = lambdaL[s];
      if (v == null || !isFinite(v)) flags[s] = 'unknown';
      else if (v >= 0.6) flags[s] = 'high_tail_dep';
      else if (v >= 0.35) flags[s] = 'moderate_tail_dep';
      else flags[s] = 'diversifier';
    });

    return {
      ok: true,
      symbols: symbols,
      benchmark: bench,
      mat: mat,
      lambdaL: lambdaL,
      selected: selected,
      meanCorr: meanC,
      clusters: groups,
      flags: flags,
      scores: scores
    };
  }

  function fpRho(x) {
    if (x == null || !isFinite(x)) return '—';
    return (x >= 0 ? '+' : '') + x.toFixed(2);
  }

  function render(res) {
    if (!res || !res.ok) {
      return TR('<div class="c lite"><h2>🔗 همبستگی</h2><div class="mu">','<div class="c lite"><h2>🔗 Correlation</h2><div class="mu">') +
        (res && res.reason ? res.reason : TR('داده کافی نیست','Not enough data')) + '</div></div>';
    }

    var html = TR('<div class="c"><h2>🔗 سلکتر همبستگی</h2>','<div class="c"><h2>🔗 Correlation selector</h2>');
    html += TR('<div class="mu">بنچمارک: <b dir="ltr">','<div class="mu">Benchmark: <b dir="ltr">') + res.benchmark + TR('</b> · روش: Spearman · دم: ۱۰٪</div>','</b> · method: Spearman · tail: 10%</div>');

    // سبد متنوع
    html += TR('<div style="margin-top:10px"><b>سبد متنوع پیشنهادی</b>','<div style="margin-top:10px"><b>Suggested diversified basket</b>');
    html += TR('<div class="mu">میانگین ρ جفت‌ها: <b dir="ltr">','<div class="mu">Average pair ρ: <b dir="ltr">') + fpRho(res.meanCorr) + '</b></div>';
    html += '<div class="chips" style="margin-top:6px">';
    res.selected.forEach(function (s) {
      var f = res.flags[s] || '';
      var tag = f === 'diversifier' ? '🟢' : (f === 'high_tail_dep' ? '🔴' : '🟡');
      var lam = res.lambdaL[s];
      var hc = haircut(1, lam);
      html += '<button type="button" class="chip" onclick="loadBest(\'' + s + '\')">' + tag + ' ' + s +
        ' <span class="mu" dir="ltr">λL=' + (isFinite(lam) ? lam.toFixed(2) : '—') +
        ' ·×' + hc.toFixed(2) + '</span></button>';
    });
    html += '</div>';
    html += TR('<div class="mu" style="margin-top:6px">× = ضریب حجم پیشنهادی نسبت به بنچمارک (هرچه λL بالاتر، حجم کمتر)</div></div>','<div class="mu" style="margin-top:6px">× = suggested size multiplier vs benchmark (higher λL, smaller size)</div></div>');

    // lambda table
    html += TR('<div style="margin-top:12px"><b>وابستگی دم پایین به ','<div style="margin-top:12px"><b>Lower-tail dependence on ') + res.benchmark + '</b><table style="margin-top:6px">';
    res.symbols.slice().sort(function (a, b) {
      return (res.lambdaL[b] || 0) - (res.lambdaL[a] || 0);
    }).forEach(function (s) {
      var v = res.lambdaL[s];
      var cls = !isFinite(v) ? 'mu' : (v >= 0.6 ? 'R' : (v >= 0.35 ? 'Y' : 'G'));
      var label = !isFinite(v) ? '—' : (v >= 0.6 ? TR('دم مشترک قوی','Strong joint tail') : (v >= 0.35 ? TR('متوسط','Moderate') : TR('تنوع‌بخش','Diversifying')));
      html += '<tr><td dir="ltr">' + s + '</td><td class="' + cls + '" dir="ltr">' +
        (isFinite(v) ? v.toFixed(2) : '—') + '</td><td class="mu">' + label + '</td></tr>';
    });
    html += '</table></div>';

    // compact corr matrix (only selected + bench to keep mobile-friendly)
    var show = res.selected.slice();
    if (show.indexOf(res.benchmark) < 0) show = [res.benchmark].concat(show);
    show = show.slice(0, 6);
    html += TR('<div style="margin-top:12px"><b>ماتریس Spearman (خلاصه)</b>','<div style="margin-top:12px"><b>Spearman matrix (summary)</b>');
    html += '<div style="overflow-x:auto"><table style="margin-top:6px;font-size:11px;direction:ltr;text-align:center"><tr><th></th>';
    show.forEach(function (c) { html += '<th>' + c.replace('USDT', '') + '</th>'; });
    html += '</tr>';
    show.forEach(function (r) {
      html += '<tr><th style="text-align:left">' + r.replace('USDT', '') + '</th>';
      show.forEach(function (c) {
        var v = res.mat[r] && res.mat[r][c];
        var cls = !isFinite(v) ? '' : (v >= 0.7 ? 'R' : (v <= 0.2 ? 'G' : 'Y'));
        html += '<td class="' + cls + '">' + (isFinite(v) ? v.toFixed(2) : '—') + '</td>';
      });
      html += '</tr>';
    });
    html += '</table></div></div>';

    // clusters
    if (res.clusters && res.clusters.length) {
      html += TR('<div style="margin-top:12px"><b>خوشه‌های هم‌بسته (|ρ|≥۰٫۷)</b>','<div style="margin-top:12px"><b>Correlated clusters (|ρ|≥0.7)</b>');
      res.clusters.forEach(function (cl, i) {
        if (cl.length < 2) return;
        html += '<div class="mu">C' + (i + 1) + ': <span dir="ltr">' + cl.join(', ') + '</span></div>';
      });
      html += '</div>';
    }

    html += TR('<div class="mu" style="margin-top:10px">همبستگی گذشته را نشان می‌دهد؛ در شوک‌ها وابستگی دم معمولاً بیشتر می‌شود. جایگزین تحلیل نیست.</div>','<div class="mu" style="margin-top:10px">Correlation reflects the past; tail dependence usually rises in shocks. Not a substitute for analysis.</div>');
    html += '</div>';
    return html;
  }

  function runAndMount(results, mountId) {
    var el = document.getElementById(mountId || 'corrOut');
    if (!el) return null;
    var bench = null;
    if (results && results.length) {
      if (results.some(function (r) { return r.sym === 'BTCUSDT'; })) bench = 'BTCUSDT';
    }
    var res = analyzeScan(results, bench, { topK: 5, q: 0.1, clusterThr: 0.7 });
    el.innerHTML = render(res);
    window.__corrLast = res;
    return res;
  }

  window.TXCorr = {
    analyzeScan: analyzeScan,
    render: render,
    runAndMount: runAndMount,
    haircut: haircut,
    tailLambdaL: tailLambdaL,
    spearman: spearman
  };
})();
