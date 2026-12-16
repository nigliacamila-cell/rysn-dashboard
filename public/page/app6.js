(function () {
  const {usd, int, pct, fmtDate, el, pill, emptyRow, statusText, one} = window.RYH;
  const useDb = () => claude.use('db');
  const flag = (id, ok) => document.querySelectorAll('#' + id).forEach((p) => { p.hidden = ok; });
  const rowsOf = (id) => { const d = dash.data(id); return d.status === 'ok' && d.data ? d.data : []; };
  const remove = (path, err) => async () => { let ok = true; try { const db = await useDb(); await db.doc(path).delete(); } catch (e) { ok = false; } flag(err, ok); };

  /* ---------- Overview: what we can prove so far ---------- */
  dash.draw('proof', (e) => {
    const {d, row: r} = one('proof');
    if (!r) { e.textContent = statusText(d); return; }
    e.replaceChildren();
    const add = (q, v, chip, text) => { const w = el('div', 'pf-row'), t = el('div', 'pf-d'); t.append(pill(chip[0], chip[1]), el('p', '', text)); w.append(el('div', 'pf-q', q), el('div', 'pf-v', v), t); e.append(w); };
    add('Do people who don\'t know us buy?', int(r.new_customers), r.new_customers ? ['ok', '● Early signal'] : ['neutral', 'Not yet'],
      `New customers, out of ${int(r.orders)} orders.${r.to_review ? ` ${int(r.to_review)} still to classify.` : ''}`);
    add('What does a new customer cost?', r.cost_new == null ? '—' : usd(r.cost_new, 0), ['neutral', 'Building baseline'],
      r.cost_new == null ? 'No new customers yet.' : `Their first order averages ${usd(r.first_order, 0)}, so second orders and a lower cost both matter.`);
    add('Do they come back?', int(r.second_orders), r.second_new ? ['ok', '● Early signal'] : ['neutral', 'Too early'],
      `Second orders, ${int(r.subs)} on subscription. ${r.second_new ? `${int(r.second_new)} from new customers.` : r.reorder ? `The plan renews every 2 months, so new customers start to reorder around ${fmtDate(r.reorder)}.` : ''}`);
    const both = r.prob_ctr != null && r.prod_ctr != null;
    add('Which message earns the click?', r.prob_ctr == null ? '—' : pct(r.prob_ctr), both ? ['ok', '✓ Clear on ChatGPT'] : ['neutral', 'Too early'],
      both ? `Ads that open with her problem, against ${pct(r.prod_ctr)} for the product. Meta can't be compared yet.` : 'No angle pair has 1,000 impressions each.');
    add('Which ad brought each sale?', `${int(r.sourced)} of ${int(r.orders)}`, r.sourced && r.sourced === r.orders ? ['ok', '✓ Tracked'] : ['info', 'Setup in progress'],
      'Orders that carry their source. It needs link tags reaching the Shopify checkout and the ChatGPT "Sales" conversion linked to its campaigns.');
  });

  /* ---------- Business: sales by product ---------- */
  dash.draw('by-product', (tb) => {
    const d = dash.data('by_product'); tb.replaceChildren();
    if (d.status !== 'ok' || !d.data) { emptyRow(tb, 7, d.status === 'error' ? "Couldn't load products." : 'Loading…'); return; }
    if (!d.data.length) { emptyRow(tb, 7, 'No products yet.'); return; }
    d.data.forEach((r) => {
      const tr = el('tr'); tr.dataset.key = r.product;
      const c = el('td', 'n'); if (r.unit_cost == null) c.append(pill('neutral', 'Needs cost')); else c.textContent = usd(r.unit_cost);
      tr.append(el('td', 'strong', r.product), el('td', 'n', int(r.units)), el('td', 'n strong', usd(r.revenue)), el('td', 'n', r.units ? pct(r.share, 0) : '—'), el('td', 'n', usd(r.per_unit)), c, el('td', 'n', usd(r.unit_margin)));
      tb.append(tr);
    });
  });
  dash.draw('cost-products', (s) => {
    const cur = s.value, names = rowsOf('by_product').map((r) => r.product).filter((p) => p !== 'Product not read yet').sort();
    s.replaceChildren(new Option('All products'), ...names.map((n) => new Option(n)));
    s.value = names.includes(cur) ? cur : 'All products';
  });
  document.querySelectorAll('#cost-form').forEach((f) => { const k = f.elements.kind; const sync = () => document.querySelectorAll('#cost-product').forEach((l) => { l.hidden = k.value !== 'unit'; }); k.addEventListener('change', sync); sync(); });

  /* ---------- Manual data: ad budget ---------- */
  dash.draw('budget-now', (e) => { const {row: b} = one('budget'); e.textContent = b && b.has ? `Now: Meta ${usd(b.meta_now, 0)} a day${b.meta_paused ? ' (paused)' : ''} · ChatGPT ${usd(b.chatgpt_now, 0)} a day${b.chatgpt_paused ? ' (paused)' : ''} · ${usd(b.week_now, 0)} a week` : ''; });
  dash.draw('budgets-body', (tb) => {
    const d = dash.data('budgets'); tb.replaceChildren();
    if (d.status !== 'ok') { emptyRow(tb, 5, d.status === 'error' ? "Couldn't load budgets." : 'Loading…'); return; }
    if (!d.data.length) { emptyRow(tb, 5, 'No budgets saved. Until then the page uses $1,000 a month.'); return; }
    [...d.data].sort((a, b) => String(b.from).localeCompare(String(a.from))).forEach((r) => {
      const tr = el('tr'), rm = el('td', 'n'), b = el('button', 'ry-btn ghost sm', 'Remove'); b.type = 'button'; b.setAttribute('aria-label', `Remove ${r.channel} budget from ${r.from}`);
      b.addEventListener('click', remove('data/rysn/budgets/' + r.id, 'budget-unsaved')); rm.append(b);
      tr.append(el('td', '', fmtDate(r.from)), el('td', 'strong', r.channel), el('td', 'n', usd(Number(r.per_day)) + (r.paused ? ' · paused' : '')), el('td', 'ry-lab', r.note || ''), rm); tb.append(tr);
    });
  });
  document.querySelectorAll('#budget-form').forEach((f) => f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const v = (k) => String(f.elements[k].value || '').trim(), per = Number(v('per_day'));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v('from')) || !(per >= 0)) return;
    let ok = true;
    try { const db = await useDb(); await db.doc(`data/rysn/budgets/${v('from')}-${v('channel').toLowerCase()}`).set({from: v('from'), channel: v('channel'), per_day: per, paused: v('status') === 'Paused', note: v('note'), saved_at: new Date().toISOString()}); } catch (e) { ok = false; }
    flag('budget-unsaved', ok);
    if (ok) { f.elements.per_day.value = ''; f.elements.note.value = ''; }
  }));

  /* ---------- Next briefs ---------- */
  const ST = {Proposed: 'info', 'Waiting on a test': 'neutral', Briefing: 'ink', 'In design': 'ink', Live: 'ok', Parked: 'neutral'};
  dash.draw('bf-take', (e) => {
    const {d, row: m} = one('brief_math');
    if (!m) { e.textContent = statusText(d); return; }
    e.replaceChildren();
    const t = (s) => e.append(document.createTextNode(s)), hl = (s) => e.append(el('mark', 'ry-hl', s));
    const onMeta = rowsOf('concept_perf').filter((c) => c.l_meta_imp > 0), read = onMeta.filter((c) => c.l_meta_imp >= 1000);
    if (m.paused) { t('Meta is '); hl('paused for now'); t(', so this is the moment to choose what goes in next. '); }
    if (onMeta.length) { t('So far '); hl(`${read.length} of ${onMeta.length} concepts`); t(` ${read.length === 1 ? 'has' : 'have'} enough impressions to read${read.length ? ` (${read.map((c) => c.name).join(', ')})` : ''}. `); }
    if (m.cpm && m.days_one) { t('Reading one new concept costs about '); hl(usd(m.cpm, 0)); t(`: ${Math.ceil(m.days_one)} days at ${usd(m.per_day, 0)} a day. Two concepts take twice that, so brief few and different.`); }
  });
  const cell = (imp, ctr, read) => { const c = el('td'), s = el('div', 'bf-sig'); if (read === 'Never run') s.append(pill('neutral', 'Never run')); else s.append(el('span', 'strong', pct(ctr)), el('span', 'ry-lab', int(imp) + ' impr.'), pill(read === 'Readable' ? 'ok' : 'neutral', read === 'Readable' ? '✓ Readable' : 'Too early')); c.append(s); return c; };
  dash.draw('bf-map', (tb) => {
    const d = dash.data('angle_map'); tb.replaceChildren();
    if (d.status !== 'ok' || !d.data) { emptyRow(tb, 4, d.status === 'error' ? "Couldn't load." : 'Loading…'); return; }
    d.data.forEach((r) => { const tr = el('tr'); tr.dataset.key = r.angle; tr.append(el('td', 'strong', r.angle), el('td', 'ry-lab', r.concepts || '—'), cell(r.meta_imp, r.meta_ctr, r.meta_read), cell(r.gpt_imp, r.gpt_ctr, r.gpt_read)); tb.append(tr); });
  });
  const dirs = () => [...rowsOf('brief_directions')].sort((a, b) => (Number(a.order) || 99) - (Number(b.order) || 99));
  const built = (b) => { const want = String(b.concepts || '').toLowerCase().split(',').map((s) => s.trim()).filter(Boolean); return rowsOf('concept_perf').filter((c) => want.includes(String(c.name).toLowerCase())); };
  const evidence = (b) => built(b).flatMap((c) => [['Meta', 'l_meta'], ['ChatGPT', 'l_gpt']].map(([ch, k]) => (c[k + '_imp'] ? {name: c.name, ch, imp: c[k + '_imp'], ctr: c[k + '_ctr'], avg: c[k + '_avg_ctr'], spend: c[k + '_spend'], purch: k === 'l_meta' ? c[k + '_purch'] : 0, early: c[k + '_imp'] < 1000} : null)).filter(Boolean));
  const evText = (x) => `${pct(x.ctr)} CTR (channel ${pct(x.avg)}), ${int(x.imp)} impr., ${usd(x.spend, 0)}${x.purch ? `, ${int(x.purch)} purchase${x.purch > 1 ? 's' : ''} reported` : ''}${x.early ? ', too early' : ''}`;
  const PARTS = [['The question it answers', 'question'], ['Who and when', 'who'], ['Why now', 'why'], ['What we have', 'have'], ['Watch for', 'watch']];
  const starter = (b) => {
    const ev = evidence(b), {row: m} = one('brief_math');
    return [`Write a RYSN Meta ad brief with the rysn-ad-brief skill.`, '', `Direction: ${b.name}`, `Angle: ${b.angle}`, ...PARTS.filter(([, k]) => b[k]).map(([l, k]) => `${l}: ${b[k]}`), '',
      `Our numbers since launch (dashboard, data through ${fmtDate(window.RYH.today)}):`, ...(ev.length ? ev.map((x) => `- ${x.name} on ${x.ch}: ${evText(x)}`) : ['- This angle has never run.']), m && m.cpm ? `- Meta charges about ${usd(m.cpm, 0)} per 1,000 impressions.` : '', '',
      'Current rules (they replace older ones in the Ad System):', '- Price is $129. No discount in the ad. Link: https://www.rysnskincare.com/product/body-renewal-duo', '- Say "targeted treatment" instead of naming body parts (Rosalyn, Dec 15).', '- "Treatment" is allowed. +105% is the look of sagging, never firmness.', '- Check every study number and its label against the Citruslabs report. Always add the source line.',
      '', 'My idea for the concept: '].filter((l, i, a) => !(l === '' && a[i - 1] === '')).join('\n');
  };
  dash.draw('bf-cards', (e) => {
    const d = dash.data('brief_directions');
    if (e.querySelector('textarea')) return; // a brief starter is open for copying
    e.replaceChildren();
    if (d.status !== 'ok') { e.append(el('p', 'ry-empty', d.status === 'error' ? "Couldn't load the directions." : 'Loading…')); return; }
    if (!d.data.length) { e.append(el('p', 'ry-empty', 'No directions yet. Add the first one with the form below.')); return; }
    dirs().forEach((b) => {
      const card = el('article', 'ln-card'), top = el('div', 'ln-top'), body = el('div', 'ln-body'), words = el('div', 'ln-words'), live = el('div', 'bf-live');
      const edit = el('button', 'ry-btn ghost sm', 'Edit'); edit.type = 'button'; edit.addEventListener('click', () => pick(b.id, true));
      top.append(el('h3', '', b.name), pill('ink', b.angle || 'No angle'), pill(ST[b.status] || 'neutral', b.status || 'Proposed'), edit);
      PARTS.forEach(([l, k]) => { if (!b[k]) return; const w = el('div', 'ln-w'); w.append(el('span', '', l), el('p', k === 'question' ? 'bf-q' : '', b[k])); words.append(w); });
      live.append(el('h4', '', 'What our numbers say'));
      const ev = evidence(b);
      if (!ev.length) live.append(el('p', 'ry-lab', 'This angle has never run, so there is no number yet. That is the reason to test it.'));
      ev.forEach((x) => { const r = el('div', 'bf-ev'); r.append(el('b', '', `${x.name} · ${x.ch}`), el('span', '', evText(x))); live.append(r); });
      const btn = el('button', 'ry-btn', 'Copy brief starter'); btn.type = 'button'; btn.style.justifySelf = 'start';
      btn.addEventListener('click', async () => {
        const text = starter(b);
        try { await navigator.clipboard.writeText(text); btn.textContent = '✓ Copied. Paste it in Claude'; setTimeout(() => { btn.textContent = 'Copy brief starter'; }, 3000); }
        catch (err) { const ta = el('textarea', 'ry-in bf-txt'); ta.value = text; ta.readOnly = true; btn.replaceWith(ta); ta.select(); }
      });
      live.append(btn); body.append(words, live); card.append(top, body); e.append(card);
    });
  });

  /* Direction form */
  let current = '';
  const F = ['name', 'order', 'angle', 'status', 'concepts', 'who', 'why', 'question', 'have', 'watch'];
  const form = document.querySelector('#brief-form'), rmBtn = document.querySelector('#brief-remove');
  function pick(id, scroll) {
    const b = dirs().find((x) => x.id === id) || {}; current = b.id || '';
    F.forEach((k) => { form.elements[k].value = b[k] != null ? b[k] : k === 'angle' ? 'User problem' : k === 'status' ? 'Proposed' : k === 'order' ? dirs().length + 1 : ''; });
    rmBtn.hidden = !current; rmBtn.textContent = 'Remove direction'; flag('brief-saved', true); flag('brief-unsaved', true);
    document.querySelectorAll('[data-draw="bf-pick"]').forEach((s) => { s.value = current; });
    if (scroll) form.scrollIntoView({behavior: 'smooth', block: 'start'});
  }
  dash.draw('bf-pick', (s) => { s.replaceChildren(new Option('New direction', ''), ...dirs().map((b) => new Option(b.name, b.id))); s.value = current; s.onchange = () => pick(s.value, false); });
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const prev = Object.assign({}, dirs().find((x) => x.id === current)); delete prev.id;
    const doc = Object.assign(prev, Object.fromEntries(F.map((k) => [k, String(form.elements[k].value || '').trim()])), {updated_at: new Date().toISOString().slice(0, 10)});
    if (!doc.name) return; doc.order = Number(doc.order) || 99;
    let id = current || doc.name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'direction';
    if (!current && dirs().some((b) => b.id === id)) id += '-' + Date.now().toString(36);
    let ok = true;
    try { const db = await useDb(); await db.doc('data/rysn/brief_directions/' + id).set(doc); } catch (e) { ok = false; }
    flag('brief-unsaved', ok); flag('brief-saved', !ok);
    if (ok) { current = id; rmBtn.hidden = false; }
  });
  rmBtn.addEventListener('click', async () => {
    if (rmBtn.textContent !== 'Click to confirm removal') { rmBtn.textContent = 'Click to confirm removal'; return; }
    await remove('data/rysn/brief_directions/' + current, 'brief-unsaved')();
    if (document.querySelector('#brief-unsaved').hidden) pick('', false);
  });
})();
