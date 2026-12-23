/* Where we're at: the story of the project. The text lives in lib/where.js and comes from /api/where, behind the view password. */
(function () {
  const {el, int, one} = window.RYH;
  const root = document.querySelector('#wh-body');
  let data = null;

  const add = (p, ...kids) => { p.append(...kids.filter(Boolean)); return p; };
  const title = (t, note) => add(el('div', 'wh-h'), el('h3', '', t), note && el('p', '', note));
  const quote = (text, when) => add(el('blockquote', 'wh-quote'), el('p', '', `“${text}”`), when && el('cite', '', when));
  const list = (items) => add(el('ul', 'wh-list'), ...items.map((x) => el('li', '', x)));
  const labelled = (label, text) => add(el('div', 'wh-lt'), el('span', 'ry-lab', label), el('p', '', text));

  // Numbers come from the same calculations as Overview and Business, so they always match.
  const live = (t) => t.replace(/\{(new|subs|reviews)\}/g, (_, k) => {
    const {row} = one(k === 'reviews' ? 'trust' : 'proof');
    return row ? int(row[{new: 'new_customers', subs: 'subs', reviews: 'reviews_total'}[k]]) : '—';
  });
  const weekOf = (from) => Math.max(1, Math.floor((Date.parse(window.RYH.today) - Date.parse(from)) / 6048e5) + 1);

  function stage(s) {
    const c = el('div', 'wh-stage ' + s.state);
    add(c, el('span', 'wh-tag', {done: '✓ Done', here: 'We are here', next: 'Next'}[s.state]), el('b', '', s.name), el('span', 'wh-when', s.when));
    if (s.state !== 'here') return add(c, el('p', '', s.text));
    const wk = weekOf(s.from), bar = el('div', 'wh-bar'), i = el('i');
    i.style.width = Math.min(100, wk / s.weeks * 100) + '%'; bar.append(i);
    return add(c, bar, el('p', '', wk <= s.weeks ? `Week ${wk} of the first ${s.weeks}` : `Week ${wk} since launch`));
  }
  function moment(t, n) {
    const d = el('details', 'wh-moment'), sum = el('summary'), body = el('div', 'wh-mbody'), ev = el('ol', 'wh-events');
    d.open = !!t.open;
    add(sum, el('span', 'wh-dot', String(n + 1)), add(el('span', 'wh-mt'), el('b', '', t.name), el('span', 'wh-when', t.when), el('span', 'wh-mtext', t.text)));
    t.events.forEach(([when, what]) => ev.append(add(el('li'), el('time', '', when), el('span', '', what))));
    return add(d, sum, add(body, ev, t.quote && quote(t.quote, 'Rosalyn, by email'), labelled('What we take from it', t.lesson)));
  }
  const table = (heads, rows) => {
    const w = el('div', 'wh-rows'); w.style.setProperty('--cols', heads.length);
    w.setAttribute('role', 'table');
    const line = (cells, role, cls) => { const r = el('div', 'wh-row ' + cls); r.setAttribute('role', 'row'); cells.forEach((c) => r.append(c)); return r; };
    w.append(line(heads.map((h) => { const s = el('span', 'ry-lab', h); s.setAttribute('role', 'columnheader'); return s; }), '', 'head'));
    rows.forEach((r) => w.append(line(r.map((t, i) => { const s = el('div', i ? '' : 'first'); s.setAttribute('role', 'cell'); s.dataset.label = heads[i]; s.append(el('span', '', t)); return s; }), '', '')));
    return w;
  };

  function render() {
    const d = data, hero = el('div', 'wh-top'), star = el('div', 'wh-star'), up = el('div', 'wh-next');
    add(star, el('span', 'wh-tag', 'Our north star'), el('p', 'wh-line', d.north.text), add(el('div', 'wh-pillars'), ...d.north.pillars.map((p) => el('span', '', p))));
    const go = el('button', 'wh-link', d.nextUp.link + ' →'); go.type = 'button'; go.addEventListener('click', () => { window.RYNAV.show(d.nextUp.goto); window.scrollTo(0, 0); });
    add(up, el('span', 'wh-tag', 'Next step'), el('b', '', d.nextUp.title), el('p', '', d.nextUp.text), go);
    add(hero, star, up);

    const before = el('div', 'ry-panel');
    const paintBefore = () => before.replaceChildren(table(['', 'In August', 'Today'], d.before.map(([a, b, c]) => [a, b, live(c)])));
    paintBefore(); window.dash.onData(paintBefore);

    root.replaceChildren(
      add(el('div', 'wh-stages'), ...d.stages.map(stage)), hero,
      title('Vision, mission and how we work'),
      add(el('div', 'wh-three'), ...d.vision.map((v) => add(el('div', 'wh-card'), el('span', 'ry-lab', v.label), el('b', '', v.title), el('p', '', v.text), quote(v.quote, v.when)))),
      add(el('div', 'wh-team'), ...d.team.map(([n, r]) => add(el('div'), el('b', '', n), el('span', '', r)))),
      title('What we know so far', 'Three things the work has taught us.'),
      add(el('div', 'wh-three'), ...d.learned.map((l) => add(el('div', 'wh-card'), el('b', '', l.title), el('p', '', l.text)))),
      title('Then and now'), before,
      title('How we got here', 'Open a stage to see what happened and what we take from it.'),
      add(el('div', 'wh-line-v'), ...d.timeline.map(moment)),
      title('What changed along the way', 'Rosalyn says something, the work changes, and we learn from it.'),
      add(el('div', 'wh-loops'), ...d.loops.map((l) => add(el('div', 'wh-card'), add(el('p', 'wh-said'), l.said, el('span', 'wh-when', l.when)), labelled('What changed', l.changed), labelled('What we learned', l.learned)))),
      title('What exists today', 'Everything made so far, by area.'),
      add(el('div', 'ry-panel wh-built'), ...d.built.map(([a, items]) => add(el('div'), el('b', '', a), list(items)))),
      title('What\'s still missing'),
      add(el('div', 'ry-panel'), table(['Gap', 'Today', 'To close it'], d.missing)),
      title('Opportunities we aren\'t using yet'),
      add(el('div', 'ry-panel'), table(['Opportunity', 'Why it matters', 'First step'], d.chances)),
      title('Where we\'re going'),
      add(el('div', 'wh-three'), ...d.ahead.map(([a, t], i) => add(el('div', 'wh-card' + (i ? '' : ' now')), el('b', '', a), el('p', '', t)))),
      add(el('div', 'wh-close'), quote(d.close.quote, d.close.when)),
      el('p', 'wh-foot', 'Written ' + new Date(d.written + 'T12:00:00Z').toLocaleDateString('en-US', {month: 'long', day: 'numeric', year: 'numeric'}) + '. Customers, subscriptions and reviews update with the dashboard.'),
    );
  }

  (async () => {
    const h = {}, v = localStorage.getItem('rysn_view_key'), e = localStorage.getItem('rysn_edit_key');
    if (v) h['x-view-key'] = v; if (e) h['x-edit-key'] = e;
    try {
      const r = await fetch('/api/where', {headers: h}); if (!r.ok) throw new Error('HTTP ' + r.status);
      data = await r.json();
    } catch (err) { root.replaceChildren(el('p', 'ry-empty', 'Couldn\'t load this section. Reload the page to try again.')); return; }
    render();
  })();
})();
