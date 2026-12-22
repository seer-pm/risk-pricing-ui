/* eslint-disable */
/* Riskline's pages, ported from the Rebrand Part II winner's designs/infofi/risk/risk.js (InfoFi, @TurbanCoder).
   The renderers are the winner's, line for line where they could be: same DOM, same classes, same charts.
   What changed, each marked "Riskline:" below:
   - Data: R is the live model from model.ts (market PDs, Credora, the history API, get-market), not SEER_DATA.
   - The shell (top bar, menu sheet, footer) is React (RisklineHeader, the kit's AppFooter); this file draws <main>.
   - Links are the app's routes (/, /asset/X, /quarters?q=, /history) instead of the mock's .html files.
   - The asset page's trade panel is React too: tradeSlot() builds the winner's host, phone bar and sheet, and
     hands the host to env.onTradeHost, where the app mounts its estimate slider and Predict.
   - Mock copy is gone: no snapshot date (the live read time instead), no "Concept" tags, no demo-wallet toasts.
   - Every listener on window/document, observer and node added outside <main> is undone by the returned dispose().
   Needs window.SeerUI (vendor/ui.js), window.Infofi.chart (vendor/infofi-chart.js) and window.ChartKit. */

export function mountRiskline(R, env) {
  'use strict';
  var U = window.SeerUI, I = window.Infofi || {};
  var esc = U.esc, fmt = U.fmt, icon = U.icon, doc = document;
  var META = R.meta, ASSETS = R.assets.slice(), ZONES = R.meta.zones, CATS = R.meta.categories, HIST = R.history;
  var PAGE = env.page || 'board', MAIN = env.main;
  var QUARTER = quarterLabel(R.period.quarter), NEXT = R.period.nextQuarter || {};

  // Riskline: everything outside MAIN that this file adds is undone here
  var undo = [];
  function on(t, ev, fn, o) { t.addEventListener(ev, fn, o); undo.push(function () { t.removeEventListener(ev, fn, o); }); }
  function watch(o) { undo.push(function () { o.disconnect(); }); return o; }
  // ui.js's radios and tabs (and the chart through them) bind window resize listeners they never remove: record them
  // Riskline: the last time this asset's own price moved (the history keeps a point at every move of any asset)
  function assetLastMove(name) {
    var v = (R.history.pdYearlyByAsset || {})[name] || [], t = R.history.times || [], at = null, prev = null;
    for (var i = 0; i < v.length; i++) { if (v[i] == null) continue; if (prev != null && v[i] !== prev) at = t[i]; prev = v[i]; }
    return at;
  }
  function owned(fn) {
    var add = window.addEventListener;
    window.addEventListener = function (t, h, o) { add.call(window, t, h, o); undo.push(function () { window.removeEventListener(t, h, o); }); };
    try { return fn(); } finally { window.addEventListener = add; }
  }
  function later(fn, ms) { var id = setTimeout(fn, ms); undo.push(function () { clearTimeout(id); }); }
  function mqOn(mq, fn) { if (mq.addEventListener) { mq.addEventListener('change', fn); undo.push(function () { mq.removeEventListener('change', fn); }); } else { mq.addListener(fn); undo.push(function () { mq.removeListener(fn); }); } }
  function bodyAdd(html) { var t = doc.createElement('div'); t.innerHTML = html; var nodes = Array.prototype.slice.call(t.childNodes); nodes.forEach(function (n) { doc.body.appendChild(n); undo.push(function () { if (n.parentNode) n.parentNode.removeChild(n); }); }); return nodes; }

  function $(s, c) { return (c || doc).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); }
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function rm() { return U.reducedMotion(); }
  function day(iso) { return fmt.date(iso, { time: false }); }
  function pctY(v) { return fmt.pct(v, { fraction: true, digits: 2 }); }
  function quarterLabel(q) { var m = /^(\d{4})-Q(\d)$/.exec(q || ''); return m ? 'Q' + m[2] + ' ' + m[1] : q || ''; }
  // Riskline: the page's query string comes from Next
  function param(k) { return env.param ? env.param(k) : null; }
  function zoneOf(pd) { var p = pd * 100; return (ZONES.filter(function (z) { return p >= z.fromPct && p < z.toPct; })[0] || ZONES[ZONES.length - 1]).id; }
  function zoneMeta(id) { return ZONES.filter(function (z) { return z.id === id; })[0]; }
  function zoneWord(id) { var z = zoneMeta(id); return z ? z.label.charAt(0) + z.label.slice(1).toLowerCase() : id; }
  function zoneRange(z) { return z.toPct >= 100 ? z.fromPct + '%+' : z.fromPct + '–' + z.toPct + '%'; }
  function catLabel(id) { var c = CATS.filter(function (x) { return x.id === id; })[0]; return c ? c.label.replace(/ based$/i, ' based') : id; }
  function bySym(s) { s = String(s || '').trim().toLowerCase(); return ASSETS.filter(function (a) { return a.name.toLowerCase() === s; })[0] || null; }
  // Riskline: the pill shows when the prices were read, not the entry's snapshot date
  function snapHTML() { return '<span class="ef-snap">' + icon('clock', { size: 14 }) + esc(env.snapshotLabel) + '</span>'; }
  function rating(a) { return a.credora && a.credora.rating ? a.credora.rating : null; }
  var byPd = ASSETS.slice().sort(function (a, b) { return a.pdYearly - b.pdYearly; });

  /* ---------- Links (Riskline: the app's routes) ---------- */
  function assetHref(name) { return '/asset/' + encodeURIComponent(name); }
  function quarterHref(q) { return '/quarters?q=' + encodeURIComponent(q); }
  var BOARD = '/', HISTORY = '/history', HOW = env.links.how, DEV = env.links.dev; // HOW: how it works
  function marketHref() { return env.links.market; }
  var RNAME = 'Riskline';
  var ENDED = !!R.period.ended;
  // Riskline: before the close the switch counts down, as the app's Countdown did, live: every
  // [data-rl-countdown] redraws once a minute (the timer is undone with the page) and reads "trading ended"
  // from the minute trading closes
  function endedWord() { var left = Date.parse(R.period.tradingEnds) - Date.now(); return ENDED || left <= 0 ? 'trading ended' : left < 60000 ? 'ends in under 1m' : 'ends in ' + fmt.countdown(left); }
  // Riskline: the close's time of day, as the app wrote it ("23:59 UTC")
  function clock(iso) { return new Date(iso).toISOString().slice(11, 16) + ' UTC'; }
  function endsAt(iso) { return day(iso) + ', ' + clock(iso); }
  if (!ENDED) {
    var tick = setInterval(function () { $$('[data-rl-countdown]', MAIN).forEach(function (el) { el.textContent = endedWord(); }); }, 60000);
    undo.push(function () { clearInterval(tick); });
  }

  /* ---------- Trade panel slot (Riskline: React fills the host) ---------- */
  var PHONE = window.matchMedia ? window.matchMedia('(max-width: 767px)') : { matches: false, addListener: function () {}, removeListener: function () {} };
  /* tradeSlot(aside, {title, barLabel}) mounts the panel host in aside on desktop and in a bottom sheet on phones */
  function tradeSlot(aside, o) {
    var host = doc.createElement('div'); host.className = 'sa-trade-host';
    aside.appendChild(host);
    var sid = 'sa-trade-sheet';
    var added = bodyAdd('<div class="sa-tradebar"><button type="button" class="ef-btn ef-btn--primary ef-btn--block" data-sheet-open="' + sid + '">' + esc(o.barLabel || 'Trade') + '</button></div>' +
      '<div class="ef-sheet t-panel-slide sa-trade-sheet" id="' + sid + '" aria-label="' + esc(o.title || 'Trade') + '" hidden><span class="ef-sheet-grab" aria-hidden="true"></span>' +
      '<div class="ef-sheet-head"><p class="ef-sheet-title">' + esc(o.title || 'Trade') + '</p><button type="button" class="if-iconbtn" data-sheet-close aria-label="Close">' + icon('x') + '</button></div><div class="sa-sheet-slot"></div></div>');
    var slot = $('.sa-sheet-slot', added[1]);
    function place() { if (PHONE.matches) { if (host.parentNode !== slot) slot.appendChild(host); } else if (host.parentNode !== aside) aside.appendChild(host); }
    place();
    mqOn(PHONE, place);
    U.init(added[0]); U.init(added[1]);
    if (env.onTradeHost) { env.onTradeHost(host); undo.push(function () { env.onTradeHost(null); }); }
    return { host: host };
  }

  /* ---------- Bits shared by the pages ---------- */
  function zoneChip(z) { return '<span class="rp-zone" data-zone="' + z + '"><i aria-hidden="true"></i>' + esc(zoneWord(z)) + '</span>'; }
  function quarterSwitch(cur) {
    return '<nav class="rp-qs" aria-label="Quarter">' +
      '<a href="' + quarterHref(R.period.quarter) + '"' + (cur === R.period.quarter ? ' aria-current="page"' : '') + '><b>' + esc(QUARTER) + '</b><span data-rl-countdown>' + esc(endedWord()) + '</span></a>' +
      '<a href="' + quarterHref(NEXT.quarter) + '"' + (cur === NEXT.quarter ? ' aria-current="page"' : '') + '><b>' + esc(NEXT.label) + '</b><span>' + esc(String(NEXT.status || '').toLowerCase()) + '</span></a></nav>';
  }
  function crumbs(list) { return '<nav class="rp-crumbs" aria-label="Breadcrumb"><ol>' + list.map(function (c, i) { return '<li>' + (c[1] ? '<a href="' + esc(c[1]) + '">' + esc(c[0]) + '</a>' : '<span aria-current="page">' + esc(c[0]) + '</span>') + '</li>'; }).join('') + '</ol></nav>'; }
  function oneLine(links) { return '<p class="rp-quiet">' + links.map(function (l) { return '<a href="' + esc(l[1]) + '"' + (/^https?:/.test(l[1]) ? ' target="_blank" rel="noopener"' : '') + '>' + esc(l[0]) + ' →</a>'; }).join('') + '</p>'; }

  /* ---------- Board: the asset chart and its list ---------- */
  // Riskline: the winner's scale; C+ joins it only when Credora gives it to a listed asset
  var RATINGS = ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C', 'C-', 'D'], NOT_RATED = 'none';
  if (ASSETS.some(function (a) { return rating(a) === 'C+'; })) RATINGS.splice(6, 0, 'C+');
  // Riskline: the winner's log domain, widened if a live PD falls outside it
  var PDS = ASSETS.map(function (a) { return a.pdYearly; }).filter(function (v) { return v > 0; });
  var Y_DOM = [Math.min(0.0003, Math.min.apply(null, PDS.concat([1])) / 1.3), Math.max(0.25, Math.max.apply(null, PDS.concat([0])) * 1.3)];
  var Y_TICKS = [0.0005, 0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2], Y_TICKS_SM = [0.0005, 0.002, 0.01, 0.05, 0.2];
  var DODGE = 13, SHEET_ID = 'rp-pt-sheet';
  function ratingKey(a) { var r = rating(a); return r && RATINGS.indexOf(r) >= 0 ? r : NOT_RATED; }
  function ratingWord(k) { return k === NOT_RATED ? 'Not rated' : k; }
  function ratingRank(a) { var i = RATINGS.indexOf(ratingKey(a)); return i < 0 ? RATINGS.length : i; }
  function ppChange(a) { return isNum(a.pdYearlyAtFirstPoint) ? (a.pdYearly - a.pdYearlyAtFirstPoint) * 100 : null; }
  function ppText(v) { return v == null ? '-' : (v > 0.005 ? '+' : v < -0.005 ? '−' : '') + fmt.num(Math.abs(v), 2) + ' pp'; }
  function shortDay(iso) { return day(iso).replace(/ \d{4}$/, ''); }
  function hhmm(ms) { return new Date(ms).toISOString().slice(11, 16); }
  function oneOf(v, list, dflt) { return list.indexOf(v) >= 0 ? v : dflt; }
  function credoraFetched() { return R.meta.credoraFetchedAt ? day(R.meta.credoraFetchedAt) : null; }
  function tipHTML(a, sheet) {
    var r = rating(a), sc = a.credora && isNum(a.credora.avgRiskScore) ? ' (' + fmt.num(a.credora.avgRiskScore, 2) + '/5)' : '', z = zoneOf(a.pdYearly);
    return (sheet ? '' : '<p class="dv-tip-h"><b>' + esc(a.name) + '</b><span>' + esc(catLabel(a.category)) + '</span></p>') +
      '<p class="dv-tip-v"><b>' + esc(pctY(a.pdYearly)) + '</b> a year ' + zoneChip(z) + '</p>' +
      (sheet ? '<p>' + esc(catLabel(a.category)) + '</p>' : '') +
      '<p>' + esc(r ? 'Credora ' + r + sc : 'Not rated by Credora') + '</p>' +
      (isNum(a.pdYearlyAtFirstPoint) && HIST.from ? '<p>Since ' + esc(shortDay(HIST.from)) + ': ' + esc(pctY(a.pdYearlyAtFirstPoint)) + ' → ' + esc(pctY(a.pdYearly)) + '</p>' : '') +
      (sheet ? '' : '<p class="dv-tip-go">Open asset →</p>');
  }
  function ptLabel(a) { var r = rating(a); return a.name + ', ' + catLabel(a.category) + ', ' + pctY(a.pdYearly) + ' a year, ' + zoneWord(zoneOf(a.pdYearly)) + ', Credora ' + (r || 'not rated'); }
  function segHTML(cls, label, items, cur) {
    return '<div class="ef-tabs t-tabs ' + cls + '" role="radiogroup" aria-label="' + esc(label) + '"><span class="t-tabs-pill" aria-hidden="true"></span>' + items.map(function (it) {
      return '<button type="button" role="radio" class="t-tab" data-value="' + esc(it[0]) + '" aria-checked="' + (it[0] === cur) + '">' + esc(it[1]) + '</button>';
    }).join('') + '</div>';
  }
  /* Riskline: the app's risk bars (M11) in winner parts: log scale, yearly and quarterly PD, the zone gradient */
  var BAR_ZONES = [['low', 0, 2], ['moderate', 2, 5], ['high', 5, 10], ['critical', 10, 100]];
  function logPct(p) { return p <= 0 ? 0 : Math.log10(p + 1) / Math.log10(101) * 100; }
  function barFill(p) {
    var w = logPct(p), stops = [];
    BAR_ZONES.forEach(function (z) {
      if (z[1] >= p) return;
      var a = (logPct(z[1]) / w * 100).toFixed(2), b = (logPct(Math.min(z[2], p)) / w * 100).toFixed(2);
      stops.push('color-mix(in srgb, var(--risk-' + z[0] + ') 30%, transparent) ' + a + '%', 'color-mix(in srgb, var(--risk-' + z[0] + ') 75%, transparent) ' + b + '%');
    });
    return 'linear-gradient(90deg, ' + stops.join(', ') + ')';
  }
  function barsHTML(list, o) {
    o = o || {};
    if (!list.length) return '<div class="ef-empty dv-empty"><p class="ef-empty-title">No assets selected.</p><p>' + esc(o.empty || 'Pick a category or an asset above to plot it.') + '</p></div>';
    var rows = list.slice().sort(function (a, b) { return b.pdYearly - a.pdYearly; }).map(function (a) {
      var p = a.pdYearly * 100, w = logPct(p), flip = w > 55;
      return '<li data-cat="' + esc(a.category) + '"' + (o.colour ? ' style="--cc:' + o.colour(a.name) + '"' : '') + '><a class="rl-bars-n" href="' + assetHref(a.name) + '" title="' + esc(a.name) + '"><i aria-hidden="true"></i>' + esc(a.name) + '</a>' +
        '<span class="rl-bars-plot"><span class="rl-bars-bar" style="width:' + w.toFixed(2) + '%;background:' + barFill(p) + '"></span>' +
        '<span class="rl-bars-v' + (flip ? ' is-flip' : '') + '" style="--x:' + w.toFixed(2) + '%"><b>' + esc(pctS(a.pdYearly)) + '</b> a year · ' + esc(pctS(a.pdQuarterly)) + ' a quarter</span></span></li>';
    }).join('');
    var axis = [0, 2, 5, 10, 100];
    return '<div class="rl-bars">' +
      '<div class="rl-bars-scroll"><div class="rl-bars-grid" aria-hidden="true">' + axis.map(function (v) { return '<i style="--x:' + logPct(v).toFixed(2) + '%"></i>'; }).join('') + '</div>' +
      '<ol class="rl-bars-rows" aria-label="Yearly and quarterly chance of default, riskiest first">' + rows + '</ol></div>' +
      '<div class="rl-bars-zones" aria-hidden="true"><span class="rl-bars-band">' + BAR_ZONES.map(function (z) {
        var a = logPct(z[1]), b = logPct(z[2]);
        return '<span data-zone="' + z[0] + '" data-short="' + esc({ low: 'Low', moderate: 'Mod.', high: 'High', critical: 'Crit.' }[z[0]]) + '" style="left:' + a.toFixed(2) + '%;width:' + (b - a).toFixed(2) + '%">' + esc(zoneWord(z[0])) + '</span>';
      }).join('') + '</span><span class="rl-bars-ticks">' + axis.map(function (v) { return '<span style="--x:' + logPct(v).toFixed(2) + '%">' + v + '%</span>'; }).join('') + '</span></div>' +
      '<p class="rl-bars-cap">Yearly chance of default on a log scale, coloured by zone; the second figure is per quarter.</p>' +
      (o.noToAll ? '<p class="rl-bars-none"><span>Chance no listed asset defaults</span><b>' + esc(pctY(R.noToAll.probabilityYearly)) + '</b> a year' +
        (isNum(R.noToAll.probabilityQuarterly) ? ' · ' + esc(pctY(R.noToAll.probabilityQuarterly)) + ' a quarter' : '') + ' · <a href="/predict">No To All</a></p>' : '') +
      '</div>';
  }
  function setRadio(group, v) { $$('[role="radio"]', group).forEach(function (r) { r.setAttribute('aria-checked', String(r.getAttribute('data-value') === v)); }); if (group._efRadios) group._efRadios.sync(); }

  function pageBoard() {
    var catIds = CATS.map(function (c) { return c.id; }), zoneIds = ZONES.map(function (z) { return z.id; }), rateIds = RATINGS.concat([NOT_RATED]);
    var st = {
      q: (param('q') || '').trim(), cat: oneOf(param('cat'), catIds, 'all'), zone: oneOf(param('zone'), zoneIds, 'all'), rating: oneOf(param('rating'), rateIds, 'any'),
      group: oneOf(param('group'), ['rating', 'category'], 'rating'), view: oneOf(param('fig'), ['dots', 'bars'], 'dots'),
      sort: 'pd', dir: 'desc', focus: null, entered: false
    };
    var rcount = {}; ASSETS.forEach(function (a) { var k = ratingKey(a); rcount[k] = (rcount[k] || 0) + 1; });
    var cred = credoraFetched();
    ticker();
    MAIN.innerHTML =
      '<section class="rp-hero" aria-labelledby="rp-h1">' +
      '<div class="rp-hero-top"><div><h1 class="rp-h1" id="rp-h1">How likely is each asset to default within a year?</h1>' +
      '<p class="rp-sub">' + ASSETS.length + ' DeFi assets, one Seer market, placed by Credora rating.</p></div>' +
      quarterSwitch(R.period.quarter) + '</div>' +
      // Riskline: the payout banner's slot, always there: React fills it once the market resolves, even if the
      // resolution read lands after this drawing (empty, it takes no space)
      '<div data-rl-slot="hero"></div>' +
      '<div class="dv-ctl rp-ctl">' +
      '<div class="rp-find t-input-wrap"><label class="ef-sr-only" for="rp-find">Find an asset</label><div class="rp-find-box t-input">' + icon('search') + '<input id="rp-find" type="search" autocomplete="off" spellcheck="false" placeholder="Find an asset · USDS, stETH, cbBTC…" aria-describedby="rp-count"></div></div>' +
      '<div class="rp-ctl-f"><span class="rp-ctl-k" id="rp-cat-k">Category</span>' + segHTML('rp-cats', 'Category', [['all', 'All']].concat(CATS.map(function (c) { return [c.id, c.label.replace(/ based$/i, '')]; })), st.cat) + '</div>' +
      '<div class="rp-ctl-f"><span class="rp-ctl-k">Zone</span>' + segHTML('rp-zones', 'Zone', [['all', 'All']].concat(ZONES.map(function (z) { return [z.id, zoneWord(z.id)]; })), st.zone) + '</div>' +
      '<div class="rp-ctl-f"><label class="rp-ctl-k" for="rp-rating">Credora</label><select class="ef-input rp-rating" id="rp-rating"><option value="any">Any rating</option>' +
      rateIds.filter(function (k) { return rcount[k]; }).map(function (k) { return '<option value="' + esc(k) + '"' + (k === st.rating ? ' selected' : '') + '>' + esc(ratingWord(k)) + ' (' + rcount[k] + ')</option>'; }).join('') + '</select></div>' +
      '</div></section>' +
      '<figure class="dv rp-dv" role="figure" aria-labelledby="rp-dv-t">' +
      '<div class="dv-head"><div class="dv-head-t"><h2 class="dv-title" id="rp-dv-t"></h2><p class="dv-count" id="rp-count" aria-live="polite"></p></div>' +
      '<div class="dv-opts"><div class="rp-ctl-f rp-view-f"><span class="rp-ctl-k">View</span>' + segHTML('rp-view', 'View', [['dots', 'Dots'], ['bars', 'Bars']], st.view) + '</div>' +
      '<div class="rp-ctl-f rp-group-f"><span class="rp-ctl-k">Group by</span>' + segHTML('rp-group', 'Group by', [['rating', 'Rating'], ['category', 'Category']], st.group) + '</div></div></div>' +
      '<ul class="dv-legend" aria-label="Dot colour is the asset category">' + CATS.map(function (c) {
        return '<li><button type="button" class="dv-legend-b" data-cat="' + c.id + '" aria-pressed="false"><i aria-hidden="true"></i>' + esc(catLabel(c.id)) + '</button></li>';
      }).join('') + '</ul>' +
      '<div class="dv-body" id="rp-body"></div>' +
      '<p class="dv-source">' + esc('Market prices as of ' + day(R.meta.pricesAsOf) + '.' + (cred ? ' Credora ratings fetched ' + cred + '.' : ' Credora ratings could not be loaded.')) + ' ' + snapHTML() + '</p>' +
      '</figure>' +
      boardSections() +
      '<section class="rp-under">' +
      '<div class="rp-any"><p class="rp-any-k">Chance at least one of the ' + ASSETS.length + ' defaults within a year</p><p class="rp-any-v">' + esc(pctY(R.noToAll.pdAnyYearly)) + '</p>' +
      '<p class="rp-any-n">From the No To All price, ' + esc(fmt.price(R.noToAll.price, 'sDAI', 3)) + ', ' + esc(day(R.meta.pricesAsOf)) + '. ' + snapHTML() + '</p></div>' +
      // Riskline: after the winner's three, the app's own ways on: predicting, the tokens on Seer, the CSV
      oneLine([['What counts as default', env.links.definition], ['The ' + QUARTER + ' market', quarterHref(R.period.quarter)], ['Read these numbers from your code', DEV],
        ['Set your own estimates', '/predict'], ['LP or trade the tokens on Seer', marketHref()], ['Download the market data as CSV', '#csv']]) + '</section>';
    bodyAdd('<div class="ef-sheet t-panel-slide rp-pt-sheet" id="' + SHEET_ID + '" aria-labelledby="' + SHEET_ID + '-t" hidden><span class="ef-sheet-grab" aria-hidden="true"></span>' +
      '<div class="ef-sheet-head"><p class="ef-sheet-title" id="' + SHEET_ID + '-t"></p><button type="button" class="if-iconbtn" data-sheet-close aria-label="Close">' + icon('x') + '</button></div><div class="rp-pt-sheet-body"></div></div>');
    U.init(MAIN); U.init($('#' + SHEET_ID));

    var input = $('#rp-find'), body = $('#rp-body'), countEl = $('#rp-count'), sel = $('#rp-rating');
    var gCat = $('.rp-cats'), gZone = $('.rp-zones'), gGroup = $('.rp-group'), gView = $('.rp-view'), listSec = $('#rp-list'), listHost = $('#rp-list-body');
    input.value = st.q;
    $('a[href="#csv"]', MAIN).addEventListener('click', function (e) { e.preventDefault(); if (env.onCsv) env.onCsv(); });

    function qHit(a) { var q = st.q.toLowerCase(); return !q || a.name.toLowerCase().indexOf(q) >= 0; }
    function passes(a) { return (st.cat === 'all' || a.category === st.cat) && (st.zone === 'all' || zoneOf(a.pdYearly) === st.zone) && (st.rating === 'any' || ratingKey(a) === st.rating); }
    function filtered() { return ASSETS.filter(function (a) { return passes(a) && qHit(a); }); }
    function syncURL() {
      try {
        var p = new URLSearchParams();
        if (st.q) p.set('q', st.q); if (st.cat !== 'all') p.set('cat', st.cat); if (st.zone !== 'all') p.set('zone', st.zone);
        if (st.rating !== 'any') p.set('rating', st.rating); if (st.group !== 'rating') p.set('group', st.group); if (st.view !== 'dots') p.set('fig', st.view); if (param('view') === 'list') p.set('view', 'list');
        var s = p.toString(); window.history.replaceState(window.history.state, '', window.location.pathname + (s ? '?' + s : ''));
      } catch (e) { /* storage or history blocked */ }
    }
    function render() {
      var hits = filtered();
      countEl.textContent = hits.length + ' of ' + ASSETS.length + ' assets' + (st.q && hits.length === 1 ? '. Press Enter to open ' + hits[0].name + '.' : '');
      var bars = st.view === 'bars';
      $('#rp-dv-t').textContent = bars ? 'Default risk, yearly and quarterly' : st.group === 'category' ? 'Default risk by category' : 'Default risk by Credora rating';
      $('.rp-group-f').hidden = bars;
      $('.dv-legend').hidden = !hits.length;
      $$('.dv-legend-b').forEach(function (b) { var c = b.getAttribute('data-cat'); b.setAttribute('aria-pressed', String(st.cat === c)); b.classList.toggle('is-off', st.cat !== 'all' && st.cat !== c); });
      if (!hits.length) { body.innerHTML = emptyHTML(); $('[data-clear]', body).addEventListener('click', clearAll); }
      else if (bars) body.innerHTML = barsHTML(hits, { noToAll: true });
      else drawChart(body, ASSETS.filter(passes), st, qHit);
      drawBoardList(hits);
      syncURL();
    }
    function drawBoardList(hits, keepFocus) {
      listSec.hidden = !hits.length;
      $('#rp-list-h').textContent = hits.length === ASSETS.length ? 'All ' + ASSETS.length + ' assets.' : hits.length + ' of ' + ASSETS.length + ' assets.';
      if (hits.length) drawList(listHost, hits, st, keepFocus);
    }
    function emptyHTML() { return '<div class="ef-empty dv-empty"><p class="ef-empty-title">No asset matches.</p><p>' + esc(st.q ? 'Nothing called “' + st.q + '” fits these filters.' : 'No asset fits these filters together.') + '</p><button type="button" class="ef-btn ef-btn--secondary" data-clear>Clear filters</button></div>'; }
    function clearAll() {
      st.q = ''; st.cat = 'all'; st.zone = 'all'; st.rating = 'any'; input.value = ''; sel.value = 'any';
      setRadio(gCat, 'all'); setRadio(gZone, 'all'); render(); input.focus();
    }
    input.addEventListener('input', function () { st.q = input.value.trim(); render(); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { var h = filtered(); if (st.q && h.length === 1) env.go(assetHref(h[0].name)); else if (st.q && !h.length) U.shake($('.rp-find'), 'No asset by that name'); }
      if (e.key === 'Escape' && input.value) { input.value = ''; st.q = ''; render(); }
    });
    owned(function () {
      U.radios(gCat, function (v) { st.cat = v; render(); });
      U.radios(gZone, function (v) { st.zone = v; render(); });
      U.radios(gGroup, function (v) { st.group = v; st.focus = null; render(); });
      U.radios(gView, function (v) { st.view = v; st.focus = null; render(); });
    });
    sel.addEventListener('change', function () { st.rating = sel.value; render(); });
    $$('.dv-legend-b').forEach(function (b) { b.addEventListener('click', function () { var c = b.getAttribute('data-cat'); st.cat = st.cat === c ? 'all' : c; setRadio(gCat, st.cat); render(); }); });
    listHost.addEventListener('rp:sort', function () { drawBoardList(filtered(), true); });
    render();
    if (window.ResizeObserver) { var lw = body.clientWidth; watch(new ResizeObserver(function () { if (!MAIN.isConnected) return; if (Math.abs(body.clientWidth - lw) > 4) { lw = body.clientWidth; render(); } })).observe(body); }
    if (param('view') === 'list') requestAnimationFrame(function () { listSec.scrollIntoView({ block: 'start' }); });
    oddsChart($('.rp-odds', MAIN)); gapChart($('.rp-gap', MAIN));
    playOnce($('#rp-moved'), $('.rp-odds', MAIN), 1400);
    playOnce($('#rp-ends'), $('.rp-ends', MAIN), 1100);
    playOnce($('#rp-split'), $('.rp-gap', MAIN), 1100);
  }

  /* ---------- Ticker (board): each asset's yearly risk and its move since the first history point, right to left ---------- */
  function ticker() {
    var el = doc.createElement('div');
    el.className = 'rp-tick'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Yearly default risk of every asset');
    MAIN.parentNode.insertBefore(el, MAIN);
    undo.push(function () { if (el.parentNode) el.parentNode.removeChild(el); });
    var items = byPd.slice().reverse(), head = '<li class="rp-tick-k">' + esc('Per year' + (HIST.from ? ' · since ' + shortDay(HIST.from) : '')) + '</li><li class="rp-tick-k">' + esc(env.snapshotLabel) + '</li>';
    function li(a, copy) {
      var z = zoneOf(a.pdYearly);
      return '<li><a class="rp-tick-i" data-zone="' + z + '" href="' + assetHref(a.name) + '"' + (copy ? ' tabindex="-1"' : '') + '>' +
        '<i aria-hidden="true"></i><span class="rp-tick-n">' + esc(a.name) + '</span> <b>' + esc(pctY(a.pdYearly)) + '</b> <span class="rp-tick-c">' + esc(ppText(ppChange(a))) + '</span></a></li>';
    }
    // Each copy repeats the set until it is wider than the strip, so translating by one copy loops without a seam
    function list(reps, copy) {
      var h = '';
      for (var k = 0; k < reps; k++) h += (copy ? head.replace(/<li/g, '<li aria-hidden="true"') : head) + items.map(function (a) { return li(a, copy); }).join('');
      return '<ul class="rp-tick-list"' + (copy ? ' aria-hidden="true"' : '') + '>' + h + '</ul>';
    }
    el.innerHTML = '<div class="rp-tick-track">' + list(1) + '</div>';
    var track = el.firstElementChild, reps = 1, still = null, mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    function fit(force) {
      var setW = track.firstElementChild.offsetWidth / reps, r = mq.matches ? 1 : Math.max(1, Math.ceil(el.clientWidth / Math.max(1, setW)));
      if (!force && r === reps && still === mq.matches) return;
      reps = r; still = mq.matches;
      track.innerHTML = list(r) + (still ? '' : list(r, true));
      // About 40 px a second, whatever the copy's width
      track.style.setProperty('--tick-dur', Math.round(track.firstElementChild.offsetWidth / 40) + 's');
    }
    fit();
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(function () { if (el.isConnected) fit(true); });
    mqOn(mq, function () { fit(); });
    if (window.ResizeObserver) watch(new ResizeObserver(function () { fit(); })).observe(el); else on(window, 'resize', function () { fit(); });
    var seen = true;
    function hold() { el.classList.toggle('is-paused', !seen || doc.hidden); }
    if ('IntersectionObserver' in window) watch(new IntersectionObserver(function (es) { seen = es[0].isIntersecting; hold(); })).observe(el);
    on(doc, 'visibilitychange', hold);
  }

  /* ---------- Board sections under the chart ---------- */
  // Adds .is-in once the object is half in view (or fills half the viewport), then .is-done when its entrance has ended
  function playOnce(sec, obj, total) {
    if (!sec || !obj) return;
    function go() { sec.classList.add('is-in'); later(function () { sec.classList.add('is-done'); }, rm() ? 0 : total); }
    if (rm() || !window.IntersectionObserver) { go(); return; }
    var io = watch(new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting || (e.intersectionRatio < 0.5 && e.intersectionRect.height < window.innerHeight * 0.5)) return;
        io.disconnect(); go();
      });
    }, { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5] }));
    io.observe(obj);
  }
  function secMore(label, href) { return '<p class="rp-msec-more"><a class="rp-more" href="' + esc(href) + '">' + esc(label) + ' <span aria-hidden="true">→</span></a></p>'; }
  function secHead(id, h) { return '<div class="rp-sec-head"><h2 class="if-h2" id="' + id + '">' + esc(h) + '</h2>' + snapHTML() + '</div>'; }
  // Three significant figures under 0.1%, so 0.037% and 0.035% stay apart
  function pctS(v) { var p = v * 100; return (p < 0.1 ? p.toFixed(3) : p.toFixed(2)) + '%'; }
  var WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
  function oddsData() {
    var P = R.period, last = Date.parse(P.lastTrade) + 3600000;
    var pts = HIST.times.map(function (t, i) { return [Date.parse(t), 1 - HIST.noToAllYearly[i]]; });
    // Riskline: history points are the moments a price moved (model.ts); the first is the opening price, the last the close
    var trades = pts.filter(function (p, i) { return i > 0 && i < pts.length - 1 && p[0] <= last; });
    return { pts: pts, trades: trades, x0: Date.parse(P.marketOpened), x1: Math.max(Date.parse(P.tradingEnds), pts.length ? pts[pts.length - 1][0] : 0) };
  }
  /* splitData(): each rated asset's place in Credora's order (best first) and in the market's (lowest risk first), among rated assets only.
     Tied assets share the span of places the tie covers; gap = places between the two spans, 0 when they overlap, negative when the market's place is safer */
  function splitData() {
    var rated = ASSETS.filter(function (a) { return ratingKey(a) !== NOT_RATED; });
    function spans(key) {
      var o = {};
      rated.forEach(function (a) { var k = key(a), lo = 1, n = 0; rated.forEach(function (b) { var kb = key(b); if (kb < k) lo++; else if (kb === k) n++; }); o[a.name] = [lo, lo + n - 1]; });
      return o;
    }
    var cs = spans(ratingRank), ms = spans(function (a) { return a.pdYearly; });
    var rows = rated.map(function (a) { var c = cs[a.name], m = ms[a.name]; return { a: a, cr: c, mk: m, gap: m[0] > c[1] ? m[0] - c[1] : c[0] > m[1] ? m[1] - c[0] : 0 }; });
    // Equal gaps put the riskier asset first
    var off = rows.filter(function (x) { return x.gap; }).sort(function (x, y) { return Math.abs(y.gap) - Math.abs(x.gap) || y.a.pdYearly - x.a.pdYearly; });
    return { n: rated.length, rows: off, agree: rows.length - off.length, unrated: ASSETS.length - rated.length, max: off.length ? Math.abs(off[0].gap) : 1 };
  }
  function places(s) { return s[0] === s[1] ? 'place ' + s[0] : 'places ' + s[0] + '–' + s[1]; }
  function gapLabel(x, n) { return x.a.name + ': Credora ' + rating(x.a) + ', ' + places(x.cr) + ' of ' + n + '; market ' + pctY(x.a.pdYearly) + ', ' + places(x.mk) + '; ' + Math.abs(x.gap) + (Math.abs(x.gap) === 1 ? ' place ' : ' places ') + (x.gap < 0 ? 'safer' : 'riskier') + ' by the market'; }
  // Diverging bars: one block per place of gap, safer to the left of the axis, riskier to the right
  function gapHTML(sd) {
    var TOP = 3, axis = '';
    for (var p = 1; p <= sd.max; p++) axis += '<span style="--x:' + (p / sd.max).toFixed(4) + '">' + p + '</span>';
    return '<div class="rp-gap" style="--n:' + sd.max + '">' +
      '<p class="rp-gap-head" aria-hidden="true"><span>← Market says safer</span><span>Market says riskier →</span></p>' +
      '<ol class="rp-gap-rows">' + sd.rows.map(function (x, i) {
        var g = Math.abs(x.gap), side = x.gap < 0 ? 'safer' : 'riskier', bar = '<span class="rp-gap-bar" style="--k:' + (g / sd.max).toFixed(4) + ';--g:' + g + '"><i></i></span>', nm = '<span class="rp-gap-n">' + esc(x.a.name) + '</span>';
        return '<li data-side="' + side + '"' + (i < TOP ? ' class="is-top"' : '') + ' style="--i:' + i + '"><a href="' + assetHref(x.a.name) + '" data-sym="' + esc(x.a.name) + '" aria-label="' + esc(gapLabel(x, sd.n)) + '">' +
          '<span class="rp-gap-l">' + (side === 'safer' ? nm + bar : '') + '</span><span class="rp-gap-r">' + (side === 'riskier' ? bar + nm : '') + '</span></a></li>';
      }).join('') + '</ol>' +
      '<p class="rp-gap-agree"><span><b>' + sd.agree + '</b> agree</span>' + (sd.unrated ? '<span><b>' + sd.unrated + '</b> unrated</span>' : '') + '</p>' +
      '<div class="rp-gap-axis" aria-hidden="true"><span class="rp-gap-l">' + axis + '</span><span class="rp-gap-r">' + axis + '</span></div>' +
      '<p class="rp-gap-cap" aria-hidden="true">Places apart</p></div>';
  }
  function oddsSection(cls, play, more) {
    var od = oddsData(), line;
    // Riskline: the history API buckets prices every 4 hours, so a point is a move, not one trade
    if (od.trades.length) {
      var t0 = new Date(od.trades[0][0]), t1 = new Date(od.trades[od.trades.length - 1][0]);
      var tradeSpan = (t0.getUTCMonth() === t1.getUTCMonth() ? t0.getUTCDate() : shortDay(t0)) + ' to ' + shortDay(t1);
      var n = od.trades.length;
      line = (WORDS[n] || n) + (n === 1 ? ' price move, ' + shortDay(t0) : ' price moves, ' + tradeSpan) + (od.pts.length && od.trades[n - 1][0] < od.pts[od.pts.length - 1][0] ? '; flat since' : '');
    } else line = META.historyFailed ? 'The price history could not be loaded.' : 'No price moves since the market opened';
    return '<section class="' + cls + '" id="rp-moved"' + (play ? ' data-play' : '') + ' aria-labelledby="rp-moved-h">' + secHead('rp-moved-h', 'How the odds moved in ' + QUARTER + '.') +
      '<p class="rp-msec-line">' + esc(line) + '</p>' +
      '<div class="rp-odds"></div>' + (more || '') + '</section>';
  }
  function boardSections() {
    var risky = byPd.slice(-3).reverse(), safe = byPd.slice(0, 3).reverse(), sd = splitData(), widest = sd.rows.length ? sd.rows[0].a : null;
    function endRow(a, i) {
      var z = zoneOf(a.pdYearly), r = rating(a);
      return '<li data-zone="' + z + '" style="--w:' + logW(a.pdYearly).toFixed(2) + '%;--i:' + i + '"><a href="' + assetHref(a.name) + '">' + esc(a.name) + '</a>' +
        '<span class="rp-ends-track" aria-hidden="true"><i></i></span><b>' + esc(pctS(a.pdYearly)) + '</b>' + zoneChip(z) + '<span class="rp-ends-cr">' + esc(r ? 'Credora ' + r : 'Not rated') + '</span></li>';
    }
    var ticks = [0.0001, 0.001, 0.01, 0.1];
    return '<section class="rp-msec" id="rp-split" data-play aria-labelledby="rp-split-h">' + secHead('rp-split-h', 'Where the market and Credora disagree.') + gapHTML(sd) +
        (widest ? secMore(widest.name + ', the widest gap', assetHref(widest.name)) : '') + '</section>' +
      '<section class="rp-msec" id="rp-ends" data-play aria-labelledby="rp-ends-h">' + secHead('rp-ends-h', 'Riskiest and safest.') +
        '<div class="rp-ends"><p class="rp-ends-k">Riskiest</p><ol>' + risky.map(endRow).join('') + '</ol>' +
        '<p class="rp-ends-k">Safest</p><ol>' + safe.map(function (a, i) { return endRow(a, i + 3); }).join('') + '</ol>' +
        '<div class="rp-ends-axis" aria-hidden="true"><span class="rp-ends-track">' + ticks.map(function (t) { return '<span style="--x:' + logW(t).toFixed(2) + '%">' + esc(tickPct(t)) + '</span>'; }).join('') + '</span></div>' +
        '<p class="rp-ends-cap">Yearly chance of default, log scale</p></div>' +
        secMore(risky[0].name + ', the riskiest', assetHref(risky[0].name)) + '</section>' +
      '<section class="rp-msec" id="rp-list" aria-labelledby="rp-list-h">' + secHead('rp-list-h', 'All ' + ASSETS.length + ' assets.') + '<div id="rp-list-body"></div></section>' +
      oddsSection('rp-msec', true, secMore('History', HISTORY));
  }
  // Riskline: the winner's log domain, widened if a live PD falls outside it
  var ENDS_DOM = [Math.min(0.0001, Y_DOM[0]), Math.max(0.3, Y_DOM[1])];
  function logW(v) { var a = Math.log10(ENDS_DOM[0]), b = Math.log10(ENDS_DOM[1]); return Math.max(0, Math.min(1, (Math.log10(v) - a) / (b - a))) * 100; }

  /* oddsChart(el): chance that at least one asset defaults within a year, a step line from market open to quarter close.
     With ChartKit the time axis zooms and pans; once zoomed, the y axis fits the values in view */
  function oddsChart(el) {
    if (!el) return;
    var d = oddsData(), pts = d.pts;
    if (!pts.length) { el.innerHTML = '<p class="rp-hist-empty">The price history could not be loaded.</p>'; return; }
    var end = pts[pts.length - 1], CK = window.ChartKit, ALL = d.x1 - d.x0;
    // Riskline: the winner's 50–60% band, in 5-point steps around the live values
    var vals = pts.map(function (p) { return p[1]; }), vlo = Math.min.apply(null, vals), vhi = Math.max.apply(null, vals);
    var FULL = [Math.floor((vlo - 0.01) / 0.05) * 0.05, Math.ceil((vhi + 0.01) / 0.05) * 0.05], FULL_T = [];
    for (var ft = FULL[0]; ft <= FULL[1] + 1e-9; ft += 0.05) FULL_T.push(+ft.toFixed(4));
    var lastT = d.trades.length ? d.trades[d.trades.length - 1][0] : pts[0][0];
    var dom = [d.x0, d.x1], geo = null, at = null, idx = -1, tip = null, z = null, clip = 'rp-odds-clip-' + (++oddsChart.n);
    el.setAttribute('role', 'group');
    el.setAttribute('aria-label', 'Chance at least one of the ' + ASSETS.length + ' assets defaults within a year: ' + pctY(pts[0][1]) + ' on ' + day(new Date(pts[0][0])) + ', ' + pctY(end[1]) + (d.trades.length ? ' after the last price move on ' + day(new Date(lastT)) : '') + ', unchanged to ' + day(new Date(d.x1)) + '.' + (CK ? ' Arrow keys step through the prices; plus and minus zoom.' : ''));
    el.innerHTML = '<div class="rp-odds-plot"></div>';
    var host = el.firstChild;
    function valAt(t) { var v = null; pts.forEach(function (p) { if (p[0] <= t) v = p[1]; }); return v; }
    function zoomed() { return dom[1] - dom[0] < ALL * 0.999; }
    function yDom() {
      if (!zoomed()) return FULL;
      var vs = pts.filter(function (p) { return p[0] >= dom[0] && p[0] <= dom[1]; }).map(function (p) { return p[1]; }), v0 = valAt(dom[0]);
      if (v0 != null) vs.push(v0);
      if (!vs.length) return FULL;
      var lo = Math.min.apply(null, vs), hi = Math.max.apply(null, vs), pad = Math.max((hi - lo) * 0.2, 0.002);
      return [lo - pad, hi + pad];
    }
    function draw() {
      var W = Math.max(280, host.clientWidth || 900), narrow = W < 520, T = CK ? 32 : 14, H = (narrow ? 200 : 220) + T - 14, L = 40, Rt = narrow ? 60 : 76, Bt = H - 28;
      var a = dom[0], b = dom[1], Y = yDom(), zm = zoomed();
      function px(t) { return L + (t - a) / (b - a) * (W - L - Rt); }
      function py(v) { return Bt - (v - Y[0]) / (Y[1] - Y[0]) * (Bt - T); }
      var yt = zm ? U.charts.ticks(Y[0], Y[1], 3).filter(function (t) { return t >= Y[0] && t <= Y[1]; }) : FULL_T;
      var st = yt.length > 1 ? (yt[1] - yt[0]) * 100 : 1, dg = st >= 0.999 ? 0 : st >= 0.0999 ? 1 : 2, g = '';
      yt.forEach(function (t) { var y = py(t).toFixed(1); g += '<line class="rp-grid" x1="' + L + '" x2="' + (W - Rt) + '" y1="' + y + '" y2="' + y + '"/><text x="' + (L - 8) + '" y="' + (+y + 4) + '" text-anchor="end">' + (t * 100).toFixed(dg) + '%</text>'; });
      var xt;
      if (!zm) xt = [[d.x0, 'start'], [lastT, 'middle'], [d.x1, 'end']].filter(function (t, i) { return !(narrow && i === 1) && !(i === 1 && !d.trades.length); }).map(function (t) { return [t[0], t[1], shortDay(new Date(t[0]))]; });
      else {
        var n = narrow ? 2 : 4, fine = b - a < 3 * 864e5; xt = [];
        for (var i = 0; i <= n; i++) { var tt = a + (b - a) * i / n; xt.push([tt, i === 0 ? 'start' : i === n ? 'end' : 'middle', shortDay(new Date(tt)) + (fine ? ' ' + hhmm(tt) : '')]); }
      }
      g += xt.map(function (t) { return '<text x="' + px(t[0]).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="' + t[1] + '">' + esc(t[2]) + '</text>'; }).join('');
      var path = '';
      pts.forEach(function (p, i) { var x = px(p[0]).toFixed(1), y = py(p[1]).toFixed(1); path += i ? 'H' + x + 'V' + y : 'M' + x + ' ' + y; });
      var dots = d.trades.map(function (p) { return '<circle class="rp-odds-dot" cx="' + px(p[0]).toFixed(1) + '" cy="' + py(p[1]).toFixed(1) + '" r="3.5"/>'; }).join('');
      var vb = valAt(b), vEnd = zm && vb != null ? vb : end[1];
      host.innerHTML = '<svg class="rp-chart-svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" aria-hidden="true">' +
        '<defs><clipPath id="' + clip + '"><rect x="' + (L - 1) + '" y="0" width="' + (W - L - Rt + 2) + '" height="' + (Bt + 1) + '"/></clipPath></defs>' + g +
        '<line class="rp-axis" x1="' + L + '" x2="' + (W - Rt) + '" y1="' + Bt + '" y2="' + Bt + '"/>' +
        '<g clip-path="url(#' + clip + ')"><g class="rp-odds-line"><path class="rp-line" d="' + path + '"/><circle class="rp-odds-start" cx="' + px(pts[0][0]).toFixed(1) + '" cy="' + py(pts[0][1]).toFixed(1) + '" r="3"/>' + dots +
        '<text class="rp-odds-v0" x="' + (px(pts[0][0]) + 8).toFixed(1) + '" y="' + (py(pts[0][1]) - 8).toFixed(1) + '">' + esc(pctY(pts[0][1])) + '</text></g></g>' +
        '<text class="rp-odds-end" x="' + (W - Rt + 8) + '" y="' + (py(vEnd) + 5).toFixed(1) + '">' + esc(pctY(vEnd)) + '</text>' +
        '<g class="rp-odds-cross" visibility="hidden"><line y1="' + T + '" y2="' + Bt + '"/><circle r="4.5"/></g></svg>';
      geo = { L: L, W: W, Rt: Rt, px: px, py: py };
      if (at != null) show(at);
    }
    function offset() { var r = host.getBoundingClientRect(), br = el.getBoundingClientRect(); return { x: r.left - br.left, y: r.top - br.top }; }
    function show(t) {
      var v = valAt(t), cross = $('.rp-odds-cross', host);
      if (v == null || !geo || t < dom[0] || t > dom[1]) { hide(); return; }
      at = t;
      var x = geo.px(t), y = geo.py(v), o = offset(), trade = pts.some(function (p) { return p[0] === t; });
      cross.setAttribute('visibility', 'visible');
      $('line', cross).setAttribute('x1', x.toFixed(1)); $('line', cross).setAttribute('x2', x.toFixed(1));
      $('circle', cross).setAttribute('cx', x.toFixed(1)); $('circle', cross).setAttribute('cy', y.toFixed(1));
      if (tip) tip.show(o.x + x, o.y + y, '<span class="ck-k">' + esc(day(new Date(t)) + (trade || dom[1] - dom[0] < 3 * 864e5 ? ' · ' + hhmm(t) + ' UTC' : '')) + '</span><span>Any default <b>' + esc(pctY(v)) + '</b></span>');
    }
    function hide() { at = null; var c = $('.rp-odds-cross', host); if (c) c.setAttribute('visibility', 'hidden'); if (tip) tip.hide(); }
    draw();
    if (CK) {
      z = CK.zoom(el, { x0: d.x0, x1: d.x1, minSpan: 6 * 3600000, plot: function () { if (!geo) return null; var o = offset(); return { left: o.x + geo.L, right: o.x + geo.W - geo.Rt }; }, onChange: function (a, b) { dom = [a, b]; draw(); } });
      tip = CK.tip(el);
      // A pointer within 12 px of a price point snaps to it
      el.addEventListener('pointermove', function (e) {
        if (e.target.closest('.ck-bar') || !geo) return;
        var o = offset(), x = e.clientX - el.getBoundingClientRect().left - o.x, t = z.toX(e.clientX - el.getBoundingClientRect().left), near = null;
        pts.forEach(function (p) { if (Math.abs(geo.px(p[0]) - x) < 12 && (!near || Math.abs(geo.px(p[0]) - x) < Math.abs(geo.px(near[0]) - x))) near = p; });
        if (x < geo.L || x > geo.W - geo.Rt) { hide(); return; }
        show(near ? near[0] : t);
      });
      el.addEventListener('pointerleave', hide);
      el.addEventListener('keydown', function (e) {
        var k = e.key, j = idx;
        if (k === 'ArrowRight') j = Math.min(pts.length - 1, idx + 1); else if (k === 'ArrowLeft') j = idx < 0 ? pts.length - 1 : Math.max(0, idx - 1);
        else if (k === 'Home') j = 0; else if (k === 'End') j = pts.length - 1; else if (k === 'Escape') { hide(); return; } else return;
        e.preventDefault(); idx = j;
        var t = pts[j][0], span = dom[1] - dom[0];
        if (t < dom[0] || t > dom[1]) { dom = [t - span / 2, t + span / 2]; z.set(dom[0], dom[1]); }
        at = t; show(t);
      });
      el.addEventListener('focusout', function (e) { if (!el.contains(e.relatedTarget)) { idx = -1; hide(); } });
    }
    if (window.ResizeObserver) { var lw = host.clientWidth; watch(new ResizeObserver(function () { if (Math.abs(host.clientWidth - lw) > 4) { lw = host.clientWidth; draw(); } })).observe(host); }
  }
  oddsChart.n = 0;

  /* gapChart(box): the readout for the diverging gap bars rendered by gapHTML */
  function gapChart(box) {
    if (!box || !window.ChartKit) return;
    var sd = splitData(), tip = ChartKit.tip(box), by = {};
    sd.rows.forEach(function (x) { by[x.a.name] = x; });
    function html(x) {
      return '<span><b>' + esc(x.a.name) + '</b></span>' +
        '<span><span class="ck-k">Credora</span> ' + esc(rating(x.a) + ' · ' + places(x.cr) + ' of ' + sd.n) + '</span>' +
        '<span><span class="ck-k">Market</span> ' + esc(pctY(x.a.pdYearly) + ' · ' + places(x.mk) + ' of ' + sd.n) + '</span>';
    }
    function showAt(a, cx) {
      var x = by[a.getAttribute('data-sym')]; if (!x) return;
      var br = box.getBoundingClientRect(), bar = $('.rp-gap-bar i', a).getBoundingClientRect(), r = a.getBoundingClientRect();
      tip.show(cx != null ? cx - br.left : (x.gap < 0 ? bar.left : bar.right) - br.left, r.top - br.top + 4, html(x));
    }
    box.addEventListener('pointermove', function (e) { var a = e.target.closest('a[data-sym]'); if (a && e.pointerType === 'mouse') showAt(a, e.clientX); else tip.hide(); });
    box.addEventListener('pointerleave', function () { tip.hide(); });
    box.addEventListener('focusin', function (e) { var a = e.target.closest('a[data-sym]'); if (a) showAt(a); });
    box.addEventListener('focusout', function () { tip.hide(); });
  }

  /* drawChart(host, shown, st, isHit): log pd axis against an ordinal axis (rating or category); rows instead of columns under 600px */
  function drawChart(host, shown, st, isHit) {
    var W = Math.max(300, host.clientWidth || 1216), flip = W < 600, byCat = st.group === 'category';
    var groups = byCat ? CATS.map(function (c) { return { key: c.id, label: c.label.replace(/ based$/i, ''), n: 0 }; }) : RATINGS.concat([NOT_RATED]).map(function (k) { return { key: k, label: ratingWord(k), n: 0 }; });
    var keyOf = byCat ? function (a) { return a.category; } : ratingKey;
    var l0 = Math.log10(Y_DOM[0]), l1 = Math.log10(Y_DOM[1]);
    function lg(v) { return Math.log10(Math.min(Y_DOM[1], Math.max(Y_DOM[0], v))); }
    var pts = shown.map(function (a) { var gi = 0; groups.forEach(function (g, i) { if (g.key === keyOf(a)) gi = i; }); groups[gi].n++; return { a: a, g: gi, hit: isHit(a) }; });
    var hasQ = !!st.q, H, L, Rt, T, Bt, axisPos, band = [];
    // Beeswarm: within a group, place in pd order; each point takes the first ±DODGE step clear of those already placed
    function swarm(along, maxK) {
      var lanes = groups.map(function () { return 0; });
      groups.forEach(function (g, gi) {
        var placed = [];
        pts.filter(function (p) { return p.g === gi; }).sort(function (x, y) { return y.a.pdYearly - x.a.pdYearly; }).forEach(function (p) {
          var v = along(p.a.pdYearly), k = 0;
          for (var s = 0; s <= 2 * maxK; s++) { var kk = s === 0 ? 0 : (s % 2 ? (s + 1) / 2 : -s / 2); if (!placed.some(function (q) { return Math.hypot(q.v - v, (q.k - kk) * DODGE) < DODGE; })) { k = kk; break; } k = kk; }
          placed.push({ v: v, k: k }); p.k = k; lanes[gi] = Math.max(lanes[gi], Math.abs(k));
        });
      });
      return lanes;
    }
    var g = '', ticks = (flip ? Y_TICKS_SM : Y_TICKS).filter(function (t) { return t >= Y_DOM[0] && t <= Y_DOM[1]; });
    if (!flip) {
      L = 76; Rt = 112; T = 12; H = 560; Bt = H - 64;
      var py = function (v) { return T + (l1 - lg(v)) / (l1 - l0) * (Bt - T); }, cw = (W - L - Rt) / groups.length;
      swarm(py, Math.max(1, Math.floor((cw / 2 - 10) / DODGE)));
      pts.forEach(function (p) { p.x = L + cw * (p.g + 0.5) + p.k * DODGE; p.y = py(p.a.pdYearly); });
      ZONES.forEach(function (z) {
        var top = py(Math.min(z.toPct / 100, Y_DOM[1])), bot = py(Math.max(z.fromPct / 100, Y_DOM[0]));
        g += '<rect class="dv-band" data-zone="' + z.id + '" x="' + L + '" y="' + top.toFixed(1) + '" width="' + (W - L - 4) + '" height="' + (bot - top).toFixed(1) + '"/>' +
          '<text class="dv-band-l" x="' + (W - 12) + '" y="' + (top + 18).toFixed(1) + '" text-anchor="end">' + esc(zoneWord(z.id) + ' ' + zoneRange(z)) + '</text>';
      });
      ticks.forEach(function (t) { var y = py(t).toFixed(1); g += '<line class="dv-grid" x1="' + L + '" x2="' + (W - Rt) + '" y1="' + y + '" y2="' + y + '"/><text class="dv-axis" x="' + (L - 10) + '" y="' + (+y + 4) + '" text-anchor="end">' + esc(tickPct(t)) + '</text>'; });
      groups.forEach(function (gr, i) {
        var x = L + cw * (i + 0.5);
        if (i) g += '<line class="dv-grid dv-grid-v" x1="' + (L + cw * i).toFixed(1) + '" x2="' + (L + cw * i).toFixed(1) + '" y1="' + T + '" y2="' + Bt + '"/>';
        g += '<text class="dv-axis dv-axis-g" x="' + x.toFixed(1) + '" y="' + (Bt + 20) + '" text-anchor="middle">' + esc(gr.label) + '</text><text class="dv-axis dv-axis-n" x="' + x.toFixed(1) + '" y="' + (Bt + 36) + '" text-anchor="middle">' + gr.n + '</text>';
      });
      g += '<line class="dv-axis-line" x1="' + L + '" x2="' + (W - Rt) + '" y1="' + Bt + '" y2="' + Bt + '"/>' +
        '<text class="dv-axis-label" x="' + ((L + W - Rt) / 2).toFixed(1) + '" y="' + (H - 4) + '" text-anchor="middle">' + esc(byCat ? 'Category' : 'Credora rating (best → worst) · number of assets under each') + '</text>' +
        '<text class="dv-axis-label" transform="translate(16 ' + ((T + Bt) / 2).toFixed(1) + ') rotate(-90)" text-anchor="middle">Yearly chance of default, market price (log scale)</text>';
    } else {
      L = 60; Rt = 10; T = 30;
      var px = function (v) { return L + (lg(v) - l0) / (l1 - l0) * (W - L - Rt); };
      var lanes = swarm(px, 3), rowH = lanes.map(function (n) { return Math.max(44, (2 * n + 1) * DODGE + 18); }), rowY = [], acc = T;
      rowH.forEach(function (h, i) { rowY[i] = acc; acc += h; }); Bt = acc; H = Bt + 44;
      pts.forEach(function (p) { p.x = px(p.a.pdYearly); p.y = rowY[p.g] + rowH[p.g] / 2 + p.k * DODGE; });
      var ab = { low: 'Low', moderate: 'Mod.', high: 'High', critical: 'Crit.' };
      ZONES.forEach(function (z) {
        var x0 = px(Math.max(z.fromPct / 100, Y_DOM[0])), x1 = px(Math.min(z.toPct / 100, Y_DOM[1]));
        g += '<rect class="dv-band" data-zone="' + z.id + '" x="' + x0.toFixed(1) + '" y="' + (T - 22) + '" width="' + (x1 - x0).toFixed(1) + '" height="' + (Bt - T + 22) + '"/>' +
          '<text class="dv-band-l" x="' + ((x0 + x1) / 2).toFixed(1) + '" y="' + (T - 8) + '" text-anchor="middle">' + esc(ab[z.id] || zoneWord(z.id)) + '</text>';
      });
      ticks.forEach(function (t) { var x = px(t).toFixed(1); g += '<line class="dv-grid" x1="' + x + '" x2="' + x + '" y1="' + T + '" y2="' + Bt + '"/><text class="dv-axis" x="' + x + '" y="' + (Bt + 16) + '" text-anchor="middle">' + esc(tickPct(t)) + '</text>'; });
      groups.forEach(function (gr, i) {
        if (i) g += '<line class="dv-grid dv-grid-v" x1="0" x2="' + (W - Rt) + '" y1="' + rowY[i] + '" y2="' + rowY[i] + '"/>';
        var cy = rowY[i] + rowH[i] / 2;
        g += '<text class="dv-axis dv-axis-g" x="0" y="' + (cy - 1).toFixed(1) + '">' + esc(gr.label) + '</text><text class="dv-axis dv-axis-n" x="0" y="' + (cy + 13).toFixed(1) + '">' + gr.n + ' asset' + (gr.n === 1 ? '' : 's') + '</text>';
      });
      g += '<line class="dv-axis-line" x1="' + L + '" x2="' + (W - Rt) + '" y1="' + Bt + '" y2="' + Bt + '"/>' +
        '<text class="dv-axis-label" x="' + (W - Rt) + '" y="' + (H - 4) + '" text-anchor="end">Yearly chance of default (log scale)</text>';
    }
    // Keyboard order: highest pd first within each group
    var order = pts.slice().sort(function (x, y) { return y.a.pdYearly - x.a.pdYearly; });
    var nav = order.filter(function (p) { return !hasQ || p.hit; });
    var active = nav.filter(function (p) { return p.a.name === st.focus; })[0] || nav[0];
    var dots = order.map(function (p, i) {
      var nm = p.a.name, d = p.hit || !hasQ ? '' : ' is-dim';
      return '<a class="dv-pt' + d + '" href="' + assetHref(nm) + '" data-sym="' + esc(nm) + '" data-cat="' + p.a.category + '" tabindex="' + (p === active ? 0 : -1) + '" aria-label="' + esc(ptLabel(p.a)) + '" style="--d:' + i * 12 + 'ms">' +
        '<circle class="dv-hit" cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + (flip ? 11 : 9) + '"/><circle class="dv-ring" cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="11"/>' +
        '<circle class="dv-dot" cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="7"/></a>';
    }).join('');
    var enter = !st.entered && !rm(); st.entered = true;
    var label = (byCat ? 'Assets by category' : 'Assets by Credora rating') + ' and yearly default risk. Arrow keys move between assets; Enter opens one.';
    host.innerHTML = '<div class="dv-plot"><svg class="dv-svg' + (enter ? ' is-enter' : '') + (flip ? ' is-flip' : '') + '" viewBox="0 0 ' + W + ' ' + H + '" width="100%" height="' + H + '" role="group" aria-label="' + esc(label) + '">' +
      '<g aria-hidden="true">' + g + '</g><g class="dv-pts">' + dots + '</g><g class="dv-labels" aria-hidden="true"></g></svg>' +
      '<div class="dv-tip" role="tooltip" id="rp-tip" hidden></div></div>' +
      (flip ? '<p class="dv-note">Bands: ' + ZONES.map(function (z) { return esc(zoneWord(z.id) + ' ' + zoneRange(z)); }).join(' · ') + '. Rows: ' + (byCat ? 'category' : 'Credora rating, best at the top') + '.</p>' : '');
    var tipSide = null, svg = $('svg', host), labels = $('.dv-labels', svg), tip = $('.dv-tip', host);
    var elOf = {}; $$('.dv-pt', svg).forEach(function (el) { elOf[el.getAttribute('data-sym')] = el; });
    var ptOf = {}; pts.forEach(function (p) { ptOf[p.a.name] = p; });

    // Direct labels: 3 highest, 3 lowest, find hits, plus the hovered or focused one; greedy placement that avoids dots and other labels
    function drawLabels(extra) {
      var want = [];
      if (extra) want.push(ptOf[extra]);
      if (hasQ) pts.forEach(function (p) { if (p.hit) want.push(p); });
      order.slice(0, 3).concat(order.slice(-3)).forEach(function (p) { want.push(p); });
      var seen = {}, boxes = [], out = '';
      function hitsBox(b) {
        if (b.x < L || b.x + b.w > W || b.y < 0 || b.y + b.h > H) return true;
        if (boxes.some(function (o) { return b.x < o.x + o.w && b.x + b.w > o.x && b.y < o.y + o.h && b.y + b.h > o.y; })) return true;
        return pts.some(function (q) { return q !== b.p && q.x + 8 > b.x && q.x - 8 < b.x + b.w && q.y + 8 > b.y && q.y - 8 < b.y + b.h; });
      }
      want.forEach(function (p, i) {
        if (!p || seen[p.a.name]) return; seen[p.a.name] = 1;
        var w = p.a.name.length * 7 + 4, h = 15, cand = flip ? [[p.x - w / 2, p.y - 24], [p.x - w / 2, p.y + 10], [p.x + 11, p.y - 7], [p.x - 11 - w, p.y - 7]] : [[p.x + 11, p.y - 8], [p.x - 11 - w, p.y - 8], [p.x - w / 2, p.y - 25], [p.x - w / 2, p.y + 10]];
        if (p.a.name === extra && tipSide) cand = tipSide === 'right' ? [cand[1], cand[2], cand[3], cand[0]] : [cand[0], cand[2], cand[3], cand[1]];
        var pick = null;
        cand.some(function (c) { var b = { x: c[0], y: c[1], w: w, h: h, p: p }; if (!hitsBox(b)) { pick = b; return true; } return false; });
        if (!pick && extra && i === 0) pick = { x: Math.max(L, Math.min(W - w, cand[0][0])), y: cand[0][1], w: w, h: h, p: p };
        if (!pick) return;
        boxes.push(pick);
        out += '<text class="dv-label' + (p.a.name === extra ? ' is-on' : '') + (hasQ && !p.hit ? ' is-dim' : '') + '" x="' + (pick.x + 2).toFixed(1) + '" y="' + (pick.y + 12).toFixed(1) + '">' + esc(p.a.name) + '</text>';
      });
      labels.innerHTML = out;
    }
    function showTip(p) {
      tip.innerHTML = tipHTML(p.a, false); tip.hidden = false;
      var tw = tip.offsetWidth, th = tip.offsetHeight, x = p.x + 16, y = p.y - th / 2;
      tipSide = 'right';
      if (x + tw > W) { x = p.x - 16 - tw; tipSide = 'left'; }
      if (x < 0) { x = Math.max(0, Math.min(W - tw, p.x - tw / 2)); y = p.y + 16; tipSide = null; }
      tip.style.left = Math.round(x) + 'px'; tip.style.top = Math.round(Math.max(0, Math.min(H - th, y))) + 'px';
      drawLabels(p.a.name);
    }
    function hideTip() { tip.hidden = true; tipSide = null; drawLabels(null); }
    drawLabels(null);

    function focusPt(p) { if (!p) return; $$('.dv-pt', svg).forEach(function (el) { el.tabIndex = -1; }); var el = elOf[p.a.name]; el.tabIndex = 0; st.focus = p.a.name; el.focus(); }
    function groupList(gi) { return nav.filter(function (p) { return p.g === gi; }).sort(function (x, y) { return flip ? x.a.pdYearly - y.a.pdYearly : y.a.pdYearly - x.a.pdYearly; }); }
    function nearestIn(gi, step, pd) {
      for (var j = gi + step; j >= 0 && j < groups.length; j += step) {
        var l = groupList(j); if (!l.length) continue;
        return l.reduce(function (b, q) { return Math.abs(lg(q.a.pdYearly) - lg(pd)) < Math.abs(lg(b.a.pdYearly) - lg(pd)) ? q : b; });
      }
      return null;
    }
    svg.addEventListener('keydown', function (e) {
      var el = e.target.closest && e.target.closest('.dv-pt'); if (!el) return;
      var p = ptOf[el.getAttribute('data-sym')], l = groupList(p.g), i = l.indexOf(p), k = e.key, next = null;
      var along = flip ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown'], across = flip ? ['ArrowUp', 'ArrowDown'] : ['ArrowLeft', 'ArrowRight'];
      if (k === along[0]) next = l[i - 1]; else if (k === along[1]) next = l[i + 1];
      else if (k === across[0]) next = nearestIn(p.g, -1, p.a.pdYearly); else if (k === across[1]) next = nearestIn(p.g, 1, p.a.pdYearly);
      else if (k === 'Home') next = l[0]; else if (k === 'End') next = l[l.length - 1];
      else return;
      e.preventDefault(); if (next) focusPt(next);
    });
    $$('.dv-pt', svg).forEach(function (el) {
      var p = ptOf[el.getAttribute('data-sym')];
      el.addEventListener('focus', function () { st.focus = p.a.name; showTip(p); });
      el.addEventListener('blur', hideTip);
      el.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') showTip(p); });
      el.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse' && doc.activeElement !== el) hideTip(); });
      el.addEventListener('click', function (e) {
        if (!PHONE.matches || e.detail === 0) return;
        e.preventDefault(); e.stopPropagation(); openPtSheet(p.a);
      });
    });
  }
  function tickPct(t) { var p = t * 100; return (p < 1 ? String(+p.toFixed(2)) : String(+p.toFixed(0))) + '%'; }
  function openPtSheet(a) {
    var sh = $('#' + SHEET_ID); if (!sh) return;
    $('.ef-sheet-title', sh).textContent = a.name;
    $('.rp-pt-sheet-body', sh).innerHTML = '<div class="dv-tip-sheet">' + tipHTML(a, true) + '</div><a class="ef-btn ef-btn--primary ef-btn--block" href="' + assetHref(a.name) + '">Open ' + esc(a.name) + '</a>';
    $('.rp-pt-sheet-body a', sh).addEventListener('click', function () { U.sheet.close(); });
    U.sheet.open(sh);
  }

  /* drawList(host, rows, st): the plain view; sort lives in st so filtering keeps it */
  function drawList(host, rows, st, keepFocus) {
    var since = HIST.from ? 'Since ' + shortDay(HIST.from) : 'Change';
    var val = { name: function (a) { return a.name.toLowerCase(); }, cat: function (a) { return catLabel(a.category); }, pd: function (a) { return a.pdYearly; }, rating: ratingRank, chg: function (a) { var v = ppChange(a); return v == null ? -Infinity : v; } };
    var f = val[st.sort] || val.pd, dir = st.dir === 'asc' ? 1 : -1;
    rows = rows.slice().sort(function (x, y) { var a = f(x), b = f(y); return (a < b ? -1 : a > b ? 1 : 0) * dir || y.pdYearly - x.pdYearly; });
    var cols = [['name', 'Asset'], ['cat', 'Category', 'rp-c-cat'], ['pd', 'Default risk / yr', 'num', 'Risk/yr'], ['zone', 'Zone'], ['rating', 'Credora', '', 'Rating'], ['chg', since, 'num rp-c-chg', 'Change']];
    var head = cols.map(function (c) {
      var sortable = c[0] !== 'zone', s = st.sort === c[0] ? (st.dir === 'asc' ? 'ascending' : 'descending') : null;
      return '<th scope="col"' + (c[2] ? ' class="' + c[2] + '"' : '') + (s ? ' aria-sort="' + s + '"' : '') + '>' + (sortable ? '<button type="button" class="ef-sort" data-sort="' + c[0] + '">' + (c[3] ? '<span class="rp-l-long">' + esc(c[1]) + '</span><span class="rp-l-short" aria-hidden="true">' + esc(c[3]) + '</span>' : esc(c[1])) + '<span class="ef-sort-ic">' + icon(s === 'ascending' ? 'arrow-up' : s === 'descending' ? 'arrow-down' : 'sort') + '</span></button>' : esc(c[1])) + '</th>';
    }).join('') + '<th scope="col" class="rp-c-go"><span class="ef-sr-only">Open</span></th>';
    host.innerHTML = '<div class="ef-table-wrap rp-list-wrap"><table class="ef-table rp-list"><caption class="ef-sr-only">' + rows.length + ' assets by yearly default risk. Column buttons sort.</caption><thead><tr>' + head + '</tr></thead><tbody>' +
      rows.map(function (a) {
        var href = assetHref(a.name), r = rating(a), c = ppChange(a);
        return '<tr data-href="' + esc(href) + '"><th scope="row"><a href="' + esc(href) + '"><i class="rp-sw" data-cat="' + a.category + '" aria-hidden="true"></i>' + esc(a.name) + '</a></th>' +
          '<td class="rp-c-cat">' + esc(catLabel(a.category)) + '</td><td class="num rp-c-pd">' + esc(pctY(a.pdYearly)) + '</td><td>' + zoneChip(zoneOf(a.pdYearly)) + '</td>' +
          '<td' + (r ? '' : ' class="rp-c-none"') + '>' + esc(r || 'Not rated') + '</td><td class="num rp-c-chg">' + esc(ppText(c)) + '</td><td class="rp-c-go" aria-hidden="true">→</td></tr>';
      }).join('') + '</tbody></table></div>';
    $$('.ef-sort', host).forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-sort');
        if (st.sort === k) st.dir = st.dir === 'asc' ? 'desc' : 'asc'; else { st.sort = k; st.dir = k === 'name' || k === 'cat' || k === 'rating' ? 'asc' : 'desc'; }
        host.dispatchEvent(new CustomEvent('rp:sort'));
      });
    });
    $$('tbody tr', host).forEach(function (tr) { tr.addEventListener('click', function (e) { if (!e.target.closest('a')) env.go(tr.getAttribute('data-href')); }); });
    if (keepFocus) { var b = $('.ef-sort[data-sort="' + st.sort + '"]', host); if (b) b.focus(); }
  }

  /* ---------- Step chart with zone bands (asset history) ---------- */
  function stepSeries(name) {
    var t = HIST.times.map(function (s) { return Date.parse(s); }), v = (HIST.pdYearlyByAsset[name] || []);
    return t.map(function (x, i) { return [x, v[i]]; }).filter(function (p) { return isNum(p[1]); });
  }
  function riskChart(el, pts, o) {
    o = o || {};
    var focus = pts.length - 1;
    function draw() {
      var W = Math.max(300, el.clientWidth || 640), H = o.h || 240, L = 52, Rt = 16, T = 12, Bt = H - 28;
      var x0 = pts[0][0], x1 = pts[pts.length - 1][0], vmax = Math.max.apply(null, pts.map(function (p) { return p[1]; }));
      var ymax = Math.max(vmax * 1.35, 0.005);
      var cuts = ZONES.map(function (z) { return z.toPct / 100; }).filter(function (c) { return c < ymax; });
      function px(x) { return L + (x - x0) / (x1 - x0 || 1) * (W - L - Rt); }
      function py(y) { return Bt - y / ymax * (Bt - T); }
      var g = '', lo = 0;
      ZONES.forEach(function (z) { var a = z.fromPct / 100, b = Math.min(z.toPct / 100, ymax); if (a >= ymax) return; g += '<rect class="rp-band" data-zone="' + z.id + '" x="' + L + '" width="' + (W - L - Rt) + '" y="' + py(b).toFixed(1) + '" height="' + (py(a) - py(b)).toFixed(1) + '"/>'; });
      U.charts.ticks(0, ymax, 4).forEach(function (t) { if (t > ymax) return; var y = py(t).toFixed(1); g += '<line class="rp-grid" x1="' + L + '" x2="' + (W - Rt) + '" y1="' + y + '" y2="' + y + '"/><text x="' + (L - 8) + '" y="' + (+y + 4) + '" text-anchor="end">' + esc(fmt.pct(t, { fraction: true, digits: t < 0.01 ? 2 : 1 })) + '</text>'; });
      cuts.forEach(function (c) { var z = zoneOf(c); g += '<text class="rp-band-l" x="' + (W - Rt - 4) + '" y="' + (py(c) + 12).toFixed(1) + '" text-anchor="end">' + esc(zoneWord(zoneOf(c - 1e-9))) + ' below ' + fmt.num(c * 100) + '%</text>'; });
      var d = '';
      pts.forEach(function (p, i) { var x = px(p[0]).toFixed(1), y = py(p[1]).toFixed(1); d += i ? 'H' + x + 'V' + y : 'M' + x + ' ' + y; });
      var dots = pts.map(function (p, i) { return '<circle class="rp-dot' + (i === focus ? ' is-focus' : '') + '" cx="' + px(p[0]).toFixed(1) + '" cy="' + py(p[1]).toFixed(1) + '" r="' + (i === focus ? 4.5 : 3) + '"/>'; }).join('');
      var ticks = (W < 520 ? [x0, x1] : [x0, (x0 + x1) / 2, x1]).map(function (t, i, arr) { return '<text x="' + px(t).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="' + (i === 0 ? 'start' : i === arr.length - 1 ? 'end' : 'middle') + '">' + esc(day(new Date(t))) + '</text>'; }).join('');
      var zs = ZONES.filter(function (z) { return z.fromPct / 100 < ymax; });
      if (zs.length === 1) g += '<text class="rp-band-l" x="' + (L + 8) + '" y="' + (T + 14) + '">Whole range is in the ' + esc(zoneWord(zs[0].id)) + ' zone (' + esc(zoneRange(zs[0])) + ')</text>';
      var fx = px(pts[focus][0]).toFixed(1);
      el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" height="' + H + '" aria-hidden="true" class="rp-chart-svg">' + g + '<line class="rp-axis" x1="' + L + '" x2="' + (W - Rt) + '" y1="' + Bt + '" y2="' + Bt + '"/>' + ticks +
        '<line class="rp-cross" x1="' + fx + '" x2="' + fx + '" y1="' + T + '" y2="' + Bt + '"/><path class="rp-line" d="' + d + '"/>' + dots + '</svg>';
      el._geo = { px: px, L: L, W: W, Rt: Rt };
      if (o.onFocus) o.onFocus(pts[focus], focus);
    }
    function setFocus(i) { focus = Math.max(0, Math.min(pts.length - 1, i)); draw(); }
    el.tabIndex = 0; el.setAttribute('role', 'slider'); el.setAttribute('aria-label', o.label || 'History');
    el.setAttribute('aria-valuemin', '1'); el.setAttribute('aria-valuemax', String(pts.length));
    function aria() { el.setAttribute('aria-valuenow', String(focus + 1)); el.setAttribute('aria-valuetext', day(new Date(pts[focus][0])) + ': ' + pctY(pts[focus][1])); }
    el.addEventListener('keydown', function (e) {
      var k = e.key, j = null;
      if (k === 'ArrowRight' || k === 'ArrowUp') j = focus + 1; else if (k === 'ArrowLeft' || k === 'ArrowDown') j = focus - 1; else if (k === 'Home') j = 0; else if (k === 'End') j = pts.length - 1;
      if (j != null) { e.preventDefault(); setFocus(j); aria(); }
    });
    el.addEventListener('pointermove', function (e) {
      var g = el._geo; if (!g) return; var r = el.getBoundingClientRect(), x = e.clientX - r.left, best = 0, bd = Infinity;
      pts.forEach(function (p, i) { var dd = Math.abs(g.px(p[0]) - x); if (dd < bd) { bd = dd; best = i; } });
      if (best !== focus) { setFocus(best); aria(); }
    });
    draw(); aria();
    if (window.ResizeObserver) { var lw = el.clientWidth; watch(new ResizeObserver(function () { if (Math.abs(el.clientWidth - lw) > 4) { lw = el.clientWidth; draw(); } })).observe(el); }
  }

  /* ---------- Asset (/asset/[symbol]) ---------- */
  function pageAsset() {
    var asked = env.symbol, a = bySym(asked);
    if (!a) {
      doc.title = 'Asset not found · ' + RNAME + ' by Seer';
      MAIN.innerHTML = crumbs([['Board', BOARD], ['Not found']]) +
        '<section class="ef-empty rp-empty"><p class="ef-empty-title">' + (asked ? 'No asset “' + esc(asked) + '” in the ' + esc(QUARTER) + ' market.' : 'No asset chosen.') + '</p><p>The market prices ' + ASSETS.length + ' assets. Pick one on the board.</p>' +
        '<p class="rp-empty-go"><a class="ef-btn ef-btn--primary" href="' + BOARD + '">Open the board</a><a class="ef-btn ef-btn--secondary" href="' + assetHref(byPd[byPd.length - 1].name) + '">Try ' + esc(byPd[byPd.length - 1].name) + '</a></p></section>';
      return;
    }
    doc.title = a.name + ' default risk · ' + RNAME + ' by Seer';
    var z = zoneOf(a.pdYearly), cr = a.credora || {}, r = rating(a), rank = byPd.length - byPd.indexOf(a);
    var pts = stepSeries(a.name), first = pts[0], last = pts[pts.length - 1];
    var i = byPd.indexOf(a), lower = byPd[i - 1], higher = byPd[i + 1];
    // Riskline: each sub-score keeps Credora's explanation as a tooltip
    var subs = (cr.subScores || []).map(function (s) {
      return '<li><span' + (s.content ? ' data-tip="' + esc(s.content) + '" tabindex="0"' : '') + '>' + esc(s.metric) + '</span><span class="rp-sub-bar" aria-hidden="true"><i style="--v:' + (isNum(s.score) ? s.score / s.max * 100 : 0) + '%"></i></span><b>' + (isNum(s.score) ? esc(fmt.num(s.score, 1)) : 'none') + '</b></li>';
    }).join('');
    MAIN.innerHTML = crumbs([['Board', BOARD], [zoneWord(z), '/?zone=' + z], [a.name]]) +
      '<header class="rp-ahead"><h1 class="rp-h1 rp-sym">' + esc(a.name) + '</h1><p class="rp-ameta">' + esc(catLabel(a.category)) + ' · ' + esc(QUARTER) + ' market · <a class="rp-zone-link" href="/?zone=' + z + '" aria-label="' + esc('All assets in the ' + zoneWord(z) + ' zone') + '">' + zoneChip(z) + '</a></p></header>' +
      '<div class="rp-acols"><div class="rp-amain">' +
      '<section class="rp-two" aria-label="Two estimates">' +
      '<div class="rp-est" data-zone="' + z + '"><p class="rp-est-k">Market estimate</p><p class="rp-est-v">' + esc(pctY(a.pdYearly)) + '</p><p class="rp-est-u">chance of default within a year</p>' +
      '<p class="rp-est-n">' + esc(rank === 1 ? 'Riskiest' : ordinal(rank) + ' riskiest') + ' of ' + ASSETS.length + ' · quarterly ' + esc(pctY(a.pdQuarterly)) + ' · token price ' + esc(fmt.price(a.price, 'sDAI', 6)) + '</p></div>' +
      '<div class="rp-cred"><p class="rp-est-k">Credora rating' + (cr.url ? ' <a href="' + esc(cr.url) + '" target="_blank" rel="noopener">Credora page ↗</a>' : '') + '</p>' +
      '<p class="rp-cred-v"' + (r ? '' : ' data-none') + '>' + esc(r || (META.credoraFailed ? 'Unavailable' : 'Not rated')) + '</p><p class="rp-est-u">' + esc(cr.ratingType || (r ? '' : META.credoraFailed ? 'Credora ratings could not be loaded' : 'Credora has no rating for ' + a.name)) + (isNum(cr.avgRiskScore) ? ' · average ' + esc(fmt.num(cr.avgRiskScore, 2)) + ' of 5' : '') + '</p>' +
      (subs ? '<ul class="rp-subs" aria-label="Credora sub-scores, out of 5">' + subs + '</ul>' : '') +
      (cr.note ? '<p class="rp-est-n">' + esc(cr.note) + '</p>' : '') +
      // Riskline: the rated contract on Ethereum, as the app's Risk Panel listed it
      (cr.contract ? '<p class="rp-est-n">Ethereum contract <a href="https://etherscan.io/address/' + esc(cr.contract) + '" target="_blank" rel="noopener" title="' + esc(cr.contract) + '">' + esc(fmt.address(cr.contract)) + ' ↗</a></p>' : '') + '</div></section>' +
      '<section class="rp-sec" aria-labelledby="rp-hist-h"><div class="rp-sec-head"><h2 class="if-h2" id="rp-hist-h">Since the market opened</h2><span class="rp-readout" id="rp-readout" aria-hidden="true"></span></div>' +
      '<p class="rp-sec-line">' + esc(first ? pctY(first[1]) + ' on ' + day(new Date(first[0])) + ', ' + pctY(last[1]) + (ENDED ? ' at the end of trading.' : ' now.') + (assetLastMove(a.name) ? ' Last price move ' + day(assetLastMove(a.name)) + '.' : '') : 'No price history for this asset yet.') + '</p>' +
      '<div class="rp-chart" id="rp-chart"></div></section>' +
      '<section class="rp-sec" aria-label="What counts as default"><div class="ef-acc t-acc rp-acc" data-open="false"><button type="button" class="ef-acc-head t-acc-head"><span>What counts as default</span>' + icon('chevron-down', { className: 't-acc-chevron' }) + '</button>' +
      '<div class="t-acc-panel"><div class="t-acc-panel-inner rp-acc-body"><p>' + esc(R.period.defaultDefinition.intro) + '</p><ul>' + R.period.defaultDefinition.rules.map(function (x) { return '<li><b>' + esc(x.name) + '</b>: ' + esc(x.text) + '</li>'; }).join('') + '</ul><p>' + esc(R.period.defaultDefinition.window) + '</p></div></div></div></section>' +
      '<nav class="rp-near" aria-label="Neighbouring assets">' + (lower ? '<a href="' + assetHref(lower.name) + '"><span>Lower risk</span><b>' + esc(lower.name + ' · ' + pctY(lower.pdYearly)) + '</b></a>' : '<span></span>') +
      (higher ? '<a href="' + assetHref(higher.name) + '" class="is-next"><span>Higher risk</span><b>' + esc(higher.name + ' · ' + pctY(higher.pdYearly)) + '</b></a>' : '') + '</nav>' +
      oneLine([['How the market prices default', env.links.pricing], ['Full market page', marketHref()], ['Read this number from your code', DEV]]) +
      '</div><aside class="rp-aside" aria-label="Predict"><div class="rp-predict"><p class="rp-predict-k">Predict</p><p class="rp-predict-t">' + esc(NEXT.label) + ' market: ' + esc(String(NEXT.status || '').toLowerCase()) + '. ' + esc(QUARTER) + (ENDED ? ' trading ended ' : ' trading ends ') + esc(endsAt(R.period.tradingEnds)) + '. Token prices are not probabilities.</p></div></aside></div>';
    U.init(MAIN);
    var aside = $('.rp-aside');
    tradeSlot(aside, { title: 'Predict ' + a.name, barLabel: 'Predict ' + a.name });
    if (pts.length > 1) riskChart($('#rp-chart'), pts, { label: a.name + ' yearly default risk over ' + QUARTER, onFocus: function (p) { $('#rp-readout').textContent = day(new Date(p[0])) + ' · ' + pctY(p[1]); } });
  }
  function ordinal(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }

  /* ---------- Quarter (/quarters?q=) ---------- */
  function pageQuarter() {
    var q = param('q') || R.period.quarter;
    if (q === NEXT.quarter) {
      doc.title = NEXT.label + ' · ' + RNAME + ' by Seer';
      MAIN.innerHTML = '<header class="rp-qhead"><h1 class="rp-h1">' + esc(NEXT.label) + '</h1>' + quarterSwitch(q) + '</header>' +
        '<section class="ef-empty rp-empty rp-soon"><p class="ef-empty-title">The ' + esc(NEXT.label) + ' market is not open yet.</p><p>Until it opens, the latest prices are ' + esc(QUARTER) + '’s.</p>' +
        '<p class="rp-empty-go"><a class="ef-btn ef-btn--primary" href="' + quarterHref(R.period.quarter) + '">See ' + esc(QUARTER) + '</a><button type="button" class="ef-btn ef-btn--secondary" data-notify>Tell me when it opens</button></p></section>';
      U.init(MAIN);
      // Riskline: the app's email notifications
      $('[data-notify]').addEventListener('click', function () { if (env.onNotify) env.onNotify(); });
      return;
    }
    if (q !== R.period.quarter) {
      MAIN.innerHTML = '<section class="ef-empty rp-empty"><p class="ef-empty-title">No “' + esc(q) + '” market.</p><p class="rp-empty-go"><a class="ef-btn ef-btn--primary" href="' + quarterHref(R.period.quarter) + '">See ' + esc(QUARTER) + '</a></p></section>';
      return;
    }
    doc.title = QUARTER + ' · ' + RNAME + ' by Seer';
    var P = R.period, act = R.market.activity || {}, now = Date.now();
    // Riskline: the answer stop carries the date Reality.eth finalizes, once there is one
    var stops = [['Quarter starts', P.quarterStart], ['Market opens', P.marketOpened], ['Last trade', P.lastTrade], ['Trading ends', P.tradingEnds], ['Answer on Reality.eth', P.answeredAt || null]];
    var t0 = Date.parse(P.quarterStart), t1 = Math.max(Date.parse(P.tradingEnds) + 20 * 86400000, P.answeredAt ? Date.parse(P.answeredAt) + 5 * 86400000 : 0);
    function x(iso) { return ((Date.parse(iso) - t0) / (t1 - t0) * 100).toFixed(2); }
    var hasMoney = isNum(act.liquidityUSD);
    MAIN.innerHTML = '<header class="rp-qhead"><div><h1 class="rp-h1">' + esc(QUARTER) + '</h1><p class="rp-sub">' + esc(R.market.uiQuestion) + '</p></div>' + quarterSwitch(q) + '</header>' +
      // Riskline: the payout banner's slot, always there (see the board)
      '<div data-rl-slot="hero"></div>' +
      '<section class="rp-life" aria-labelledby="rp-life-h"><h2 class="ef-sr-only" id="rp-life-h">The market’s dates</h2><ol class="rp-life-track" style="--done:' + x(new Date(Math.min(now, Date.parse(P.tradingEnds))).toISOString()) + '%">' + stops.map(function (s) {
        var reached = s[1] && Date.parse(s[1]) <= now;
        return '<li class="' + (reached ? 'is-done' : 'is-wait') + '" style="--x:' + (s[1] ? x(s[1]) : 100) + '%"><i aria-hidden="true"></i><b>' + esc(s[0]) + '</b><span>' + (s[1] && s[1] === P.tradingEnds ? esc(day(s[1])) + '<br>' + esc(clock(s[1])) : esc(s[1] ? day(s[1]) : (s[0] === 'Answer on Reality.eth' ? 'no answer yet' : 'not known'))) + '</span></li>';
      }).join('') + '</ol><p class="rp-life-note">' + (P.resolved ? 'The market has resolved; winning tokens redeem on Predict.' : 'Nothing pays out until an answer is posted.') + '</p></section>' +
      '<section class="rp-qnums" aria-label="The quarter in numbers">' +
      '<div><p class="rp-est-k">Any of the ' + ASSETS.length + ' defaults within a year</p><p class="rp-qv">' + esc(pctY(R.noToAll.pdAnyYearly)) + '</p><p class="rp-est-n">' + esc('None defaults: ' + pctY(R.noToAll.probabilityYearly)) + '</p></div>' +
      (hasMoney ? '<div><p class="rp-est-k">Money in the pools</p><p class="rp-qv">' + esc(fmt.usd(act.liquidityUSD)) + '</p><p class="rp-est-n">' + esc(fmt.usd(act.volumeUSD) + ' traded · ' + fmt.usd(act.openInterestUSD) + ' open interest') + '</p></div>' : '') +
      '<div><p class="rp-est-k">Outcomes</p><p class="rp-qv">' + R.market.outcomeCount + '</p><p class="rp-est-n">' + ASSETS.length + ' assets, No To All, Invalid · ' + esc(R.market.collateral.symbol) + ' on ' + esc(R.market.chain) + '</p></div></section>' +
      '<section class="rp-sec" aria-labelledby="rp-tab-h"><div class="rp-sec-head"><h2 class="if-h2" id="rp-tab-h">All ' + ASSETS.length + ', riskiest first</h2>' + snapHTML() + '</div>' +
      '<div class="ef-table-wrap"><table class="ef-table ef-table--dense rp-table"><caption class="ef-sr-only">The ' + ASSETS.length + ' assets of the ' + esc(QUARTER) + ' market by yearly default risk</caption><thead><tr><th scope="col">Asset</th><th scope="col">Zone</th><th scope="col" class="num">Per year</th><th scope="col" class="num">Per quarter</th><th scope="col" class="num">Token price</th><th scope="col">Credora</th></tr></thead><tbody>' +
      byPd.slice().reverse().map(function (a) { var z = zoneOf(a.pdYearly); return '<tr><th scope="row"><a href="' + assetHref(a.name) + '">' + esc(a.name) + '</a></th><td>' + zoneChip(z) + '</td><td class="num">' + esc(pctY(a.pdYearly)) + '</td><td class="num">' + esc(pctY(a.pdQuarterly)) + '</td><td class="num">' + esc(fmt.price(a.price, '', 6)) + '</td><td>' + esc(rating(a) || 'not rated') + '</td></tr>'; }).join('') +
      '</tbody></table></div></section>' +
      // Riskline: the winner's line when this market replaced an earlier one in its quarter (design item 12)
      (R.market.previousMarket ? '<p class="rp-prev">' + esc('Replaced an earlier ' + R.market.previousMarket.assets + '-asset ' + QUARTER + ' market on ' + day(P.marketOpened) + '.') + '</p>' : '') +
      '<section class="rp-sec" id="default" aria-label="What counts as default"><div class="ef-acc t-acc rp-acc" data-open="' + (window.location.hash === '#default') + '"><button type="button" class="ef-acc-head t-acc-head"><span>What counts as default</span>' + icon('chevron-down', { className: 't-acc-chevron' }) + '</button>' +
      '<div class="t-acc-panel"><div class="t-acc-panel-inner rp-acc-body"><p>' + esc(P.defaultDefinition.intro) + '</p><ul>' + P.defaultDefinition.rules.map(function (x) { return '<li><b>' + esc(x.name) + '</b>: ' + esc(x.text) + '</li>'; }).join('') + '</ul><p>' + esc(P.defaultDefinition.window) + '</p></div></div></div></section>' +
      oneLine([['Full market page', marketHref()], ['How it works', HOW], ['History of every asset', HISTORY]]);
    U.init(MAIN);
  }

  /* ---------- History (/history) ---------- */
  function pageHistory() {
    // Riskline: up to 18 lines (main drew all 33): the six chart colours solid, then dashed, then dotted, so every
    // category fits at once; a log scale by default, as main's chart was, so 0.05% and 15% both read
    var pick = byPd.slice(-5).reverse().map(function (a) { return a.name; }), MAX = 18, view = oneOf(param('fig'), ['time', 'bars'], 'time'), scale = oneOf(param('scale'), ['log', 'lin'], 'log');
    var COLS = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)', 'var(--chart-6)'], DASHES = ['', '6 4', '1.5 3.5'];
    function look(name) { var i = pick.indexOf(name); return i < 0 ? null : { colour: COLS[i % COLS.length], dash: DASHES[Math.floor(i / COLS.length)] || '' }; }
    function catPicks(id) { return byPd.filter(function (a) { return a.category === id; }).reverse().slice(0, MAX).map(function (a) { return a.name; }); }
    function setParam(k, v, dflt) { try { var p = new URLSearchParams(window.location.search); if (v === dflt) p.delete(k); else p.set(k, v); var q = p.toString(); window.history.replaceState(window.history.state, '', window.location.pathname + (q ? '?' + q : '')); } catch (e) { /* history blocked */ } }
    MAIN.innerHTML = '<header class="rp-qhead"><div><h1 class="rp-h1">How the risk moved</h1><p class="rp-sub">' + (HIST.from ? 'Yearly default risk since ' + esc(day(HIST.from)) + '. ' : '') + 'Compare up to ' + MAX + '.</p></div></header>' +
      // Riskline: the app's two views of the picks (M8), in the winner's segmented tabs, and the over-time scale
      '<div class="rl-hist-view">' + segHTML('rl-hview', 'View', [['time', 'Over time'], ['bars', 'Bars']], view) +
      '<div class="rp-ctl-f rl-hscale-f"><span class="rp-ctl-k">Scale</span>' + segHTML('rl-hscale', 'Scale', [['log', 'Log'], ['lin', 'Linear']], scale) + '</div></div>' +
      '<section class="rp-hist" aria-label="History chart"><div class="rp-hist-chart" id="rp-hc"></div><div class="rp-hist-legend" id="rp-hl"></div></section>' +
      '<section class="rp-sec" aria-labelledby="rp-pick-h"><div class="rp-sec-head"><h2 class="if-h2" id="rp-pick-h">Assets</h2><span class="rl-pick-tools"><span class="rp-pick-n" id="rp-pick-n" aria-live="polite"></span>' +
      // Riskline: the app's Clear all / Select all (M10); Select all takes the riskiest MAX (the winner drew six at most)
      '<button type="button" class="ef-btn ef-btn--ghost ef-btn--sm" data-pick="none">Clear all</button><button type="button" class="ef-btn ef-btn--ghost ef-btn--sm" data-pick="all">Select all</button></span></div>' +
      // Riskline: main's category filter, as bulk picks: one tap draws a whole category, riskiest first
      '<div class="rl-pick-cats" role="group" aria-label="Pick a whole category"><span class="rp-ctl-k">By category</span>' + CATS.map(function (c) {
        var n = ASSETS.filter(function (a) { return a.category === c.id; }).length; if (!n) return '';
        return '<button type="button" class="ef-btn ef-btn--secondary ef-btn--sm" data-pick-cat="' + esc(c.id) + '" aria-pressed="false">' + esc(catLabel(c.id)) + ' <span class="rl-pick-cn">' + n + '</span></button>';
      }).join('') + '</div>' +
      '<div class="rp-pick">' + ZONES.slice().reverse().map(function (z) {
        var list = byPd.filter(function (a) { return zoneOf(a.pdYearly) === z.id; }).reverse(); if (!list.length) return '';
        return '<div class="rp-pick-row"><span class="rp-pick-z">' + zoneChip(z.id) + '</span><span class="rp-pick-bs">' + list.map(function (a) { return '<button type="button" class="rp-pick-b" data-sym="' + esc(a.name) + '" aria-pressed="false">' + esc(a.name) + '</button>'; }).join('') + '</span></div>';
      }).join('') + '</div></section>' +
      oddsSection('rp-sec', false) +
      oneLine([['The board', BOARD], ['How it works', HOW]]);
    U.init(MAIN);
    oddsChart($('.rp-odds', MAIN));
    function steps(name) { var pts = stepSeries(name), out = []; pts.forEach(function (p, i) { if (i) out.push([p[0] / 1000, pts[i - 1][1] * 100]); out.push([p[0] / 1000, p[1] * 100]); }); return out; }
    function draw() {
      $$('.rp-pick-b').forEach(function (b) { var l = look(b.getAttribute('data-sym')); b.setAttribute('aria-pressed', String(!!l)); b.style.setProperty('--c', l ? l.colour : ''); if (l && l.dash) b.setAttribute('data-dash', ''); else b.removeAttribute('data-dash'); });
      $$('[data-pick-cat]', MAIN).forEach(function (b) { var want = catPicks(b.getAttribute('data-pick-cat')); b.setAttribute('aria-pressed', String(want.length === pick.length && want.every(function (n) { return pick.indexOf(n) >= 0; }))); });
      $('.rl-hscale-f').hidden = view === 'bars';
      $('#rp-pick-n').textContent = pick.length + ' of ' + MAX + ' picked';
      $('[data-pick="none"]', MAIN).disabled = !pick.length;
      $('[data-pick="all"]', MAIN).disabled = pick.length >= Math.min(MAX, ASSETS.length);
      if (view === 'bars') {
        $('#rp-hc').innerHTML = barsHTML(ASSETS.filter(function (a) { return pick.indexOf(a.name) >= 0; }), { empty: 'Pick an asset below to plot it.', colour: function (n) { return look(n).colour; } });
        $('#rp-hl').innerHTML = '';
        return;
      }
      var series = pick.map(function (n) { var l = look(n); return { label: n, color: l.colour, dash: l.dash, points: steps(n) }; });
      if (I.chart && I.chart.price) {
        owned(function () { I.chart.price($('#rp-hc'), series.map(function (s) { return { name: s.label, colour: s.color, dash: s.dash, points: s.points.map(function (p) { return [new Date(p[0] * 1000).toISOString(), p[1]]; }) }; }), { ranges: ['All'], label: 'Yearly default risk, percent' + (scale === 'log' ? ', log scale' : ''), log: scale === 'log', logFloor: 0.001, readMax: 8 }); });
        // Riskline: the chart's own note speaks of a snapshot; say what is actually missing
        var cn = $('#rp-hc .if-chart-note');
        if (cn) cn.hidden = !series.length; // with no picks, the key line under the chart says what to do
        if (cn && series.length) cn.textContent = (META.historyFailed ? 'The price history could not be loaded. The dots are the current prices.' : 'No price history yet. The dots are the current prices.');
      } else {
        U.charts.mount($('#rp-hc'), 'line', { series: series, h: PHONE.matches ? 260 : 340, x: { time: true, format: function (v) { return day(new Date(v * 1000)).replace(/ \d{4}$/, ''); } }, y: { format: function (v) { return fmt.num(v, v < 1 ? 1 : 0) + '%'; }, label: 'Per year', min: 0 }, label: 'Yearly default risk of ' + pick.join(', ') });
      }
      if (I.chart && I.chart.price && series.length) { $('#rp-hl').innerHTML = '<p class="rp-hist-open">Open: ' + series.map(function (x) { return '<a href="' + assetHref(x.label) + '">' + esc(x.label) + '</a>'; }).join(' · ') + '</p>'; return; }
      $('#rp-hl').innerHTML = series.length ? series.map(function (s) { var last = s.points[s.points.length - 1]; return '<a href="' + assetHref(s.label) + '" style="--c:' + s.color + '"><i aria-hidden="true"></i>' + esc(s.label) + ' <b>' + esc(fmt.num(last[1], 2) + '%') + '</b></a>'; }).join('') : '<p class="rp-hist-empty">Pick an asset below to draw its line.</p>';
    }
    owned(function () {
      U.radios($('.rl-hview'), function (v) { view = v; draw(); setParam('fig', v, 'time'); });
      U.radios($('.rl-hscale'), function (v) { scale = v; draw(); setParam('scale', v, 'log'); });
    });
    $('[data-pick="none"]', MAIN).addEventListener('click', function () { pick = []; draw(); });
    $$('[data-pick-cat]', MAIN).forEach(function (b) { b.addEventListener('click', function () { pick = catPicks(b.getAttribute('data-pick-cat')); draw(); }); });
    $('[data-pick="all"]', MAIN).addEventListener('click', function () { pick = byPd.slice().reverse().slice(0, MAX).map(function (a) { return a.name; }); draw(); });
    // Riskline: the app's legend highlight (M10): pointing at an asset in the key, the open links or the picks dims the other lines
    // Riskline: lines are matched by name (data-series), since past six picks colours repeat
    function hl(name) {
      var on = name && pick.indexOf(name) >= 0 ? name : null;
      $$('#rp-hc .if-chart-plot path[data-series]').forEach(function (p) { p.style.opacity = !on || p.getAttribute('data-series') === on ? '' : '0.15'; });
    }
    function nameAt(t) {
      var e = t && t.closest ? t.closest('.rp-pick-b, #rp-hl a, #rp-hc .if-chart-key li') : null; if (!e) return null;
      return e.getAttribute('data-sym') || e.getAttribute('data-series') || e.textContent.trim();
    }
    on(MAIN, 'pointerover', function (e) { hl(nameAt(e.target)); });
    on(MAIN, 'pointerout', function (e) { if (!nameAt(e.relatedTarget)) hl(null); });
    on(MAIN, 'focusin', function (e) { hl(nameAt(e.target)); });
    on(MAIN, 'focusout', function () { hl(null); });
    $$('.rp-pick-b').forEach(function (b) {
      b.addEventListener('click', function () {
        var s = b.getAttribute('data-sym'), at = pick.indexOf(s);
        if (at >= 0) pick.splice(at, 1);
        else if (pick.length >= MAX) { U.toast(MAX + ' at a time. Remove one to add ' + s + '.', { tone: 'info' }); return; }
        else pick.push(s);
        draw();
      });
    });
    draw();
  }

  /* ---------- Boot ---------- */
  ({ board: pageBoard, asset: pageAsset, quarter: pageQuarter, history: pageHistory }[PAGE] || pageBoard)();
  return function dispose() {
    // A sheet of this page may be open (phone trade sheet, chart point sheet): close it, scrim and key trap with it
    var openEl = doc.querySelector('.ef-sheet[data-open="true"]');
    if (openEl && (openEl.id === 'sa-trade-sheet' || openEl.id === SHEET_ID) && U.sheet) U.sheet.close();
    while (undo.length) { try { undo.pop()(); } catch (e) { /* already gone */ } }
    MAIN.innerHTML = '';
  };
}
