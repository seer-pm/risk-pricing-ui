/* Riskline: Infofi.chart.price from the Rebrand Part II winner's designs/infofi/infofi.js (InfoFi, @TurbanCoder),
   lines 1605-1722 verbatim, with the helpers it reads copied from the same file. The rest of infofi.js (search,
   snapshot models, the mock's trade panel) is not used here. Needs window.SeerUI (ui.js) first; sets window.Infofi.
   Riskline additions, each marked "Riskline:": a log scale (o.log), dashed series (s.dash) so more than six lines
   stay apart, a series name on each line (data-series) and a readout capped at o.readMax names. */
(function () {
  'use strict';
  var U = window.SeerUI;
  if (!U) return;
  var doc = document, esc = U.esc, fmt = U.fmt;
  function $(s, c) { return (c || doc).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); }
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  var uidN = 0; function uid(p) { uidN += 1; return 'if-' + (p || 'x') + uidN; }
  function dateOnly(iso) { return iso ? fmt.date(iso, { time: false }) : '-'; }
  function toMs(t) { if (typeof t === 'string') return Date.parse(t); var n = Number(t); return n < 1e12 ? n * 1000 : n; }

  /* ---------- Price chart ---------- */
  var RANGE_MS = { '1D': 864e5, '1W': 6048e5, '1M': 2592e6 };
  function shortDate(ms, span) {
    var d = new Date(ms);
    if (span <= 2 * 864e5) return d.toISOString().slice(11, 16) + ' UTC';
    return d.getUTCDate() + ' ' + 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[d.getUTCMonth()];
  }
  /* chart.price(el, series, {ranges, label, unit, format, step, height, log, readMax}) -> {range(r), redraw()}.
     series = [{name, colour, points: [[iso|epoch, value]]}]; one point per series draws the current price only */
  function chartPrice(el, series, o) {
    o = o || {}; if (typeof el === 'string') el = $(el); if (!el) return null;
    var S = (series || []).map(function (s, i) {
      var pts = (s.points || []).map(function (p) { return [toMs(p[0]), Number(p[1])]; }).filter(function (p) { return isFinite(p[0]) && isNum(p[1]); }).sort(function (a, b) { return a[0] - b[0]; });
      return { name: s.name, colour: s.colour || 'var(--chart-' + (i % 6 + 1) + ')', dash: s.dash || '', points: pts };
    }).filter(function (s) { return s.points.length; });
    // Riskline: a key swatch shows a dashed series as dashes
    function sw(s) { return '<i style="background:' + (s.dash ? 'repeating-linear-gradient(90deg,' + s.colour + ' 0 3px,transparent 3px 5px)' : s.colour) + '"></i>'; }
    var hist = S.some(function (s) { return s.points.length > 1; });
    var t1 = S.length ? Math.max.apply(null, S.map(function (s) { return s.points[s.points.length - 1][0]; })) : 0;
    var t0 = S.length ? Math.min.apply(null, S.map(function (s) { return s.points[0][0]; })) : 0, span = t1 - t0;
    var unit = o.unit || '', fmtV = o.format || (unit === '%' ? function (v) { return fmt.pct(v); } : null) || function (v) { return fmt.num(v, Math.abs(v) < 1 ? 4 : Math.abs(v) < 100 ? 2 : 2) + (unit ? (unit.charAt(0) === '%' ? '' : ' ') + unit : ''); };
    var ranges = o.ranges || ['1D', '1W', '1M', 'All'], range = 'All', idx = null, id = uid('chart');
    el.innerHTML = '<div class="if-chart">' +
      '<div class="if-chart-head"><p class="if-chart-read" id="' + id + '-read"></p>' +
      '<div class="t-tabs if-chart-ranges" role="radiogroup" aria-label="Chart range"><span class="t-tabs-pill" aria-hidden="true"></span>' + ranges.map(function (r) {
        var off = r !== 'All' && (!hist || span < RANGE_MS[r]);
        return '<button type="button" class="t-tab" role="radio" data-value="' + r + '" aria-checked="' + (r === 'All') + '"' + (off ? ' disabled aria-disabled="true" title="The snapshot history is shorter than ' + r + '"' : '') + '>' + r + '</button>';
      }).join('') + '</div></div>' +
      '<div class="if-chart-plot" tabindex="0" role="group" aria-label="' + esc((o.label || 'Price over time') + '. Arrow keys move the readout.') + '" aria-describedby="' + id + '-read"></div>' +
      (S.length > 1 ? '<ul class="if-chart-key">' + S.map(function (s) { return '<li data-series="' + esc(s.name) + '">' + sw(s) + esc(s.name) + '</li>'; }).join('') + '</ul>' : '') +
      (!hist ? '<p class="if-chart-note">' + (S.length ? 'No price history in the snapshot. The dots are the current prices.' : 'No price history in the snapshot.') + '</p>' : '') + '</div>';
    var plot = $('.if-chart-plot', el), read = $('.if-chart-read', el), xs = [], geo = null;
    function visible() {
      var from = range === 'All' ? -Infinity : t1 - RANGE_MS[range];
      return S.map(function (s) {
        var pts = s.points.filter(function (p) { return p[0] >= from; });
        var before = s.points.filter(function (p) { return p[0] < from; }).slice(-1)[0];
        if (before && isFinite(from)) pts.unshift([from, before[1]]);
        return { name: s.name, colour: s.colour, dash: s.dash, points: pts };
      });
    }
    function valueAt(s, t) { var v = null; s.points.forEach(function (p) { if (p[0] <= t) v = p[1]; }); return v; }
    // Riskline: past o.readMax series the readout names the highest values and counts the rest
    function readList(rows) {
      rows = rows.filter(function (r) { return r.v != null; });
      var more = 0;
      if (o.readMax && rows.length > o.readMax) { rows = rows.slice().sort(function (a, b) { return b.v - a.v; }); more = rows.length - o.readMax; rows = rows.slice(0, o.readMax); }
      return rows.map(function (r) { return '<span>' + sw(r.s) + esc(r.s.name) + ' <b>' + esc(fmtV(r.v)) + '</b></span>'; }).join('') + (more ? '<span>+' + more + ' more</span>' : '');
    }
    function readout(t, V) {
      if (t == null) { read.innerHTML = '<span class="if-chart-when">' + (hist ? 'Latest · ' + esc(dateOnly(new Date(t1).toISOString())) : 'Current price') + '</span>' + readList(V.map(function (s) { var l = s.points[s.points.length - 1]; return { s: s, v: l ? l[1] : null }; })); return; }
      read.innerHTML = '<span class="if-chart-when">' + esc(fmt.date(new Date(t).toISOString())) + '</span>' + readList(V.map(function (s) { return { s: s, v: valueAt(s, t) }; }));
    }
    function draw() {
      var W = Math.max(260, plot.clientWidth || 600), H = o.height || (W < 520 ? 200 : 260), V = visible();
      var vals = []; V.forEach(function (s) { s.points.forEach(function (p) { vals.push(p[1]); }); });
      if (!vals.length) { plot.innerHTML = '<div class="if-chart-empty" style="height:' + H + 'px"></div>'; readout(null, V); return; }
      // Riskline: on a log scale the plot works in log10 of the values (floored at o.logFloor) with 1-2-5 ticks
      var LOG = !!o.log, FLOOR = o.logFloor || 0.001;
      function tv(v) { return LOG ? Math.log10(Math.max(v, FLOOR)) : v; }
      var lv = vals.map(tv), y0 = Math.min.apply(null, lv), y1 = Math.max.apply(null, lv), pad = LOG ? ((y1 - y0) * 0.08 || 0.3) : (y1 - y0) * 0.12 || Math.abs(y1) * 0.02 || 1; y0 -= pad; y1 += pad;
      var ticks = LOG ? logTicks(y0, y1, Math.max(3, Math.floor((H - 36) / 30))) : U.charts.ticks(y0, y1, 4), tf = LOG ? function (v) { return String(+v.toPrecision(2)); } : function (v) { return fmt.num(v, Math.abs(y1 - y0) < 0.05 ? 4 : Math.abs(y1 - y0) < 5 ? 2 : 0); };
      var endW = Math.min(150, Math.max.apply(null, V.map(function (s) { return String(s.name).length; })) * 7 + 18);
      var L = Math.max.apply(null, ticks.map(function (t) { return tf(t).length; })) * 7 + 12, R = W - (hist ? 8 : endW), T = 10, B = H - 26;
      var xa = range === 'All' ? t0 : t1 - RANGE_MS[range], xb = t1;
      if (!hist) { xa = t1 - 1; xb = t1; }
      function px(t) { return hist ? L + (t - xa) / ((xb - xa) || 1) * (R - L) : R; }
      function py(v) { return B - (tv(v) - y0) / ((y1 - y0) || 1) * (B - T); }
      var g = '';
      ticks.forEach(function (t) { if (tv(t) < y0 || tv(t) > y1) return; var y = py(t).toFixed(1); g += '<line x1="' + L + '" x2="' + R + '" y1="' + y + '" y2="' + y + '" class="if-chart-grid"/><text x="' + (L - 8) + '" y="' + (+y + 4) + '" text-anchor="end">' + esc(tf(t)) + '</text>'; });
      if (hist) {
        var n = Math.max(2, Math.min(5, Math.floor((R - L) / 90)));
        for (var i = 0; i <= n; i++) { var tt = xa + (xb - xa) * i / n, x = px(tt); g += '<text x="' + x.toFixed(1) + '" y="' + (B + 18) + '" text-anchor="' + (i === 0 ? 'start' : i === n ? 'end' : 'middle') + '">' + esc(shortDate(tt, xb - xa)) + '</text>'; }
      }
      g += '<line x1="' + L + '" x2="' + R + '" y1="' + B + '" y2="' + B + '" class="if-chart-axis"/>';
      var lines = '', labelY = [];
      // End labels of a current-price-only chart keep 14px apart, top to bottom
      if (!hist) {
        labelY = V.map(function (s, i) { return { i: i, y: py(s.points[s.points.length - 1][1]) }; }).sort(function (a, b) { return a.y - b.y; });
        for (var q = 1; q < labelY.length; q++) if (labelY[q].y - labelY[q - 1].y < 14) labelY[q].y = labelY[q - 1].y + 14;
      }
      V.forEach(function (s, si) {
        if (!hist) { var p = s.points[s.points.length - 1], cy = py(p[1]), ly = labelY.filter(function (x) { return x.i === si; })[0].y; lines += '<line x1="' + L + '" x2="' + R + '" y1="' + cy.toFixed(1) + '" y2="' + cy.toFixed(1) + '" stroke="' + s.colour + '" stroke-dasharray="3 4" opacity=".6"/><circle cx="' + R + '" cy="' + cy.toFixed(1) + '" r="4" fill="' + s.colour + '"/><text x="' + (R + 8) + '" y="' + (ly + 4).toFixed(1) + '" class="if-chart-end">' + esc(s.name) + '</text>'; return; }
        var d = '';
        s.points.forEach(function (p, j) {
          var x = px(p[0]).toFixed(1), y = py(p[1]).toFixed(1);
          if (j === 0) d += 'M' + x + ' ' + y; else if (o.step) d += 'H' + x + 'V' + y; else d += 'L' + x + ' ' + y;
        });
        if (o.step && s.points.length) d += 'H' + px(xb).toFixed(1);
        lines += '<path d="' + d + '" fill="none" stroke="' + s.colour + '"' + (s.dash ? ' stroke-dasharray="' + s.dash + '"' : '') + ' data-series="' + esc(s.name) + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
      });
      plot.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" aria-hidden="true" focusable="false">' + g + lines +
        '<g class="if-chart-cross" visibility="hidden"><line y1="' + T + '" y2="' + B + '"/>' + V.map(function (s) { return '<circle r="4" fill="' + s.colour + '"/>'; }).join('') + '</g></svg>';
      geo = { L: L, R: R, px: px, py: py, V: V, T: T, B: B, xa: xa, xb: xb };
      xs = []; V.forEach(function (s) { s.points.forEach(function (p) { if (xs.indexOf(p[0]) < 0) xs.push(p[0]); }); }); xs.sort(function (a, b) { return a - b; });
      if (idx != null && idx >= xs.length) idx = xs.length - 1;
      cross();
    }
    function cross() {
      if (!geo) return;
      var g = $('.if-chart-cross', plot); if (!g) return;
      if (idx == null || !hist || !xs.length) { g.setAttribute('visibility', 'hidden'); readout(null, geo.V); return; }
      var t = xs[idx], x = geo.px(t).toFixed(1);
      g.setAttribute('visibility', 'visible');
      var ln = $('line', g); ln.setAttribute('x1', x); ln.setAttribute('x2', x);
      $$('circle', g).forEach(function (c, i) { var v = valueAt(geo.V[i], t); if (v == null) { c.setAttribute('visibility', 'hidden'); return; } c.setAttribute('visibility', 'visible'); c.setAttribute('cx', x); c.setAttribute('cy', geo.py(v).toFixed(1)); });
      readout(t, geo.V);
    }
    plot.addEventListener('pointermove', function (e) {
      if (!geo || !hist || !xs.length) return;
      var r = plot.getBoundingClientRect(), svg = $('svg', plot), k = svg ? svg.viewBox.baseVal.width / r.width : 1, x = (e.clientX - r.left) * k;
      var t = geo.xa + (x - geo.L) / ((geo.R - geo.L) || 1) * (geo.xb - geo.xa), best = 0;
      xs.forEach(function (v, i) { if (Math.abs(v - t) < Math.abs(xs[best] - t)) best = i; });
      idx = best; cross();
    });
    plot.addEventListener('pointerleave', function () { idx = null; cross(); });
    plot.addEventListener('keydown', function (e) {
      if (!xs.length || !hist) return;
      var k = e.key;
      if (k === 'ArrowLeft') idx = idx == null ? xs.length - 1 : Math.max(0, idx - 1);
      else if (k === 'ArrowRight') idx = idx == null ? xs.length - 1 : Math.min(xs.length - 1, idx + 1);
      else if (k === 'Home') idx = 0; else if (k === 'End') idx = xs.length - 1;
      else if (k === 'Escape') idx = null; else return;
      e.preventDefault(); cross();
    });
    U.radios($('.if-chart-ranges', el), function (v) { range = v; idx = null; draw(); });
    draw();
    if (window.ResizeObserver) { var lw = plot.clientWidth; new ResizeObserver(function () { if (Math.abs(plot.clientWidth - lw) > 4) { lw = plot.clientWidth; draw(); } }).observe(plot); }
    return { range: function (r) { range = r; draw(); }, redraw: draw };
  }
  // Riskline: ticks for a log10 domain [a, b]: 1-2-5 per decade, thinned to 1-3, then to powers of ten, to fit n;
  // a range inside one decade falls back to plain ticks
  function logTicks(a, b, n) {
    var lo = Math.pow(10, a), hi = Math.pow(10, b), sets = [[1, 2, 5], [1, 3], [1]], out = [];
    for (var k = 0; k < sets.length; k++) {
      out = [];
      for (var e = Math.floor(a); e <= Math.ceil(b); e++) sets[k].forEach(function (m) { var t = m * Math.pow(10, e); if (t >= lo && t <= hi) out.push(+t.toPrecision(3)); });
      if (out.length <= n) break;
    }
    if (out.length > n) { var step = Math.ceil(out.length / n); out = out.filter(function (t, i) { return i % step === 0; }); }
    return out.length >= 2 ? out : U.charts.ticks(lo, hi, 3).filter(function (t) { return t > 0; });
  }
  var chart = { price: chartPrice };
  window.Infofi = Object.assign(window.Infofi || {}, { chart: chart });
})();
