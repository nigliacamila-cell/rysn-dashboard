(function () {
  const {usd, int, pct, fmtDate, el, pill, emptyRow, statusText, state, KIND, hbars, leakIndex} = window.RYH;
  const CLASSES = ['New', 'Known', 'Test/internal', 'To review'];
  const useDb = () => claude.use('db');
  const flag = (id, ok) => document.querySelectorAll('#' + id).forEach((p) => { p.hidden = ok; });

  /* ---------- Sales ---------- */
  async function saveClass(order, cls) {
    let ok = true;
    try { const db = await useDb(); await db.doc('data/rysn/classifications/' + order.replace('#', '')).set({order, class: cls, updated_at: new Date().toISOString()}); } catch (err) { ok = false; }
    flag('class-unsaved', ok);
  }
  dash.draw('orders-body', (tb) => {
    const d = dash.data('orders_view');
    tb.replaceChildren();
    if (d.status !== 'ok') { emptyRow(tb, 8, d.status === 'error' ? "Couldn't load Shopify orders." : 'Loading…'); return; }
    if (!d.data.length) { emptyRow(tb, 8, 'No orders in this period.'); return; }
    [...d.data].sort((a, b) => b.date.localeCompare(a.date)).forEach((o) => {
      const tr = el('tr');
      const who = el('td'); const wb = el('div', 'od-who'); const ini = (o.customer || '?').split(/\s+/).map((w) => w[0] || '').join('').slice(0, 2).toUpperCase(); wb.append(el('span', 'od-av ' + (o.class === 'New' ? 'new' : o.class === 'Known' ? 'known' : o.class === 'Test/internal' ? 'test' : ''), ini || '?'), el('span', 'strong', o.customer || 'No name')); who.append(wb);
      const on = el('td', 'strong', o.order + ' '); if (o.subscription === 'Yes') on.append(pill('ok', '↻ Subscription')); if (o.repeat) on.append(document.createTextNode(' '), pill('info', '2nd+ order'));
      tr.append(el('td', '', fmtDate(o.date)), on, who, el('td', 'n strong', usd(o.total)), el('td', '', o.code));
      const td = el('td'); const sel = el('select', 'ry-class'); sel.setAttribute('aria-label', 'Classification for ' + o.order);
      CLASSES.forEach((c) => sel.append(new Option(c, c))); sel.value = o.class;
      sel.addEventListener('change', () => saveClass(o.order, sel.value)); td.append(sel); tr.append(td);
      const sh = el('td'); sh.append(o.shipping === 'Shipped' ? pill('ok', '✓ Shipped') : o.shipping === 'Overdue' ? pill('bad', '! Overdue') : pill('warn', '◷ To ship')); tr.append(sh);
      const ms = el('td'); ms.append(o.origin === 'No UTM' ? pill('neutral', 'No UTM') : pill('ink', o.origin)); if (o.origin_detail) ms.append(el('div', 'ry-lab', o.origin_detail)); tr.append(ms);
      tb.append(tr);
    });
  });
  dash.draw('ship-alert', (e) => {
    const d = dash.data('orders_view'); e.replaceChildren();
    if (d.status !== 'ok') return;
    const late = d.data.filter((o) => o.shipping === 'Overdue');
    if (late.length) e.append(el('p', 'ry-note', `! ${late.length} order${late.length > 1 ? 's' : ''} not shipped after 3 days: ${late.map((o) => o.order).join(', ')}.`));
  });
  dash.draw('co-summary', (e) => {
    const d = dash.data('checkouts_view');
    if (d.status !== 'ok') { e.textContent = '—'; return; }
    const real = d.data.filter((c) => c.dup !== 'Duplicate');
    e.textContent = `${real.length} real attempt${real.length === 1 ? '' : 's'} · ${usd(d3.sum(real, (c) => c.total), 0)} left in checkout`;
  });
  dash.draw('co-body', (tb) => {
    const d = dash.data('checkouts_view'); tb.replaceChildren();
    if (d.status !== 'ok') { emptyRow(tb, 4, d.status === 'error' ? "Couldn't load checkouts." : 'Loading…'); return; }
    if (!d.data.length) { emptyRow(tb, 4, 'No abandoned checkouts in this period.'); return; }
    [...d.data].reverse().forEach((c) => {
      const tr = el('tr'); tr.dataset.key = c.id;
      const note = el('td'); note.append(c.dup === 'Duplicate' ? pill('neutral', 'Duplicate of the record before') : pill('info', 'Attempt'));
      tr.append(el('td', '', fmtDate(c.date)), el('td', '', c.time), el('td', 'n', usd(c.total)), note); tb.append(tr);
    });
  });

  /* ---------- Customer journey ---------- */
  dash.draw('journey-window', (e) => {
    const d = dash.data('journey'); e.replaceChildren();
    if (d.status !== 'ok' || !d.data || !d.data[0]) return;
    const r = d.data[0];
    if (r.from > state.since || r.to < state.until) e.append(el('p', 'ry-note', `Meta keeps pixel stats for 28 days, so every step covers ${fmtDate(r.from)} – ${fmtDate(r.to)}, not the full period.`));
  });
  dash.draw('journey', (e) => {
    const d = dash.data('journey'); e.replaceChildren();
    if (d.status !== 'ok' || !d.data || !d.data.length) { e.textContent = d.status === 'error' ? "Couldn't load the journey." : '—'; return; }
    const rows = d.data, w = leakIndex(rows);
    const lmax = Math.log10((d3.max(rows, (r) => r.value) || 1) + 1);
    const seg = [['meta', '#2F4C81'], ['chatgpt', '#9C8FCC'], ['other', '#6B7488'], ['site', '#1C2536']];
    rows.forEach((r, i) => {
      if (i) {
        const g = el('div', 'ry-jgap' + (i === w ? ' is-leak' : ''));
        const mid = el('span');
        const txt = r.rate == null ? 'no one at the step before' : i === 2 && r.rate > 1 ? `${int(r.value)} visits from ${int(rows[1].value)} ad clicks: the rest come from direct, organic and email` : `${i === w ? '! Biggest loss: ' : '↓ '}${pct(r.rate, r.rate < 0.1 ? 1 : 0)} continue`;
        mid.append(el('span', '', txt));
        g.append(el('span'), mid, el('span'));
        e.append(g);
      }
      const row = el('div', 'ry-jrow');
      row.append(el('div', 'ry-jstage', r.stage));
      const nm = el('div', 'ry-jname'); nm.append(el('b', '', r.label || r.step), el('small', '', r.source));
      const bar = el('div', 'ry-jbar'); const full = r.value ? Math.log10(r.value + 1) / lmax * 100 : 0;
      seg.forEach(([k, c]) => { if (r[k] > 0) { const s = el('span'); s.style.width = (full * r[k] / r.value) + '%'; s.style.background = c; bar.append(s); } });
      nm.append(bar);
      const parts = seg.filter(([k]) => r[k] > 0 && k !== 'site').map(([k]) => `${k === 'meta' ? 'Meta' : k === 'chatgpt' ? 'ChatGPT' : 'Organic'} ${int(r[k])}`);
      if (parts.length > 1) nm.append(el('small', '', parts.join(' · ')));
      row.append(nm, el('div', 'ry-jval', int(r.value)));
      e.append(row);
    });
  });
  dash.draw('leak-pick', (e) => {
    const d = dash.data('journey');
    const rows = d.status === 'ok' && d.data ? d.data : [];
    const w = leakIndex(rows);
    const show = new Set(w >= 0 ? [rows[w].step] : []);
    const clicked = rows[1]; if (clicked && clicked.rate != null && clicked.rate < 0.01 && rows[0].value >= 1000) show.add('Clicked');
    document.querySelectorAll('[data-leak]').forEach((p) => { p.hidden = !show.has(p.dataset.leak); });
    e.replaceChildren();
    if (rows.length && !show.size) { const p = el('p', 'ry-leak'); p.append(el('b', '', 'Too early to call. '), document.createTextNode(`The later steps have fewer than ${window.RYH.MIN_STEP || 100} people, so a drop there says more about volume than about the site. We name a leak once each step has enough people.`)); e.append(p); }
  });
  dash.draw('after', (e) => {
    const d = dash.data('journey_after');
    if (d.status !== 'ok' || !d.data) { e.textContent = statusText(d); return; }
    hbars(e, d.data.map((r, i) => ({label: r.label, value: r.value, color: ['#2F4C81', '#9C8FCC', '#1C2536'][i]})), int);
  });

  /* ---------- Paid media ---------- */
  const fmtBy = (f, v) => (f === 'usd' ? usd(v) : f === 'pct' ? pct(v) : int(v));
  function bench(metric, ch, v) {
    if (v == null) return null;
    if (ch === 'meta' && metric === 'CPM') return v > 19.53 ? ['bad', '▲ above median'] : ['ok', '▼ below median'];
    if (ch === 'meta' && metric === 'CTR') return v >= 0.0253 ? ['ok', '▲ above median'] : ['bad', '▼ below median'];
    if (ch === 'meta' && metric === 'Cost per purchase') return v <= 40.44 ? ['ok', '▼ below median'] : ['bad', '▲ above median'];
    if (ch === 'chatgpt' && metric === 'CTR') return v >= 0.0157 ? ['ok', '▲ top-brand level'] : v >= 0.0068 ? ['warn', '● above average'] : ['bad', '▼ below average'];
    if (ch === 'chatgpt' && metric === 'CPC') return v <= 5 ? ['ok', '● within $3–$5'] : ['warn', '▲ above $5'];
    return null;
  }
  dash.draw('channels-body', (tb) => {
    const d = dash.data('channels'); tb.replaceChildren();
    if (d.status !== 'ok' || !d.data) { emptyRow(tb, 3, d.status === 'error' ? "Couldn't load ad data." : 'Loading…'); return; }
    d.data.forEach((r) => {
      const tr = el('tr'); tr.append(el('td', 'strong', r.metric));
      ['meta', 'chatgpt'].forEach((ch) => {
        const td = el('td', 'n'); td.append(el('span', 'strong', fmtBy(r.fmt, r[ch])));
        tr.append(td);
      });
      tb.append(tr);
    });
  });
  const tbBar = (txt, share, cls) => { const td = el('td', 'n'); const w = el('div', 'tb-bar' + (cls ? ' ' + cls : '')); const tr = el('span', 'tb-track'); const b = el('i'); b.style.width = Math.max(0, Math.min(1, share || 0)) * 100 + '%'; tr.append(b); w.append(el('span', '', txt), tr); td.append(w); return td; };
  dash.draw('meta-cr-body', (tb) => {
    const d = dash.data('meta_creatives'); tb.replaceChildren();
    if (d.status !== 'ok' || !d.data) { emptyRow(tb, 7, d.status === 'error' ? "Couldn't load Meta ads." : 'Loading…'); return; }
    if (!d.data.length) { emptyRow(tb, 7, 'No Meta delivery in this period.'); return; }
    const mxS = d3.max(d.data, (a) => a.spend) || 1, mxC = d3.max(d.data, (a) => a.ctr_link) || 1;
    d.data.forEach((a, i) => { const tr = el('tr'); const n = el('td', 'strong', a.ad + ' '); if (i === 0) n.append(pill('ink', 'Top spend')); tr.append(n, tbBar(usd(a.spend), a.spend / mxS, ''), tbBar(pct(a.ctr_link), a.ctr_link / mxC, 'g'), el('td', 'n', usd(a.cpc)), el('td', 'n', int(a.lpv)), el('td', 'n', int(a.atc)), el('td', 'n', int(a.purchases))); tb.append(tr); });
  });
  dash.draw('gpt-cr-body', (tb) => {
    const d = dash.data('gpt_creatives'); tb.replaceChildren();
    if (d.status !== 'ok' || !d.data) { emptyRow(tb, 6, d.status === 'error' ? "Couldn't load ChatGPT ads." : 'Loading…'); return; }
    if (!d.data.length) { emptyRow(tb, 6, 'No ChatGPT delivery in this period.'); return; }
    const best = d3.max(d.data.filter((a) => a.impressions >= 200), (a) => a.ctr);
    d.data.forEach((a) => { const tr = el('tr'); const n = el('td', 'strong', a.ad + ' '); if (a.ctr != null && a.ctr === best) n.append(pill('ok', '✓ Best CTR')); tr.append(n, tbBar(usd(a.spend), a.spend / (d3.max(d.data, (x) => x.spend) || 1), ''), el('td', 'n', int(a.impressions)), el('td', 'n', int(a.clicks)), tbBar(pct(a.ctr), (a.ctr || 0) / (d3.max(d.data, (x) => x.ctr) || 1), 'g'), el('td', 'n', usd(a.cpc))); tb.append(tr); });
  });
  dash.draw('learning', (e) => {
    const d = dash.data('meta_adset'); e.replaceChildren();
    if (d.status !== 'ok') { e.textContent = d.status === 'error' ? "Couldn't load the ad set." : '—'; return; }
    d.data.forEach((s) => {
      const p = el('p'); p.append(el('b', '', s.name + ' '));
      p.append(pill(s.status === 'ACTIVE' ? 'ok' : 'warn', (s.status === 'ACTIVE' ? '✓ ' : '! ') + (s.status || 'Unknown').toLowerCase()));
      let stage = 'Meta does not report a learning stage for this ad set right now.';
      if (s.learning) { try { const L = JSON.parse(s.learning); stage = 'Learning stage: ' + (L.status || 'unknown').toLowerCase().replace(/_/g, ' ') + (L.conversions != null ? `, ${L.conversions} conversions counted` : ''); } catch (err) { /* keep default */ } }
      e.append(p, el('p', 'ry-lab', stage));
      const b = window.RYH.one('budget').row;
      if (b && b.has) e.append(el('p', 'ry-lab', b.meta_now ? `Current budget: ${usd(b.meta_now, 0)} a day.` : 'Meta is paused: no daily budget is on. Next concepts are in Next briefs.'));
    });
  });
  dash.draw('manual-body', (tb) => {
    const d = dash.data('manual'); tb.replaceChildren();
    if (d.status !== 'ok') { emptyRow(tb, 6, d.status === 'error' ? "Couldn't load." : 'Loading…'); return; }
    d.data.forEach((r) => { const tr = el('tr'); tr.dataset.key = r.id; tr.append(el('td', 'strong', r.channel), el('td', 'n', usd(r.spend)), el('td', 'n', int(r.impressions)), el('td', 'n', int(r.clicks)), el('td', 'n', pct(r.ctr)), el('td', 'n', usd(r.cpc))); tb.append(tr); });
  });

  /* ---------- Email ---------- */
  dash.draw('flows-body', (tb) => {
    const d = dash.data('flows_view'); tb.replaceChildren();
    if (d.status !== 'ok' || !d.data) { emptyRow(tb, 7, d.status === 'error' ? "Couldn't load Klaviyo flows." : 'Loading…'); return; }
    if (!d.data.length) { emptyRow(tb, 7, 'No flow sends in this period.'); return; }
    d.data.forEach((f) => { const tr = el('tr'); const s = el('td'); s.append(pill(f.status === 'Live' ? 'ok' : 'neutral', f.status === 'Live' ? '✓ Live' : f.status)); tr.append(el('td', 'strong', f.name), s, el('td', 'n', int(f.delivered)), el('td', 'n', pct(f.open_rate, 0)), el('td', 'n', pct(f.click_rate, 0)), el('td', 'n', int(f.conversions)), el('td', 'n strong', usd(f.revenue))); tb.append(tr); });
  });
  dash.draw('camp-body', (tb) => {
    const d = dash.data('klaviyo_campaigns'); tb.replaceChildren();
    if (d.status !== 'ok') { emptyRow(tb, 5, d.status === 'error' ? "Couldn't load campaigns." : 'Loading…'); return; }
    if (!d.data.length) { emptyRow(tb, 5, 'No campaigns sent in this period.'); return; }
    d.data.forEach((c) => { const tr = el('tr'); tr.append(el('td', 'strong', c.name), el('td', '', c.send_time), el('td', 'n', int(c.delivered)), el('td', 'n', pct(c.open_rate, 0)), el('td', 'n', usd(c.revenue))); tb.append(tr); });
  });
  dash.draw('subs-chart', {
    mount: (e) => { e.replaceChildren(); return {svg: d3.select(e).append('svg').attr('role', 'img'), tip: d3.select(e).append('div').attr('class', 'ry-ttip').style('display', 'none')}; },
    update: (e, {svg, tip}) => {
      const d = dash.data('subs'); svg.selectAll('*').remove();
      if (d.status !== 'ok') { svg.attr('height', 40).append('text').attr('y', 24).attr('fill', '#6B7488').text(d.status === 'error' ? "Couldn't load subscribers." : '—'); return; }
      const rows = d.data, W = e.clientWidth || 400, H = 200, m = {t: 10, r: 8, b: 26, l: 32};
      svg.attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('aria-label', 'New email subscribers per day');
      const x = d3.scaleBand().domain(rows.map((r) => r.date)).range([m.l, W - m.r]).padding(0.25);
      const y = d3.scaleLinear().domain([0, Math.max(3, d3.max(rows, (r) => r.new_subscribers) || 0)]).nice().range([H - m.b, m.t]);
      svg.append('g').attr('class', 'axis').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(3).tickFormat(d3.format('d'))).call((g) => g.select('.domain').remove());
      const step = Math.max(1, Math.ceil(rows.length / Math.max(2, Math.floor((W - m.l) / 56))));
      svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(rows.filter((r, i) => i % step === 0).map((r) => r.date)).tickFormat(fmtDate).tickSize(0)).call((g) => g.select('.domain').attr('stroke', '#E4E7F0'));
      const bw = Math.min(x.bandwidth(), 22);
      svg.append('g').selectAll('rect').data(rows.filter((r) => r.new_subscribers > 0)).join('rect').attr('x', (r) => x(r.date) + (x.bandwidth() - bw) / 2).attr('width', bw).attr('y', (r) => y(r.new_subscribers)).attr('height', (r) => y(0) - y(r.new_subscribers)).attr('rx', 3).attr('fill', '#2F4C81');
      svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).attr('fill', 'transparent')
        .on('pointermove', (ev) => { const [px] = d3.pointer(ev); const i = Math.max(0, Math.min(rows.length - 1, Math.floor((px - m.l) / x.step()))); const r = rows[i]; tip.style('display', null).text(`${fmtDate(r.date)}: ${r.new_subscribers} new`); const tw = tip.node().offsetWidth; tip.style('left', Math.max(0, Math.min(W - tw, x(r.date) - tw / 2)) + 'px').style('top', '0px'); })
        .on('pointerleave', () => tip.style('display', 'none'));
    },
  });

  /* ---------- Email by email ---------- */
  const flowState = {id: null};
  const when = (day) => (day == null ? '' : day === 0 ? 'right away' : day < 1 ? `after ${Math.max(1, Math.round(day * 24))} h` : `day ${Math.round(day * 10) / 10}`);
  const stepsOf = () => {
    const d = dash.data('flow_steps');
    if (d.status !== 'ok' || !d.data) return {d, flows: [], steps: []};
    const flows = [...new Map(d.data.map((r) => [r.flow_id, {id: r.flow_id, name: r.flow, live: r.flow_status === 'live', sent: 0}])).values()];
    d.data.forEach((r) => { flows.find((f) => f.id === r.flow_id).sent += r.delivered; });
    flows.sort((a, b) => (b.live - a.live) || (b.sent - a.sent));
    if (!flowState.id || !flows.find((f) => f.id === flowState.id)) flowState.id = flows[0] ? flows[0].id : null;
    return {d, flows, steps: d.data.filter((r) => r.flow_id === flowState.id)};
  };
  const redrawFlow = () => ['flow-sum', 'flow-chart', 'flow-steps'].forEach((n) => dash.draw(n));
  dash.draw('flow-pick', (sel) => {
    const {flows} = stepsOf();
    sel.replaceChildren(...flows.map((f) => new Option(`${f.name}${f.live ? '' : ' (draft)'} · ${int(f.sent)} sent`, f.id)));
    if (flowState.id) sel.value = flowState.id;
    sel.onchange = () => { flowState.id = sel.value; redrawFlow(); };
  });
  const flagsFor = (steps) => {
    const act = steps.filter((s) => s.delivered > 0);
    const avgOpen = act.length ? d3.sum(act, (s) => s.opens) / d3.sum(act, (s) => s.delivered) : null;
    const opened = act.filter((s) => s.opens > 0);
    const avgCtor = opened.length ? d3.sum(opened, (s) => s.clicks) / d3.sum(opened, (s) => s.opens) : null;
    const bestOpen = act.length > 1 ? d3.max(act, (s) => s.open_rate) : null;
    const out = new Map();
    const early = d3.sum(act, (s) => s.delivered) < 200;
    steps.forEach((s, i) => {
      const f = [];
      if (!s.delivered) f.push(['neutral', 'No sends in this period']);
      else if (early || s.delivered < 50) { f.push(['neutral', 'Too early to call']); if (s.conversions > 0) f.push(['ok', `${int(s.conversions)} order${s.conversions > 1 ? 's' : ''}`]); }
      else {
        if (bestOpen != null && s.open_rate === bestOpen && s.open_rate > 0) f.push(['ok', '✓ Best open rate']);
        if (avgOpen != null && act.length > 1 && s.open_rate < avgOpen * 0.8) f.push(['warn', '! Test the subject line']);
        if (avgCtor != null && avgCtor > 0 && s.opens > 0 && s.ctor < avgCtor * 0.7) f.push(['warn', '! Review content and button']);
        if (avgCtor === 0 && s.opens > 0) f.push(['info', '● No clicks yet']);
        if (s.unsub_rate != null && s.unsub_rate > 0.02) f.push(['bad', `▲ ${pct(s.unsub_rate, 0)} unsubscribed`]);
        const prev = steps.slice(0, i).reverse().find((p) => p.delivered > 0);
        if (prev && prev.still_in_flow != null && s.still_in_flow != null && s.still_in_flow < prev.still_in_flow * 0.6) f.push(['info', '↓ Big drop before this email']);
        if (s.conversions > 0) f.push(['ok', `✓ ${int(s.conversions)} order${s.conversions > 1 ? 's' : ''}`]);
      }
      out.set(s.key, f);
    });
    return {out, avgOpen, avgCtor};
  };
  dash.draw('flow-sum', (e) => {
    e.replaceChildren();
    const {d, steps} = stepsOf();
    if (d.status !== 'ok') { e.append(el('p', 'ry-empty', d.status === 'error' ? "Couldn't load the flow emails." : 'Loading…')); return; }
    if (!steps.length) { e.append(el('p', 'ry-empty', 'No flow emails in this period.')); return; }
    const sent = d3.sum(steps, (s) => s.delivered), {avgOpen, avgCtor} = flagsFor(steps);
    const line = el('div', 'ry-mline');
    line.append(pill('ink', `${steps.length} email${steps.length > 1 ? 's' : ''}`), el('span', '', `${int(sent)} delivered · open rate ${avgOpen == null ? '—' : pct(avgOpen, 0)} · click-to-open ${avgCtor == null ? '—' : pct(avgCtor, 0)} · ${usd(d3.sum(steps, (s) => s.revenue), 0)} attributed`));
    if (sent < 200) line.append(pill('neutral', 'Too early to call: under 200 sends'));
    e.append(line);
  });
  dash.draw('flow-chart', {
    mount: (e) => { e.replaceChildren(); return {svg: d3.select(e).append('svg').attr('role', 'img'), tip: d3.select(e).append('div').attr('class', 'ry-ttip').style('display', 'none')}; },
    update: (e, {svg, tip}) => {
      const {d, steps} = stepsOf(); svg.selectAll('*').remove();
      if (d.status !== 'ok' || !steps.length) { svg.attr('height', 40).append('text').attr('y', 24).attr('fill', '#6B7488').text(d.status === 'error' ? "Couldn't load." : '—'); return; }
      const W = e.clientWidth || 600, H = 230, m = {t: 18, r: 8, b: 40, l: 36};
      svg.attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('aria-label', 'Delivered, opened and clicked for each email of the flow, in send order');
      const x = d3.scaleBand().domain(steps.map((s) => s.key)).range([m.l, W - m.r]).padding(0.22);
      const keys = [['delivered', '#C9CEDB'], ['opens', '#2F4C81'], ['clicks', '#9C8FCC']];
      const xi = d3.scaleBand().domain(keys.map((k) => k[0])).range([0, x.bandwidth()]).padding(0.12);
      const y = d3.scaleLinear().domain([0, Math.max(3, d3.max(steps, (s) => s.delivered) || 0)]).nice().range([H - m.b, m.t]);
      svg.append('g').attr('class', 'grid').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-(W - m.l - m.r)).tickFormat('')).call((g) => g.select('.domain').remove());
      svg.append('g').attr('class', 'axis').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat(d3.format('d'))).call((g) => g.select('.domain').remove());
      const ax = svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickSize(0).tickFormat((k) => { const s = steps.find((t) => t.key === k); return s.code; })).call((g) => g.select('.domain').attr('stroke', '#E4E7F0'));
      ax.selectAll('.tick').append('text').attr('y', 24).attr('fill', '#6B7488').attr('font-size', 10).text((k) => { const s = steps.find((t) => t.key === k); return when(s.day); });
      const g = svg.append('g').selectAll('g').data(steps).join('g').attr('transform', (s) => `translate(${x(s.key)},0)`);
      g.selectAll('rect').data((s) => keys.map(([k, c]) => ({k, c, v: s[k]}))).join('rect').attr('x', (r) => xi(r.k)).attr('width', xi.bandwidth()).attr('y', (r) => y(r.v)).attr('height', (r) => Math.max(0, y(0) - y(r.v))).attr('rx', 3).attr('fill', (r) => r.c);
      g.append('text').attr('x', x.bandwidth() / 2).attr('y', (s) => y(s.delivered) - 5).attr('text-anchor', 'middle').attr('font-size', 11).attr('font-weight', 600).attr('fill', '#1C2536').text((s) => (s.delivered ? pct(s.open_rate, 0) + ' open' : ''));
      g.append('rect').attr('width', x.bandwidth()).attr('y', m.t).attr('height', H - m.t - m.b).attr('fill', 'transparent')
        .on('pointermove', (ev, s) => { tip.style('display', null).selectAll('*').remove(); tip.append('div').append('b').text(`${s.code} · ${s.subject || s.name}`); tip.append('div').text(`${int(s.delivered)} delivered · ${int(s.opens)} opened · ${int(s.clicks)} clicked`); const tw = tip.node().offsetWidth; tip.style('left', Math.max(0, Math.min(W - tw, x(s.key) + x.bandwidth() / 2 - tw / 2)) + 'px').style('top', '0px'); })
        .on('pointerleave', () => tip.style('display', 'none'));
    },
  });
  dash.draw('flow-steps', (e) => {
    e.replaceChildren();
    const {d, steps} = stepsOf();
    if (d.status !== 'ok' || !steps.length) { e.textContent = d.status === 'error' ? "Couldn't load." : '—'; return; }
    const {out} = flagsFor(steps);
    const metric = (label, value, ratio, lav) => { const m = el('div', 'ry-sm' + (lav ? ' lav' : '')); m.append(el('span', '', label), el('b', '', value)); if (ratio != null) { const i = el('i'); const em = el('em'); em.style.width = Math.max(0, Math.min(1, ratio)) * 100 + '%'; i.append(em); m.append(i); } return m; };
    steps.forEach((s) => {
      const card = el('div', 'ry-step' + (s.delivered ? '' : ' is-zero'));
      const n = el('div', 'ry-step-n'); n.append(el('b', '', s.code), el('span', '', when(s.day)));
      const subj = el('div', 'ry-subj'); subj.append(el('b', '', s.subject || s.name), el('small', '', s.preview || s.name));
      const fl = el('div', 'ry-flags'); (out.get(s.key) || []).forEach(([c, t]) => fl.append(pill(c, t))); subj.append(fl);
      const ms = el('div', 'ry-smetrics');
      ms.append(
        metric('Delivered', int(s.delivered), null),
        metric('Still in flow', s.still_in_flow == null ? '—' : pct(s.still_in_flow, 0), s.still_in_flow),
        metric('Open rate', pct(s.open_rate, 0), s.open_rate),
        metric('Click-to-open', pct(s.ctor, 0), s.ctor, true),
        metric('Unsub · orders', `${pct(s.unsub_rate, 0)} · ${int(s.conversions)}`, null),
      );
      card.append(n, subj, ms);
      e.append(card);
    });
  });

  /* ---------- Alerts ---------- */
  async function resolveAlert(id, status) {
    let ok = true;
    try { const db = await useDb(); await db.doc('data/rysn/alerts/' + id).update({status, resolved_at: new Date().toISOString()}); } catch (err) { ok = false; }
    flag('alert-unsaved', ok);
  }
  dash.draw('alerts-body', (tb) => {
    const d = dash.data('alerts'); tb.replaceChildren();
    if (d.status !== 'ok') { emptyRow(tb, 5, d.status === 'error' ? "Couldn't load alerts." : 'Loading…'); return; }
    if (!d.data.length) { emptyRow(tb, 5, 'No alerts yet. The daily check records anything worth a look here.'); return; }
    [...d.data].sort((a, b) => String(b.date).localeCompare(String(a.date))).forEach((a) => {
      const tr = el('tr'); const st = el('td');
      const open = a.status !== 'resolved';
      st.append(open ? pill('warn', '! Open') : pill('ok', '✓ Resolved'), document.createTextNode(' '));
      const b = el('button', 'ry-btn ghost sm', open ? 'Mark resolved' : 'Reopen'); b.addEventListener('click', () => resolveAlert(a.id, open ? 'resolved' : 'open')); st.append(b);
      tr.append(el('td', '', a.date ? fmtDate(String(a.date).slice(0, 10)) : '—'), el('td', 'strong', a.type || '—'), el('td', '', a.detail || ''), el('td', '', a.action || ''), st);
      tb.append(tr);
    });
  });

  /* ---------- Manual data ---------- */
  async function addRow(path, row, errId, form) {
    let ok = true;
    try { const db = await useDb(); await db.collection(path).add(Object.assign(row, {saved_at: new Date().toISOString()})); } catch (err) { ok = false; }
    flag(errId, ok);
    if (ok && form) form.querySelectorAll('input[name="amount"], input[name="value"], input[name="note"], input[name="name"]').forEach((i) => { i.value = ''; });
  }
  async function removeRow(path, errId) {
    let ok = true;
    try { const db = await useDb(); await db.doc(path).delete(); } catch (err) { ok = false; }
    flag(errId, ok);
  }
  document.querySelectorAll('#cost-form').forEach((f) => f.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const v = (n) => f.elements[n].value;
    const amount = Number(v('amount'));
    if (!v('name').trim() || !(amount >= 0) || !/^\d{4}-\d{2}$/.test(v('from'))) return;
    addRow('data/rysn/costs', {name: v('name').trim(), kind: v('kind'), product: v('kind') === 'unit' ? v('product') || 'All products' : '', amount, from: v('from'), note: v('note').trim()}, 'cost-unsaved', f);
  }));
  document.querySelectorAll('#signal-form').forEach((f) => f.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const v = (n) => f.elements[n].value;
    const value = Number(v('value'));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v('date')) || !(value >= 0)) return;
    addRow('data/rysn/manual_metrics', {date: v('date'), channel: v('channel'), metric: v('metric'), value, note: v('note').trim()}, 'signal-unsaved', f);
  }));
  dash.draw('costs-body', (tb) => {
    const d = dash.data('costs'); tb.replaceChildren();
    if (d.status !== 'ok') { emptyRow(tb, 7, d.status === 'error' ? "Couldn't load costs." : 'Loading…'); return; }
    if (!d.data.length) { emptyRow(tb, 7, 'No costs yet. Start with the product cost per Duo and shipping per order.'); return; }
    [...d.data].sort((a, b) => String(a.kind).localeCompare(String(b.kind))).forEach((c) => {
      const tr = el('tr'); tr.dataset.key = c.id;
      const rm = el('td', 'n'); const b = el('button', 'ry-btn ghost sm', 'Remove'); b.setAttribute('aria-label', 'Remove ' + c.name); b.addEventListener('click', () => removeRow('data/rysn/costs/' + c.id, 'cost-unsaved')); rm.append(b);
      tr.append(el('td', 'strong', c.name), el('td', '', KIND[c.kind] || c.kind), el('td', '', c.kind === 'unit' ? c.product || 'All products' : '—'), el('td', 'n', c.kind === 'percent' ? Number(c.amount) + '%' : usd(Number(c.amount))), el('td', '', c.from || '—'), el('td', 'ry-lab', c.note || ''), rm);
      tb.append(tr);
    });
  });
  dash.draw('signals-body', (tb) => {
    const d = dash.data('manual_metrics'); tb.replaceChildren();
    if (d.status !== 'ok') { emptyRow(tb, 6, d.status === 'error' ? "Couldn't load." : 'Loading…'); return; }
    if (!d.data.length) { emptyRow(tb, 6, 'Nothing loaded yet. Instagram reach and link clicks join the Customer journey.'); return; }
    [...d.data].sort((a, b) => String(b.date).localeCompare(String(a.date))).forEach((r) => {
      const tr = el('tr'); tr.dataset.key = r.id;
      const rm = el('td', 'n'); const b = el('button', 'ry-btn ghost sm', 'Remove'); b.addEventListener('click', () => removeRow('data/rysn/manual_metrics/' + r.id, 'signal-unsaved')); rm.append(b);
      tr.append(el('td', '', fmtDate(String(r.date).slice(0, 10))), el('td', 'strong', r.channel), el('td', '', r.metric), el('td', 'n strong', int(Number(r.value))), el('td', 'ry-lab', r.note || ''), rm);
      tb.append(tr);
    });
  });
})();
