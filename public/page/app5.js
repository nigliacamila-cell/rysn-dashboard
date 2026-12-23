(function () {
  const {usd, int, pct, fmtDate, el, pill, emptyRow, statusText, state, one} = window.RYH;
  const useDb = () => claude.use('db');
  const flag = (id, ok) => document.querySelectorAll('#' + id).forEach((p) => { p.hidden = ok; });

  /* ---------- Layout: sections and panels Camila can hide and show ---------- */
  const LAYOUT_ITEMS = [
    ['start', 'Start here', 'section'], ['where', 'Where we\'re at', 'section'], ['weekly', 'Weekly summary', 'section'], ['learnings', 'Learnings', 'section'], ['briefs', 'Next briefs', 'section'],
    ['business', 'Business', 'section'], ['sales', 'Sales', 'section'], ['journey', 'Customer journey', 'section'],
    ['paid', 'Paid media', 'section'], ['organic', 'Organic social', 'section'], ['email', 'Email', 'section'],
    ['alerts', 'Alerts', 'section'], ['clarity', 'Clarity', 'section'], ['manual', 'Manual data', 'section'], ['feedback', 'Feedback', 'section'],
    ['pace', 'Toward $100k in 2027 (Business)', 'panel'], ['trust', 'Reviews, subscriptions, repeat (Overview)', 'panel'],
    ['proof', 'What we can prove so far (Overview)', 'panel'], ['phase', 'Launch curve (Overview)', 'panel'], ['journey-snap', 'Customer journey at a glance (Overview)', 'panel'],
  ];
  const DEFAULT_HIDDEN = ['clarity', 'pace'];
  const hiddenNow = () => {
    const d = dash.data('layout');
    if (d.status !== 'ok') return new Set(DEFAULT_HIDDEN);
    const row = (d.data || []).find((r) => r.id === 'current');
    return new Set(row && Array.isArray(row.hidden) ? row.hidden : DEFAULT_HIDDEN);
  };
  window.RYL = {isHidden: (id) => hiddenNow().has(id)};
  const applyLayout = () => {
    const h = hiddenNow();
    document.querySelectorAll('.ry-nav[data-nav]').forEach((n) => { n.hidden = h.has(n.dataset.nav); });
    document.querySelectorAll('[data-hide-key]').forEach((p) => { p.hidden = h.has(p.dataset.hideKey); });
    if (state.section && h.has(state.section) && window.RYNAV) window.RYNAV.show('overview');
  };
  dash.onData(applyLayout);
  async function saveLayout(hidden) {
    let ok = true;
    try { const db = await useDb(); await db.doc('data/rysn/layout/current').set({hidden: [...hidden], updated_at: new Date().toISOString()}); } catch (err) { ok = false; }
    flag('layout-unsaved', ok);
  }
  dash.draw('layout-list', (e) => {
    e.replaceChildren();
    const h = hiddenNow();
    [['section', 'Sections in the menu'], ['panel', 'Panels inside a section']].forEach(([kind, title]) => {
      const box = el('div', 'ly-group'); box.append(el('h3', '', title));
      LAYOUT_ITEMS.filter((i) => i[2] === kind).forEach(([key, label]) => {
        const row = el('label', 'ly-row');
        const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = !h.has(key);
        cb.addEventListener('change', () => { const next = hiddenNow(); if (cb.checked) next.delete(key); else next.add(key); saveLayout(next); });
        row.append(cb, el('span', '', label), el('span', 'ry-pill ' + (h.has(key) ? 'neutral' : 'ok'), h.has(key) ? 'Hidden' : 'Shown'));
        box.append(row);
      });
      e.append(box);
    });
  });
  document.querySelectorAll('#layout-showall').forEach((b) => b.addEventListener('click', () => saveLayout(new Set())));

  /* ---------- Trust row on the Overview ---------- */
  const tnum = (name, field, fmt) => dash.draw(name, (e) => { const {d, row} = one('trust'); e.textContent = row ? fmt(row[field]) : statusText(d); });
  tnum('k-reviews', 'reviews_total', int);
  tnum('k-subs', 'subs_period', int);
  tnum('k-repeat', 'repeat_period', int);
  dash.draw('k-reviews-sub', (e) => { e.replaceChildren(); const {row} = one('trust'); if (!row) return; e.append(pill('ok', row.reviews_avg == null ? 'no rating yet' : `★ ${row.reviews_avg.toFixed(1)} average`), el('span', '', `${int(row.reviews_new)} new in these dates`)); });
  dash.draw('k-subs-sub', (e) => { e.replaceChildren(); const {row} = one('trust'); if (!row) return; e.append(el('span', '', `${int(row.subs_total)} since launch · every 2 months, 15% off`)); });
  dash.draw('k-repeat-sub', (e) => { e.replaceChildren(); const {row} = one('trust'); if (!row) return; e.append(el('span', '', `${int(row.repeat_total)} since launch · second order or later`)); });

  /* ---------- Learnings ---------- */
  const DEC_TONE = {Open: 'neutral', 'Too early': 'neutral', Keep: 'ok', Scale: 'ok', Iterate: 'info', Fix: 'warn', Replace: 'warn', Stop: 'bad'};
  const SIG_TONE = {'Above channel': 'ok', 'In line': 'info', 'Below channel': 'warn', 'Too early': 'neutral', 'Not running': 'neutral'};
  const ln = {win: 'l'};
  const perf = () => { const d = dash.data('concept_perf'); return {d, rows: d.status === 'ok' && d.data ? d.data : []}; };
  const concepts = () => { const d = dash.data('concepts'); return d.status === 'ok' && d.data ? d.data : []; };

  document.querySelectorAll('.ln-win').forEach((b) => b.addEventListener('click', () => {
    ln.win = b.dataset.win;
    document.querySelectorAll('.ln-win').forEach((x) => x.classList.toggle('is-on', x.dataset.win === ln.win));
    dash.draw('ln-cards'); dash.draw('ln-window');
  }));
  dash.draw('ln-window', (e) => { e.textContent = ln.win === 'l' ? 'Since launch: Meta from Nov 1, ChatGPT from Nov 18.' : `Picked dates: ${fmtDate(state.since)} – ${fmtDate(state.until)}.`; });

  dash.draw('ln-takeaway', (e) => {
    e.replaceChildren();
    const d = dash.data('angle_compare');
    if (d.status !== 'ok' || !d.data) { e.textContent = statusText(d); return; }
    const parts = [];
    ['ChatGPT', 'Meta'].forEach((ch) => {
      const rows = d.data.filter((r) => r.channel === ch);
      const prob = rows.find((r) => r.angle === 'User problem'), prod = rows.find((r) => r.angle === 'Product');
      if (prob && prod && prob.readable === 'Yes' && prod.readable === 'Yes') {
        const s = el('span');
        s.append(document.createTextNode(`On ${ch}, ads that open with her problem get `), el('mark', 'ry-hl', pct(prob.ctr)), document.createTextNode(' click rate against '), el('mark', 'ry-hl', pct(prod.ctr)), document.createTextNode(` for ads that open with the product (${int(prob.impressions + prod.impressions)} impressions). `));
        parts.push(s);
      } else if (rows.length) {
        parts.push(el('span', '', `On ${ch}, too early to compare angles: only ${rows.filter((r) => r.readable === 'Yes').map((r) => r.angle.toLowerCase()).join(' and ') || 'no angle'} has 1,000 impressions. `));
      }
    });
    if (!parts.length) { e.textContent = 'No concept has delivered yet.'; return; }
    e.append(...parts);
  });

  dash.draw('ln-angles', (tb) => {
    tb.replaceChildren();
    const d = dash.data('angle_compare');
    if (d.status !== 'ok' || !d.data) { emptyRow(tb, 6, d.status === 'error' ? "Couldn't load." : 'Loading…'); return; }
    if (!d.data.length) { emptyRow(tb, 6, 'No concept has delivered yet.'); return; }
    const mx = d3.max(d.data, (r) => r.ctr) || 1;
    d.data.forEach((r) => {
      const tr = el('tr'); tr.dataset.key = r.key;
      const c = el('td', 'n'); const w = el('div', 'tb-bar' + (r.channel === 'ChatGPT' ? ' g' : '')); const t = el('span', 'tb-track'); const b = el('i'); b.style.width = (r.ctr / mx * 100) + '%'; t.append(b); w.append(el('span', 'strong', pct(r.ctr)), t); c.append(w);
      const rd = el('td'); rd.append(r.readable === 'Yes' ? pill('ok', '✓ Readable') : pill('neutral', 'Too early'));
      tr.append(el('td', 'strong', r.channel), el('td', '', r.angle), el('td', 'ry-lab', r.concepts), el('td', 'n', int(r.impressions)), c, rd);
      tb.append(tr);
    });
  });

  const chanBlock = (r, k, label, isMeta) => {
    const p = ln.win + '_' + k + '_';
    const box = el('div', 'ln-ch');
    const head = el('div', 'ln-ch-h'); head.append(el('b', '', label), pill(SIG_TONE[r[p + 'signal']] || 'neutral', r[p + 'signal']));
    box.append(head);
    if (!r[p + 'imp']) { box.append(el('p', 'ry-lab', ln.win === 'l' ? 'No ads matched on this channel.' : 'No delivery in the picked dates.')); return box; }
    const grid = el('div', 'ln-ch-g');
    const m = (lab, val, src) => { const c = el('div'); c.append(el('span', '', lab)); const v = el('b', '', val); v.dataset.source = 'concept_perf'; v.dataset.field = src; v.dataset.where = 'id=' + encodeURIComponent(r.id); c.append(v); grid.append(c); };
    m('Spend', usd(r[p + 'spend'], 0), p + 'spend');
    m('Impr.', int(r[p + 'imp']), p + 'imp');
    m(isMeta ? 'Link clicks' : 'Clicks', int(r[p + 'clicks']), p + 'clicks');
    m('CTR', pct(r[p + 'ctr']), p + 'ctr');
    m('CPC', usd(r[p + 'cpc']), p + 'cpc');
    if (isMeta) m('ATC · purch.', `${int(r[p + 'atc'])} · ${int(r[p + 'purch'])}`, p + 'purch');
    box.append(grid);
    box.append(el('p', 'ry-lab', `Channel CTR on the same dates: ${pct(r[p + 'avg_ctr'])}`));
    return box;
  };
  dash.draw('ln-cards', (e) => {
    e.replaceChildren();
    const {d, rows} = perf();
    if (d.status !== 'ok') { e.append(el('p', 'ry-empty', d.status === 'error' ? "Couldn't load the concepts." : 'Loading…')); return; }
    if (!rows.length) { e.append(el('p', 'ry-empty', 'No concepts yet. Add the first one with the form below.')); return; }
    const text = new Map(concepts().map((c) => [c.id, c]));
    rows.forEach((r) => {
      const c = text.get(r.id) || {};
      const card = el('article', 'ln-card'); card.id = 'concept-' + r.id;
      const top = el('div', 'ln-top');
      top.append(el('h3', '', c.name || r.name), pill('ink', c.angle || 'No angle'), pill(DEC_TONE[c.decision] || 'neutral', 'Decision: ' + (c.decision || 'Open')));
      if (c.channels) top.append(el('span', 'ry-lab', c.channels));
      const edit = el('button', 'ry-btn ghost sm', 'Edit'); edit.type = 'button'; edit.addEventListener('click', () => { document.querySelectorAll('[data-draw="ln-pick"]').forEach((s) => { s.value = r.id; }); pickConcept(r.id, true); }); top.append(edit);
      const body = el('div', 'ln-body');
      const words = el('div', 'ln-words');
      [['Hypothesis', c.hypothesis], ['Test', c.test], ['Result', c.result], ['Next', c.next]].forEach(([k, v]) => { const p = el('div', 'ln-w'); p.append(el('span', '', k), el('p', '', v || '—')); words.append(p); });
      if (c.updated_at) words.append(el('span', 'ry-lab', 'Updated ' + fmtDate(String(c.updated_at).slice(0, 10))));
      const nums = el('div', 'ln-nums');
      nums.append(chanBlock(r, 'meta', 'Meta', true), chanBlock(r, 'gpt', 'ChatGPT', false));
      body.append(words, nums);
      card.append(top, body);
      e.append(card);
    });
  });

  /* Concept form (outside any drawing, so typing survives refreshes) */
  let armed = false;
  const form = () => document.querySelector('#concept-form');
  const FIELDS = ['name', 'match', 'angle', 'channels', 'hypothesis', 'test', 'result', 'decision', 'next'];
  function pickConcept(id, scroll) {
    const f = form(); if (!f) return;
    const c = concepts().find((x) => x.id === id) || {};
    f.elements.concept_id.value = id || '';
    FIELDS.forEach((k) => { if (f.elements[k]) f.elements[k].value = c[k] || (k === 'decision' ? 'Open' : k === 'angle' ? 'User problem' : ''); });
    armed = false;
    document.querySelectorAll('#concept-remove').forEach((b) => { b.hidden = !id; });
    document.querySelectorAll('#concept-remove-confirm').forEach((b) => { b.hidden = true; });
    document.querySelectorAll('#concept-save-new').forEach((b) => { b.hidden = !!id; });
    document.querySelectorAll('#concept-save-edit').forEach((b) => { b.hidden = !id; });
    document.querySelectorAll('#concept-saved').forEach((p) => { p.hidden = true; });
    if (scroll) f.scrollIntoView({behavior: 'smooth', block: 'start'});
  }
  dash.draw('ln-pick', (sel) => {
    const list = [...concepts()].sort((a, b) => (Number(a.order) || 99) - (Number(b.order) || 99));
    const cur = sel.value;
    sel.replaceChildren(new Option('New concept', ''), ...list.map((c) => new Option(c.name, c.id)));
    sel.value = list.some((c) => c.id === cur) ? cur : '';
    sel.onchange = () => pickConcept(sel.value, false);
  });
  const slug = (s) => String(s).toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'concept';
  document.querySelectorAll('#concept-form').forEach((f) => f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const v = (k) => String(f.elements[k].value || '').trim();
    if (!v('name')) return;
    const list = concepts();
    let id = v('concept_id');
    const prev = list.find((c) => c.id === id) || {};
    if (!id) { id = slug(v('name')); if (list.some((c) => c.id === id)) id += '-' + Date.now().toString(36); }
    const doc = Object.assign({}, prev, {order: prev.order || list.length + 1, started: prev.started || state.until, updated_at: new Date().toISOString().slice(0, 10)});
    delete doc.id;
    FIELDS.forEach((k) => { doc[k] = v(k); });
    if (!doc.match) doc.match = doc.name.toLowerCase();
    let ok = true;
    try { const db = await useDb(); await db.doc('data/rysn/concepts/' + id).set(doc); } catch (err) { ok = false; }
    flag('concept-unsaved', ok);
    document.querySelectorAll('#concept-saved').forEach((p) => { p.hidden = !ok; });
    if (ok) { f.elements.concept_id.value = id; document.querySelectorAll('[data-draw="ln-pick"]').forEach((s) => { s.value = id; }); document.querySelectorAll('#concept-save-new').forEach((x) => { x.hidden = true; }); document.querySelectorAll('#concept-save-edit, #concept-remove').forEach((x) => { x.hidden = false; }); }
  }));
  document.querySelectorAll('#concept-remove').forEach((b) => b.addEventListener('click', () => {
    armed = true; b.hidden = true;
    document.querySelectorAll('#concept-remove-confirm').forEach((c) => { c.hidden = false; });
  }));
  document.querySelectorAll('#concept-remove-confirm').forEach((b) => b.addEventListener('click', async () => {
    const f = form(); const id = f && f.elements.concept_id.value; if (!id || !armed) return;
    let ok = true;
    try { const db = await useDb(); await db.doc('data/rysn/concepts/' + id).delete(); } catch (err) { ok = false; }
    flag('concept-unsaved', ok);
    if (ok) { pickConcept('', false); document.querySelectorAll('[data-draw="ln-pick"]').forEach((s) => { s.value = ''; }); }
  }));
  document.querySelectorAll('#concept-new').forEach((b) => b.addEventListener('click', () => { pickConcept('', false); document.querySelectorAll('[data-draw="ln-pick"]').forEach((s) => { s.value = ''; }); }));

  /* Changes log */
  dash.draw('ch-body', (tb) => {
    tb.replaceChildren();
    const d = dash.data('changes');
    if (d.status !== 'ok') { emptyRow(tb, 6, d.status === 'error' ? "Couldn't load." : 'Loading…'); return; }
    if (!d.data.length) { emptyRow(tb, 6, 'Nothing logged yet. Log budget changes, new ads, wording fixes and outside events here.'); return; }
    [...d.data].sort((a, b) => String(b.date).localeCompare(String(a.date))).forEach((c) => {
      const tr = el('tr'); tr.dataset.key = c.id;
      const rm = el('td', 'n'); const b = el('button', 'ry-btn ghost sm', 'Remove'); b.type = 'button'; b.setAttribute('aria-label', 'Remove ' + (c.title || 'change'));
      b.addEventListener('click', async () => { let ok = true; try { const db = await useDb(); await db.doc('data/rysn/changes/' + c.id).delete(); } catch (err) { ok = false; } flag('change-unsaved', ok); });
      rm.append(b);
      tr.append(el('td', '', fmtDate(String(c.date).slice(0, 10))), el('td', '', c.channel || ''), el('td', '', c.type || ''), el('td', 'strong', c.title || ''), el('td', 'ry-lab', c.detail || ''), rm);
      tb.append(tr);
    });
  });
  document.querySelectorAll('#change-form').forEach((f) => f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const v = (k) => String(f.elements[k].value || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v('date')) || !v('title')) return;
    let ok = true;
    try { const db = await useDb(); await db.collection('data/rysn/changes').add({date: v('date'), channel: v('channel'), type: v('type'), title: v('title'), detail: v('detail'), saved_at: new Date().toISOString()}); } catch (err) { ok = false; }
    flag('change-unsaved', ok);
    if (ok) { f.elements.title.value = ''; f.elements.detail.value = ''; }
  }));

  /* Reviews */
  dash.draw('rv-sum', (e) => {
    e.replaceChildren();
    const {d, row} = one('trust');
    if (!row) { e.textContent = statusText(d); return; }
    const big = el('div', 'rv-big'); big.append(el('b', '', int(row.reviews_total)), el('span', '', row.reviews_total === 1 ? 'review' : 'reviews'));
    e.append(big, pill('ok', row.reviews_avg == null ? 'No rating yet' : `★ ${row.reviews_avg.toFixed(1)} average`), el('span', 'ry-lab', 'Judge.me, all active products'));
  });
  dash.draw('rv-list', (e) => {
    e.replaceChildren();
    const d = dash.data('reviews');
    if (d.status !== 'ok' || !d.data) { e.append(el('p', 'ry-empty', d.status === 'error' ? "Couldn't load reviews." : 'Loading…')); return; }
    const list = d.data.filter((r) => r.kind === 'review').sort((a, b) => String(b.date).localeCompare(String(a.date)));
    if (!list.length) { e.append(el('p', 'ry-empty', 'No reviews yet.')); return; }
    list.forEach((r) => {
      const c = el('div', 'rv-card');
      const top = el('div', 'rv-top'); top.append(el('span', 'rv-stars', '★'.repeat(r.rating || 0) + '☆'.repeat(Math.max(0, 5 - (r.rating || 0)))), el('span', 'ry-lab', `${fmtDate(r.date)} · ${r.product}`)); if (r.verified === 'Yes') top.append(pill('ok', 'Verified buyer'));
      c.append(top, el('p', '', r.text));
      e.append(c);
    });
  });
})();
