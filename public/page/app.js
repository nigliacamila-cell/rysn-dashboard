(function () {
  /* ---------- Fixed references from Rosalyn's 90-day plan ---------- */
  const TARGET = {ordersPerMonth: 65, visitsPerMonth: 3250, spendPerMonth: 1000, cpaLow: 30, cpaHigh: 50, conv: 0.02};
  const FIRST_DAY = '2026-09-01';

  /* ---------- Formatting ---------- */
  const usd = (v, dp) => (v == null || isNaN(v) ? '—' : (v < 0 ? '−$' : '$') + Math.abs(Number(v)).toLocaleString('en-US', {minimumFractionDigits: dp == null ? 2 : dp, maximumFractionDigits: dp == null ? 2 : dp}));
  const int = (v) => (v == null || isNaN(v) ? '—' : Math.round(v).toLocaleString('en-US'));
  const pct = (v, dp) => (v == null || isNaN(v) ? '—' : (v * 100).toFixed(dp == null ? 2 : dp) + '%');
  const fmtDate = (s) => { const d = new Date(s + 'T12:00:00Z'); return d.toLocaleDateString('en-US', {month: 'short', day: 'numeric', timeZone: 'UTC'}); };

  /* ---------- Dates (Pacific) ---------- */
  const ptDay = (dt) => new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit'}).format(dt);
  const today = window.RYSN_ASOF || ptDay(new Date());
  const addDays = (s, n) => new Date(Date.parse(s + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const diffDays = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
  const ptOffsetH = (s) => (/PDT/.test(new Date(s + 'T20:00:00Z').toLocaleString('en-US', {timeZone: 'America/Los_Angeles', timeZoneName: 'short'})) ? 7 : 8);
  const ptMidnightUnix = (s) => Math.floor(Date.parse(s + 'T00:00:00Z') / 1000) + ptOffsetH(s) * 3600;
  const minD = (a, b) => (a < b ? a : b);

  const state = {mode: 'month', anchor: today, from: null, to: null, compare: 'none'};
  window.RY = state;

  function range(mode, a) {
    const y = +a.slice(0, 4), m = +a.slice(5, 7);
    if (mode === 'day') return [a, a];
    if (mode === 'week') { const dow = (new Date(a + 'T00:00:00Z').getUTCDay() + 6) % 7; const s = addDays(a, -dow); return [s, addDays(s, 6)]; }
    if (mode === 'month') { const s = a.slice(0, 8) + '01'; const e = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); return [s, e]; }
    if (mode === 'year') return [y + '-01-01', y + '-12-31'];
    return [state.from || a, state.to || a];
  }
  function prevAnchor(mode, a, dir) {
    if (mode === 'day') return addDays(a, dir);
    if (mode === 'week') return addDays(a, 7 * dir);
    if (mode === 'month') { const y = +a.slice(0, 4), m = +a.slice(5, 7); return new Date(Date.UTC(y, m - 1 + dir, 1)).toISOString().slice(0, 10); }
    if (mode === 'year') return (+a.slice(0, 4) + dir) + '-01-01';
    return a;
  }
  function apply() {
    let [s, e] = range(state.mode, state.anchor);
    e = minD(e, today);
    if (s > e) s = e;
    let ps, pe;
    if (state.mode === 'custom') { pe = addDays(s, -1); ps = addDays(pe, -diffDays(s, e)); }
    else { const [s0] = range(state.mode, prevAnchor(state.mode, state.anchor, -1)); ps = s0; pe = addDays(s0, diffDays(s, e)); }
    const now = Math.floor(Date.now() / 1000);
    let pStart = Math.max(ptMidnightUnix(s), now - Math.floor(27.9 * 86400));
    let pEnd = Math.min(ptMidnightUnix(addDays(e, 1)) - 1, now);
    if (pStart >= pEnd) pStart = pEnd - 60;
    state.since = s; state.until = e;
    // Windsor's free plan refuses any request reaching past 30 days: ask only for the recent part.
    const gptFloor = addDays(today, -28);
    const clampWin = (a, b) => { const f = a < gptFloor ? gptFloor : a; return [f, b < f ? f : b]; };
    const [gf, gt] = clampWin(s, e), [gpf, gpt] = clampWin(ps, pe);
    dash.setParams({since: s, until: e, prev_since: ps, prev_until: pe, pixel_start: String(pStart), pixel_end: String(pEnd), gpt_from: gf, gpt_to: gt, gpt_prev_from: gpf, gpt_prev_to: gpt, ig_since: String(ptMidnightUnix(s)), ig_until: String(ptMidnightUnix(addDays(e, 1)) - 1), l_until: today, gpt_l_from: gptFloor > '2026-11-18' ? gptFloor : '2026-11-18', gpt_l_to: today});
    document.querySelectorAll('.ry-chip').forEach((c) => c.classList.toggle('is-on', c.dataset.mode === state.mode));
    document.querySelectorAll('#ry-custom').forEach((c) => { c.hidden = state.mode !== 'custom'; });
    document.querySelectorAll('#ry-prev').forEach((b) => { b.disabled = state.mode === 'custom' || s <= FIRST_DAY; });
    document.querySelectorAll('#ry-next').forEach((b) => { b.disabled = state.mode === 'custom' || range(state.mode, prevAnchor(state.mode, state.anchor, 1))[0] > today; });
    document.querySelectorAll('#ry-from').forEach((i) => { i.value = s; });
    document.querySelectorAll('#ry-to').forEach((i) => { i.value = e; });
    dash.draw('period-label');
  }
  dash.draw('period-label', (e) => {
    const s = state.since, en = state.until, y = s.slice(0, 4);
    const o = {timeZone: 'UTC'};
    const D = (x, opt) => new Date(x + 'T12:00:00Z').toLocaleDateString('en-US', Object.assign({}, o, opt));
    let t;
    if (state.mode === 'day') t = D(s, {weekday: 'short', month: 'short', day: 'numeric', year: 'numeric'});
    else if (state.mode === 'month') t = D(s, {month: 'long', year: 'numeric'});
    else if (state.mode === 'year') t = y;
    else t = D(s, {month: 'short', day: 'numeric'}) + ' – ' + D(en, {month: 'short', day: 'numeric', year: 'numeric'});
    e.textContent = t;
  });
  apply();

  document.querySelectorAll('.ry-chip').forEach((c) => c.addEventListener('click', () => {
    if (c.dataset.mode === 'custom') { state.from = state.since; state.to = state.until; }
    state.mode = c.dataset.mode; state.anchor = state.until || today; apply();
  }));
  document.querySelectorAll('#ry-prev').forEach((b) => b.addEventListener('click', () => { state.anchor = prevAnchor(state.mode, state.anchor, -1); apply(); }));
  document.querySelectorAll('#ry-next').forEach((b) => b.addEventListener('click', () => { state.anchor = prevAnchor(state.mode, state.anchor, 1); apply(); }));
  const onCustom = (ev) => {
    const el = ev.target; if (!(el.value && el.validity.valid)) return;
    if (el.id === 'ry-from') state.from = el.value; else state.to = el.value;
    if (state.from > state.to) [state.from, state.to] = [state.to, state.from];
    apply();
  };
  document.querySelectorAll('#ry-from, #ry-to').forEach((i) => i.addEventListener('change', onCustom));
  document.querySelectorAll('#ry-cmp').forEach((s) => s.addEventListener('change', () => {
    state.compare = s.value;
    ['m-orders', 'm-revenue', 'm-cpa', 'm-spend', 'm-return', 'm-conv', 'm-visits'].forEach((n) => dash.draw(n));
  }));

  /* ---------- Navigation ---------- */
  const show = (id) => {
    if (window.RYL && window.RYL.isHidden(id)) id = 'overview';
    state.section = id;
    document.querySelectorAll('.ry-sec').forEach((s) => { s.hidden = s.id !== id; });
    document.querySelectorAll('.ry-nav').forEach((n) => n.classList.toggle('is-on', n.dataset.nav === id));
    dash.setLink(id);
  };
  document.querySelectorAll('.ry-nav').forEach((n) => n.addEventListener('click', () => show(n.dataset.nav)));
  document.querySelectorAll('[data-goto]').forEach((b) => b.addEventListener('click', () => { show(b.dataset.goto); document.querySelectorAll('.ry-main').forEach((m) => m.scrollIntoView({block: 'start'})); }));
  const start = (location.hash || '').slice(1);
  window.RYNAV = {show};
  if (['start', 'where', 'overview', 'weekly', 'learnings', 'briefs', 'business', 'sales', 'journey', 'paid', 'organic', 'email', 'alerts', 'clarity', 'manual', 'feedback', 'layout'].includes(start)) show(start);
  let hiddenBeforePrint = [];
  window.addEventListener('beforeprint', () => { hiddenBeforePrint = [...document.querySelectorAll('.ry-sec[hidden]')]; hiddenBeforePrint.forEach((s) => { s.hidden = false; }); });
  window.addEventListener('afterprint', () => { hiddenBeforePrint.forEach((s) => { s.hidden = true; }); hiddenBeforePrint = []; });

  /* ---------- Helpers for drawings ---------- */
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const statusText = (d) => (d.status === 'error' ? "Couldn't load" : '—');
  const one = (id) => { const d = dash.data(id); return {d, row: d.status === 'ok' && d.data && d.data[0] ? d.data[0] : null}; };
  const days = () => diffDays(state.since, state.until) + 1;
  const prorate = (perMonth) => perMonth * days() / 30.4;
  const usdK = (v) => (v == null || isNaN(v) ? '—' : Math.abs(v) >= 10000 ? (v < 0 ? '−$' : '$') + (Math.abs(v) / 1000).toFixed(1) + 'K' : usd(v, Math.abs(v) >= 1000 ? 0 : 2));
  const pill = (cls, text) => el('span', 'ry-pill ' + cls, text);
  const emptyRow = (tb, cols, text) => { const tr = el('tr'); const td = el('td', 'ry-empty', text); td.colSpan = cols; tr.append(td); tb.append(tr); };
  /* Shared with app2.js */
  window.RYH = {usd, usdK, int, pct, fmtDate, el, pill, emptyRow, one, statusText, days, prorate, state, TARGET, today};

  const num = (name, id, field, fmt) => dash.draw(name, (e) => { const {d, row} = one(id); e.textContent = row ? fmt(row[field]) : statusText(d); });
  num('k-orders', 'kpis', 'orders', int);
  dash.draw('k-orders-origin', (e) => {
    const d = dash.data('orders_origin');
    e.replaceChildren(el('b', 'ot-h', 'Where these orders came from'));
    if (d.status !== 'ok') { e.append(el('span', '', d.status === 'error' ? "Couldn't load the sources." : 'Loading…')); return; }
    if (!d.data.length) { e.append(el('span', '', 'No orders in this period.')); return; }
    d.data.forEach((r) => {
      const row = el('div', 'ot-r');
      const bar = el('div', 'ot-bar'); const f = el('i'); f.style.width = Math.round(r.share * 100) + '%'; bar.append(f);
      row.append(el('span', '', r.channel), el('span', 'ot-n', `${int(r.orders)} · ${pct(r.share, 0)} · ${usd(r.revenue, 0)}`), bar);
      const sub = [r.how, r.codes ? 'code ' + r.codes : ''].filter(Boolean).join(' · ');
      if (sub) row.append(el('span', 'ot-s', sub));
      e.append(row);
    });
    e.append(el('span', 'ot-f', 'Each order counts once. Order: link tag (UTM), outside site, Klaviyo email, purchase Meta or ChatGPT reported that day. Direct / unknown = Shopify saw no tag.'));
  });
  num('k-revenue', 'kpis', 'revenue', usdK);
  num('k-cpa', 'kpis', 'blended_cpa', (v) => (v == null ? 'None yet' : usd(v)));
  num('k-conv', 'kpis', 'site_conversion', (v) => pct(v));
  num('k-visits', 'kpis', 'visits', int);
  num('k-spend', 'kpis', 'spend', usdK);
  num('k-return', 'kpis', 'total_return', (v) => (v == null ? '—' : v.toFixed(2) + '×'));
  num('s-orders', 'kpis', 'orders', int);
  num('s-revenue', 'kpis', 'revenue', (v) => usd(v));
  num('s-aov', 'kpis', 'aov', (v) => usd(v));
  num('s-new', 'kpis', 'new_customers', int);
  num('e-flowrev', 'email_kpis', 'flow_revenue', (v) => usd(v));
  num('e-camprev', 'email_kpis', 'campaign_revenue', (v) => usd(v));
  num('e-deliv', 'email_kpis', 'delivered', int);
  num('e-subs', 'email_kpis', 'new_subscribers', int);
  dash.draw('e-subs-imp', (e) => { const {row} = one('email_kpis'); e.textContent = row && row.imported_subscribers ? `+${int(row.imported_subscribers)} added by importing a list` : ''; });
  dash.draw('s-new-sub', (e) => { e.replaceChildren(); const {row} = one('kpis'); if (!row) return; e.append(pill('info', `Known ${row.known}`), pill('neutral', `To review ${row.to_review}`)); });

  /* Meters under each card: progress toward target, status chip, change vs prior period */
  function delta(field, better) {
    if (state.compare !== 'prev') return null;
    const cur = one('kpis').row, prev = one('kpis_prev').row;
    if (!cur || !prev || prev[field] == null || cur[field] == null) return {cls: 'flat', text: 'prior period loading'};
    const c = cur[field], p = prev[field];
    if (p === 0) return {cls: 'flat', text: c === 0 ? 'same as prior' : 'prior had none'};
    const ch = (c - p) / Math.abs(p);
    const good = better === 'up' ? ch > 0 : ch < 0;
    return {cls: Math.abs(ch) < 0.005 ? 'flat' : good ? 'good' : 'bad', text: `${ch > 0 ? '▲ +' : '▼ '}${(ch * 100).toFixed(0)}% vs prior`};
  }
  function meter(name, field, better, cfg) {
    dash.draw(name, (e) => {
      e.replaceChildren();
      const {row} = one('kpis');
      if (!row) return;
      const c = launchCfg(field, cfg(row));
      const tr = el('div', 'ry-track'); const f = el('div', 'ry-fill ' + (c.fill || '')); f.style.width = Math.max(0, Math.min(1, c.ratio || 0)) * 100 + '%'; tr.append(f);
      const line = el('div', 'ry-mline');
      if (c.chip) line.append(pill(c.chip[0], c.chip[1]));
      line.append(el('span', '', c.text));
      const dl = delta(field, better); if (dl) line.append(el('span', 'ry-delta ' + dl.cls, dl.text));
      e.append(tr, line);
    });
  }
  const pace = (v, target) => { const r = target ? v / target : 0; return {ratio: r, fill: r >= 1 ? 'ok' : r >= 0.6 ? '' : 'warn', chip: r >= 1 ? ['ok', '✓ On pace'] : ['warn', '! Behind pace']}; };
  meter('m-orders', 'orders', 'up', (r) => { const t = prorate(TARGET.ordersPerMonth); return Object.assign(pace(r.orders, t), {text: `target ${Math.round(t)} in ${days()} days`}); });
  meter('m-revenue', 'revenue', 'up', (r) => ({ratio: 0, text: 'read against our own previous weeks'}));
  meter('m-cpa', 'blended_cpa', 'down', (r) => {
    if (r.blended_cpa == null) return {ratio: 0, chip: ['neutral', 'No new customers yet'], text: 'target $30–50'};
    const v = r.blended_cpa;
    return {ratio: Math.min(1, TARGET.cpaHigh / v), fill: v <= TARGET.cpaHigh ? 'ok' : 'bad', chip: v <= TARGET.cpaHigh ? ['ok', '✓ Within target'] : ['bad', '▲ Above $50'], text: 'target $30–50'};
  });
  meter('m-return', 'total_return', 'up', (r) => {
    const v = r.total_return; if (v == null) return {ratio: 0, text: 'no spend yet'};
    return {ratio: v / 1.53, fill: v >= 1.53 ? 'ok' : v >= 1 ? '' : 'bad', chip: v >= 1.53 ? ['ok', '✓ Above beauty median'] : v >= 1 ? ['warn', '● Ads paid back'] : ['bad', '▼ Below 1×'], text: 'beauty median 1.53×'};
  });
  meter('m-conv', 'site_conversion', 'up', (r) => { const v = r.site_conversion || 0; return {ratio: v / TARGET.conv, fill: v >= TARGET.conv ? 'ok' : 'warn', chip: v >= TARGET.conv ? ['ok', '✓ At target'] : ['warn', '! Below 2%'], text: 'target 2%'}; });
  meter('m-visits', 'visits', 'up', (r) => { const t = prorate(TARGET.visitsPerMonth); const partial = state.since < ptDay(new Date(Date.now() - 27.9 * 864e5)); return Object.assign(pace(r.visits, t), {text: `target ${int(t)}${partial ? ' · pixel keeps 28 days' : ''}`}); });
  meter('m-spend', 'spend', 'down', (r) => {
    const bud = one('budget').row, b = bud && bud.has ? bud.period : prorate(TARGET.spendPerMonth), q = b ? r.spend / b : 0;
    return {ratio: q, fill: q > 1.05 ? 'bad' : '', chip: q > 1.05 ? ['bad', '▲ Over budget'] : q < 0.6 ? ['info', '● Room to invest'] : ['ok', '✓ Within budget'], text: `budget ${usdK(b)}`};
  });

  /* Readout with highlights: **text** becomes a highlight */
  const richText = (e, text) => {
    e.replaceChildren();
    String(text || '—').split(/(\*\*[^*]+\*\*)/).forEach((part) => {
      if (/^\*\*[^*]+\*\*$/.test(part)) e.append(el('mark', 'ry-hl', part.slice(2, -2))); else if (part) e.append(document.createTextNode(part));
    });
  };
  ['happened', 'learned', 'next'].forEach((k) => dash.draw('read-' + k, (e) => {
    const {d, row} = one('readout');
    if (row) richText(e, row[k]); else e.textContent = d.status === 'ok' ? 'The weekly summary will write this.' : statusText(d);
  }));
  dash.draw('read-date', (e) => { const {row} = one('readout'); e.textContent = row && row.updated_at ? 'Updated ' + fmtDate(String(row.updated_at).slice(0, 10)) : ''; });

  /* Changes that mark the daily chart, numbered in date order within the shown days */
  const marksIn = (dates) => {
    const d = dash.data('changes_view'); if (d.status !== 'ok' || !d.data) return [];
    const set = new Set(dates);
    return d3.groups(d.data.filter((c) => set.has(c.date)), (c) => c.date).sort((a, b) => a[0].localeCompare(b[0]))
      .map(([date, list], i) => ({date, list, n: i + 1, reviewOnly: list.every((c) => c.type === 'Review')}));
  };
  window.RYH.marksIn = marksIn;
  dash.draw('daily-marks', (e) => {
    e.replaceChildren();
    const d = dash.data('daily'); if (d.status !== 'ok' || !d.data) return;
    const mk = marksIn(d.data.map((r) => r.date));
    if (!mk.length) { e.append(el('span', 'ry-lab', 'No changes logged in these dates. Log one in Learnings.')); return; }
    mk.forEach((g) => g.list.forEach((c) => { const s = el('span', 'ry-mk' + (g.reviewOnly ? ' rv' : '')); s.append(el('b', '', String(g.n)), el('span', '', `${fmtDate(c.date)} · ${c.title}`)); e.append(s); }));
  });

  /* Daily chart */
  dash.draw('daily-chart', {
    mount: (e) => { e.replaceChildren(); const svg = d3.select(e).append('svg').attr('role', 'img'); const tip = d3.select(e).append('div').attr('class', 'ry-ttip').style('display', 'none'); return {svg, tip}; },
    update: (e, {svg, tip}) => {
      const d = dash.data('daily');
      svg.selectAll('*').remove();
      if (d.status !== 'ok' || !d.data) { svg.attr('height', 40).append('text').attr('y', 24).attr('fill', '#6B7488').text(d.status === 'error' ? "Couldn't load the daily data." : '—'); return; }
      const rows = d.data;
      const W = e.clientWidth || 600, H = 270, m = {t: 30, r: 8, b: 26, l: 48};
      svg.attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('aria-label', 'Daily Shopify sales as bars and Meta plus ChatGPT ad spend as a line, in US dollars, with numbered markers on days when something changed');
      const x = d3.scaleBand().domain(rows.map((r) => r.date)).range([m.l, W - m.r]).padding(0.25);
      const y = d3.scaleLinear().domain([0, d3.max(rows, (r) => Math.max(r.sales, r.spend)) || 10]).nice().range([H - m.b, m.t]);
      svg.append('g').attr('class', 'grid').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-(W - m.l - m.r)).tickFormat('')).call((g) => g.select('.domain').remove());
      svg.append('g').attr('class', 'axis').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat((v) => '$' + v)).call((g) => g.select('.domain').remove());
      const step = Math.max(1, Math.ceil(rows.length / Math.max(2, Math.floor((W - m.l) / 56))));
      svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(rows.filter((r, i) => i % step === 0).map((r) => r.date)).tickFormat(fmtDate).tickSize(0)).call((g) => g.select('.domain').attr('stroke', '#E4E7F0'));
      const bw = Math.min(x.bandwidth(), 28);
      svg.append('g').selectAll('path').data(rows.filter((r) => r.sales > 0)).join('path').attr('fill', '#2F4C81')
        .attr('d', (r) => { const x0 = x(r.date) + (x.bandwidth() - bw) / 2, y0 = y(r.sales), h = y(0) - y0, rr = Math.min(4, h, bw / 2); return `M${x0},${y(0)}V${y0 + rr}Q${x0},${y0} ${x0 + rr},${y0}H${x0 + bw - rr}Q${x0 + bw},${y0} ${x0 + bw},${y0 + rr}V${y(0)}Z`; });
      svg.append('g').selectAll('text').data(rows.filter((r) => r.sales > 0)).join('text').attr('x', (r) => x(r.date) + x.bandwidth() / 2).attr('y', (r) => y(r.sales) - 5).attr('text-anchor', 'middle').attr('font-size', 11).attr('font-weight', 600).attr('fill', '#2F4C81').text((r) => '$' + Math.round(r.sales));
      const line = d3.line().x((r) => x(r.date) + x.bandwidth() / 2).y((r) => y(r.spend));
      svg.append('path').datum(rows).attr('fill', 'none').attr('stroke', '#9C8FCC').attr('stroke-width', 2).attr('d', line);
      svg.append('g').selectAll('circle').data(rows).join('circle').attr('cx', (r) => x(r.date) + x.bandwidth() / 2).attr('cy', (r) => y(r.spend)).attr('r', rows.length > 45 ? 0 : 3).attr('fill', '#9C8FCC').attr('stroke', '#fff').attr('stroke-width', 2);
      const mk = marksIn(rows.map((r) => r.date));
      const mg = svg.append('g').attr('class', 'ry-marks');
      mk.forEach((g) => {
        const cx = x(g.date) + x.bandwidth() / 2, col = g.reviewOnly ? '#2E7D5B' : '#1C2536';
        mg.append('line').attr('x1', cx).attr('x2', cx).attr('y1', 20).attr('y2', H - m.b).attr('stroke', col).attr('stroke-dasharray', '3 3').attr('stroke-opacity', 0.5);
        mg.append('circle').attr('cx', cx).attr('cy', 11).attr('r', 9).attr('fill', col);
        mg.append('text').attr('x', cx).attr('y', 15).attr('text-anchor', 'middle').attr('font-size', 10).attr('font-weight', 600).attr('fill', '#fff').text(g.n);
      });
      const cross = svg.append('line').attr('stroke', '#C9CEDB').attr('y1', m.t).attr('y2', H - m.b).style('display', 'none');
      svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).attr('fill', 'transparent')
        .on('pointermove', (ev) => {
          const [px] = d3.pointer(ev); const i = Math.max(0, Math.min(rows.length - 1, Math.floor((px - m.l) / x.step()))); const r = rows[i];
          const cx = x(r.date) + x.bandwidth() / 2; cross.attr('x1', cx).attr('x2', cx).style('display', null);
          tip.style('display', null).selectAll('*').remove();
          tip.append('div').append('b').text(new Date(r.date + 'T12:00:00Z').toLocaleDateString('en-US', {weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC'}));
          tip.append('div').text('Sales ' + usd(r.sales));
          tip.append('div').text(`Spend ${usd(r.spend)} (Meta ${usd(r.meta_spend)}, ChatGPT ${usd(r.chatgpt_spend)})`);
          const g = mk.find((x2) => x2.date === r.date); if (g) g.list.forEach((c) => tip.append('div').text(`${g.n} · ${c.title}`));
          const tw = tip.node().offsetWidth; tip.style('left', Math.max(0, Math.min(W - tw, cx - tw / 2)) + 'px').style('top', '0px');
        })
        .on('pointerleave', () => { cross.style('display', 'none'); tip.style('display', 'none'); });
    },
  });

  /* Horizontal bars helper */
  const hbars = (e, items, fmt) => {
    e.replaceChildren();
    const max = d3.max(items, (i) => i.value) || 1;
    items.forEach((i) => {
      const row = el('div', 'ry-hbar-row'); row.append(el('span', '', i.label));
      const b = el('div', 'ry-hbar'); const s = el('span'); s.style.width = (i.value / max * 100) + '%'; s.style.background = i.color; b.append(s); row.append(b);
      const v = el('span', 'ry-hval', fmt(i.value)); if (i.note) v.append(el('small', '', i.note)); row.append(v);
      e.append(row);
    });
  };
  window.RYH.hbars = hbars;
  dash.draw('spend-split', (e) => {
    const d = dash.data('channels');
    if (d.status !== 'ok' || !d.data) { e.textContent = statusText(d); return; }
    const by = (m) => d.data.find((r) => r.metric === m) || {};
    const sp = by('Spend'), cpc = by('CPC'), tot = (sp.meta || 0) + (sp.chatgpt || 0);
    hbars(e, [
      {label: 'Meta', value: sp.meta || 0, color: '#2F4C81', note: `${tot ? pct((sp.meta || 0) / tot, 0) : '—'} · CPC ${usd(cpc.meta)}`},
      {label: 'ChatGPT', value: sp.chatgpt || 0, color: '#9C8FCC', note: `${tot ? pct((sp.chatgpt || 0) / tot, 0) : '—'} · CPC ${usd(cpc.chatgpt)}`},
    ], (v) => usd(v, 0));
  });
  dash.draw('who-bought', (e) => {
    const d = dash.data('orders_view');
    if (d.status !== 'ok') { e.textContent = statusText(d); return; }
    const c = (k) => d.data.filter((o) => o.class === k).length;
    if (!d.data.length) { e.replaceChildren(el('p', 'ry-empty', 'No orders in this period.')); return; }
    hbars(e, [
      {label: 'New', value: c('New'), color: '#2F4C81'},
      {label: 'Known', value: c('Known'), color: '#9C8FCC'},
      {label: 'To review', value: c('To review'), color: '#6B7488'},
      {label: 'Test', value: c('Test/internal'), color: '#C9CEDB', note: 'not counted'},
    ], int);
  });

  /* Journey strip on the overview */
  /* ---------- Launch stage ---------- */
  const LAUNCH = '2026-11-18';
  const MIN_STEP = 100;
  function stageNow() {
    const wk = Math.max(1, Math.floor((Date.parse(today) - Date.parse(LAUNCH)) / 864e5 / 7) + 1);
    const phase = wk <= 8 ? 0 : wk <= 16 ? 1 : 2;
    return {wk, phase, name: ['Launch', 'Traction', 'Growth'][phase]};
  }
  function launchCfg(field, c) {
    if (stageNow().phase > 0 || field === 'spend') return c;
    return {ratio: 0, fill: '', chip: ['neutral', 'Launch phase'], text: 'building our own baseline'};
  }
  window.RYH.stageNow = stageNow; window.RYH.MIN_STEP = MIN_STEP;
  dash.draw('stage-stamp', (e) => {
    const s = stageNow(); e.replaceChildren();
    e.append(el('span', 'ry-stage-dot'), el('b', '', s.name), el('span', '', 'week ' + s.wk));
  });
  dash.draw('phase-curve', (e) => {
    const s = stageNow(); e.replaceChildren();
    const NS = 'http://www.w3.org/2000/svg', mk = (t, a) => { const n = document.createElementNS(NS, t); Object.entries(a).forEach(([k, v]) => n.setAttribute(k, v)); return n; };
    const W = 600, H = 120, x0 = 20, x1 = 580, yb = 100, yt = 16, total = 24;
    const fx = (w) => x0 + (x1 - x0) * Math.min(1, w / total);
    const fy = (w) => { const t = Math.min(1, w / total); return yb - (yb - yt) / (1 + Math.exp(-10 * (t - 0.55))); };
    const svg = mk('svg', {viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Launch curve: ${s.name}, week ${s.wk}`, class: 'ph-svg'});
    [[0, 8, '#EAEFF9'], [8, 16, '#F1EDFB'], [16, 24, '#F6F7FB']].forEach(([a, b, c]) => svg.append(mk('rect', {x: fx(a), y: 6, width: fx(b) - fx(a), height: yb - 6, fill: c, rx: 8})));
    let d = ''; for (let w = 0; w <= total; w += 0.25) d += (w ? 'L' : 'M') + fx(w).toFixed(1) + ' ' + fy(w).toFixed(1);
    svg.append(mk('path', {d, fill: 'none', stroke: '#C9CEDB', 'stroke-width': 2}));
    let dn = ''; for (let w = 0; w <= Math.min(s.wk, total); w += 0.25) dn += (w ? 'L' : 'M') + fx(w).toFixed(1) + ' ' + fy(w).toFixed(1);
    svg.append(mk('path', {d: dn, fill: 'none', stroke: '#2F4C81', 'stroke-width': 3, 'stroke-linecap': 'round'}));
    svg.append(mk('circle', {cx: fx(Math.min(s.wk, total)), cy: fy(Math.min(s.wk, total)), r: 7, fill: '#2F4C81', stroke: '#fff', 'stroke-width': 3}));
    [['Launch', 0, 8, 'weeks 1-8'], ['Traction', 8, 16, 'weeks 9-16'], ['Growth', 16, 24, 'week 17+']].forEach(([t, a, b, sub]) => { const tx = mk('text', {x: fx(a) + 10, y: yb + 16, 'font-size': 12, 'font-weight': 600, fill: '#1C2536'}); tx.textContent = t; const ts = mk('text', {x: fx(a) + 70, y: yb + 16, 'font-size': 11, fill: '#6B7488'}); ts.textContent = sub; svg.append(tx, ts); });
    const head = el('div', 'ph-head');
    head.append(el('b', '', `${s.name} phase, week ${s.wk}`), el('span', '', ['What matters now: first new customers, which ads earn clicks, and building our own baseline. Small numbers are normal.', 'What matters now: repeating what worked and setting targets from our own first weeks.', 'What matters now: scaling what works against our own targets.'][s.phase]));
    const focus = el('div', 'ph-focus');
    [['Read it against', 'our own previous weeks'], ['Too early to call', `steps under ${MIN_STEP} people`], ['Targets', s.phase === 0 ? 'set from our data after week 8' : 'from our own baseline']].forEach(([k, v]) => { const c = el('div'); c.append(el('span', '', k), el('b', '', v)); focus.append(c); });
    e.append(head, svg, focus);
  });
  const leakIndex = (rows) => leakIndexStage(rows);
  const leakIndexStage = (rows) => { let w = -1, wr = 2; rows.forEach((r, i) => { if (i >= 3 && rows[i - 1].value >= MIN_STEP && r.rate != null && r.rate < wr) { wr = r.rate; w = i; } }); return w; };
  const leakIndexOld = (rows) => { let w = -1, wr = 2; rows.forEach((r, i) => { if (i >= 3 && rows[i - 1].value >= 5 && r.rate != null && r.rate < wr) { wr = r.rate; w = i; } }); return w; };
  window.RYH.leakIndex = leakIndex;
  dash.draw('journey-strip', (e) => {
    const d = dash.data('journey');
    e.replaceChildren();
    if (d.status !== 'ok' || !d.data || !d.data.length) { e.textContent = statusText(d); return; }
    const w = leakIndex(d.data);
    d.data.forEach((r, i) => {
      const s = el('div', 'ry-jstep' + (i === w ? ' is-leak' : ''));
      s.append(el('span', '', r.label || r.step), el('b', '', int(r.value)));
      s.append(el('em', '', i === 0 ? fmtDate(r.from) + ' – ' + fmtDate(r.to) : i === w ? `! Biggest loss: ${pct(r.rate, 0)} continue` : i === 2 && r.rate > 1 ? 'incl. direct, organic, email' : r.rate == null ? '—' : `${pct(Math.min(r.rate, 9.99), r.rate < 0.1 ? 1 : 0)} of previous`));
      e.append(s);
    });
  });

  /* Business */
  const bizRow = () => one('business');
  const needCosts = (e) => {
    const box = el('div', 'ry-cta'); box.append(el('p', '', 'Load product, shipping, fee and fixed costs to see the margin and what each customer can cost.'));
    const b = el('button', 'ry-btn', 'Load costs'); b.addEventListener('click', () => document.querySelectorAll('[data-nav="manual"]').forEach((n) => n.click())); box.append(b); e.append(box);
  };
  dash.draw('biz-snap', (e) => {
    e.replaceChildren(); const {d, row} = bizRow();
    if (!row) { e.textContent = statusText(d); return; }
    if (!row.has_costs) { needCosts(e); return; }
    const items = [['Gross profit', row.gross_profit], ['After ads', row.contribution], ['Net result', row.net]];
    const g = el('div', 'ry-kpis'); g.style.marginBottom = '0';
    items.forEach(([l, v]) => { const k = el('div', 'ry-kpi'); k.append(el('div', 'ry-lab', l), el('div', 'ry-num', usd(v, 0)), pill(v >= 0 ? 'ok' : 'bad', v >= 0 ? '✓ Positive' : '▼ Negative')); g.append(k); });
    const k = el('div', 'ry-kpi'); k.append(el('div', 'ry-lab', 'Gross margin'), el('div', 'ry-num', pct(row.gross_margin, 0)), el('div', 'ry-mline', `break-even ROAS ${row.be_roas == null ? '—' : row.be_roas.toFixed(2) + '×'}`)); g.append(k);
    e.append(g);
  });
  dash.draw('biz-empty', (e) => { e.replaceChildren(); const {row} = bizRow(); if (row && !row.has_costs) { needCosts(e); e.lastChild.style.marginBottom = '16px'; } });
  const bnum = (name, field) => dash.draw(name, (e) => { const {d, row} = bizRow(); e.textContent = !row ? statusText(d) : !row.has_costs ? 'Needs costs' : field === 'be_cpa' ? usd(row[field]) : usdK(row[field]); });
  bnum('b-net', 'net'); bnum('b-gross', 'gross_profit'); bnum('b-contrib', 'contribution'); bnum('b-becpa', 'be_cpa');
  const bmeter = (name, build) => dash.draw(name, (e) => { e.replaceChildren(); const {row} = bizRow(); if (!row || !row.has_costs) return; const [chip, text] = build(row); const line = el('div', 'ry-mline'); if (chip) line.append(pill(chip[0], chip[1])); line.append(el('span', '', text)); e.append(line); });
  bmeter('bm-net', (r) => [r.net >= 0 ? ['ok', '✓ Profitable'] : ['bad', '▼ Loss'], `after ${usd(r.fixed_costs, 0)} fixed costs`]);
  bmeter('bm-gross', (r) => [r.missing_costs ? ['warn', '! Unit cost missing'] : null, r.missing_costs ? `no unit cost yet for ${r.missing_costs}` : `margin ${pct(r.gross_margin, 0)} of revenue`]);
  bmeter('bm-contrib', (r) => [r.contribution >= 0 ? ['ok', '✓ Ads pay back'] : ['warn', '! Ads not paid back'], `after ${usd(r.ad_spend, 0)} in ads`]);
  bmeter('bm-becpa', (r) => { const k = one('kpis').row; const cpa = k && k.blended_cpa; if (cpa == null || r.be_cpa == null) return [['neutral', 'No new customers yet'], 'compare with cost per new customer']; return [cpa <= r.be_cpa ? ['ok', '✓ Below break-even'] : ['bad', '▲ Above break-even'], `today ${usd(cpa)} per new customer`]; });

  dash.draw('waterfall', {
    mount: (e) => { e.replaceChildren(); return {svg: d3.select(e).append('svg').attr('role', 'img'), tip: d3.select(e).append('div').attr('class', 'ry-ttip').style('display', 'none')}; },
    update: (e, {svg, tip}) => {
      const d = dash.data('waterfall'); const b = bizRow().row; svg.selectAll('*').remove();
      if (d.status !== 'ok' || !d.data || !d.data.length) { svg.attr('height', 40).append('text').attr('y', 24).attr('fill', '#6B7488').text(d.status === 'error' ? "Couldn't load." : '—'); return; }
      if (b && !b.has_costs) { svg.attr('height', 40).append('text').attr('y', 24).attr('fill', '#6B7488').text('Load costs in Manual data to draw this.'); return; }
      let run = 0; const rows = d.data.map((r) => { let y0, y1; if (r.kind === 'in') { y0 = 0; y1 = r.value; run = r.value; } else if (r.kind === 'cost') { y0 = run + r.value; y1 = run; run += r.value; } else { y0 = Math.min(0, r.value); y1 = Math.max(0, r.value); } return Object.assign({}, r, {y0, y1}); });
      const W = e.clientWidth || 600, H = 260, m = {t: 22, r: 8, b: 30, l: 52};
      svg.attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('aria-label', 'Waterfall from revenue through each cost to the net result');
      const x = d3.scaleBand().domain(rows.map((r) => r.step)).range([m.l, W - m.r]).padding(0.3);
      const y = d3.scaleLinear().domain([Math.min(0, d3.min(rows, (r) => r.y0)), d3.max(rows, (r) => r.y1) || 1]).nice().range([H - m.b, m.t]);
      svg.append('g').attr('class', 'grid').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-(W - m.l - m.r)).tickFormat('')).call((g) => g.select('.domain').remove());
      svg.append('g').attr('class', 'axis').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat((v) => '$' + d3.format('~s')(v))).call((g) => g.select('.domain').remove());
      svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickSize(0)).call((g) => g.select('.domain').remove());
      svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', '#C9CEDB');
      const color = (r) => (r.kind === 'in' ? '#2F4C81' : r.kind === 'cost' ? '#9C8FCC' : r.value >= 0 ? '#1C2536' : '#A3343B');
      svg.append('g').selectAll('rect').data(rows).join('rect').attr('x', (r) => x(r.step)).attr('width', x.bandwidth()).attr('y', (r) => y(r.y1)).attr('height', (r) => Math.max(1, y(r.y0) - y(r.y1))).attr('rx', 4).attr('fill', color)
        .on('pointermove', (ev, r) => { tip.style('display', null).text(`${r.step}: ${usd(r.value)}`); const tw = tip.node().offsetWidth; tip.style('left', Math.max(0, Math.min(W - tw, x(r.step) + x.bandwidth() / 2 - tw / 2)) + 'px').style('top', '0px'); })
        .on('pointerleave', () => tip.style('display', 'none'));
      svg.append('g').selectAll('text').data(rows).join('text').attr('x', (r) => x(r.step) + x.bandwidth() / 2).attr('y', (r) => y(r.y1) - 5).attr('text-anchor', 'middle').attr('font-size', 11).attr('font-weight', 600).attr('fill', '#1C2536').text((r) => (r.kind === 'cost' ? '−' : '') + usdK(Math.abs(r.value)));
    },
  });
  dash.draw('pace', (e) => {
    e.replaceChildren(); const {d, row} = bizRow();
    if (!row) { e.textContent = statusText(d); return; }
    e.append(el('div', 'ry-num', usdK(row.annual_run_rate)));
    const tr = el('div', 'ry-track'); const f = el('div', 'ry-fill'); f.style.width = Math.min(1, row.annual_run_rate / 100000) * 100 + '%'; tr.append(f); tr.style.marginTop = '10px';
    const line = el('div', 'ry-mline'); line.append(pill(row.annual_run_rate >= 100000 ? 'ok' : 'warn', row.annual_run_rate >= 100000 ? '✓ On pace' : `${pct(row.annual_run_rate / 100000, 0)} of $100k`), el('span', '', 'annualised from this period'));
    e.append(tr, line);
    if (row.has_costs) { const l2 = el('div', 'ry-mline'); l2.append(el('span', '', `Gross margin ${pct(row.gross_margin, 0)} · break-even ROAS ${row.be_roas == null ? '—' : row.be_roas.toFixed(2) + '×'}`)); e.append(l2); }
  });
  const KIND = {unit: 'Per unit', order: 'Per order', percent: '% of revenue', monthly: 'Fixed per month'};
  window.RYH.KIND = KIND;
  dash.draw('costs-use', (tb) => {
    const d = dash.data('costs'); tb.replaceChildren();
    if (d.status !== 'ok') { emptyRow(tb, 3, d.status === 'error' ? "Couldn't load costs." : 'Loading…'); return; }
    const act = d.data.filter((c) => String(c.from || '0000-00') <= state.until.slice(0, 7));
    if (!act.length) { emptyRow(tb, 3, 'No costs loaded yet.'); return; }
    act.forEach((c) => { const tr = el('tr'); tr.dataset.key = c.id; tr.append(el('td', '', c.name), el('td', '', KIND[c.kind] || c.kind), el('td', 'n', c.kind === 'percent' ? Number(c.amount) + '%' : usd(Number(c.amount)))); tb.append(tr); });
  });
})();
