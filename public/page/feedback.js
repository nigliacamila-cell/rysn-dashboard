/* Feedback: a form for the client, and the answers for whoever has the edit password. */
(function () {
  const {el, pill} = window.RYH;
  const DRAFT = 'rysn_feedback_draft';
  const SCORE = ['1', '2', '3', '4', '5'];

  /* ---------- Questions. To add one, add a line: the form and the answers view read from here. ----------
     type: long | short | one (pick one) | many (pick several) | rate (rows of 1 to 5) | nps (0 to 10)
     quote: true = can be used as a testimonial when she gives permission. Don't reuse an id. */
  const PARTS = [
    {title: 'Your story', note: 'A few lines each is perfect. Write the way you talk.', items: [
      {id: 'before', type: 'long', q: 'What was going on with your brand when you first wrote to me? What felt heaviest?', quote: true},
      {id: 'hesitate', type: 'long', q: 'Was there anything that made you hesitate before we started?', quote: true},
      {id: 'working', type: 'long', q: 'Was there a moment when you thought “ok, this is working”? What happened?', quote: true},
      {id: 'different', type: 'long', q: 'What\'s different now, in the brand and in your week?', quote: true},
    ]},
    {title: 'How the service feels', note: 'Be as honest as you like. This is the part that helps me improve.', items: [
      {id: 'service', type: 'rate', q: 'How are we doing on each of these?', ends: ['Needs work', 'Excellent'], rows: [
        ['s_comms', 'Communication and response time'], ['s_clarity', 'Reports and dashboard are easy to understand'],
        ['s_strategy', 'Strategy and ideas'], ['s_speed', 'Things get done on time'], ['s_brand', 'I understand your brand and your customer']]},
      {id: 'feeling', type: 'many', q: 'When you think about your marketing today, how do you feel?', options: ['Calm', 'Confident', 'Excited', 'Supported', 'Curious', 'Unsure', 'Impatient', 'Overwhelmed']},
      {id: 'updates', type: 'one', q: 'The amount of updates you get from me is…', options: ['Too little', 'Just right', 'Too much']},
      {id: 'keep', type: 'long', q: 'What should I keep doing exactly as it is?', quote: true},
      {id: 'improve', type: 'long', q: 'What is one thing I could do better?'},
      {id: 'unsaid', type: 'long', q: 'Is there anything you\'ve wanted to ask or tell me and haven\'t yet?'},
    ]},
    {title: 'This dashboard', items: [
      {id: 'dash_use', type: 'one', q: 'How often do you open this dashboard?', options: ['Every week', 'A few times a month', 'Rarely', 'Not yet']},
      {id: 'dash_for', type: 'long', q: 'What do you use it for? If you don\'t use it much, what gets in the way?'},
      {id: 'dash_wish', type: 'long', q: 'What would you add or change to make it more useful for you?'},
    ]},
    {title: 'Working with Delfi', note: 'About the design and the ads made for RYSN.', items: [
      {id: 'delfi', type: 'rate', q: 'How is the creative work going?', ends: ['Needs work', 'Excellent'], na: true, rows: [
        ['d_brand', 'The ads look and feel like RYSN'], ['d_ideas', 'The ideas feel fresh'],
        ['d_feedback', 'Your comments are understood and applied'], ['d_speed', 'Pieces are ready on time']]},
      {id: 'delfi_like', type: 'long', q: 'What do you like most about Delfi\'s work? Is there a piece you loved?', quote: true},
      {id: 'delfi_change', type: 'long', q: 'What would you like to see more of, or done differently?'},
    ]},
    {title: 'Looking back, and sharing', items: [
      {id: 'proud', type: 'long', q: 'Which result are you most proud of so far? It doesn\'t have to be a number.', quote: true},
      {id: 'friend', type: 'long', q: 'If a friend with a brand asked you what I do, what would you tell her?', quote: true},
      {id: 'nps', type: 'nps', q: 'How likely are you to recommend working with me?', ends: ['Not likely', 'Very likely']},
      {id: 'share', type: 'one', q: 'May I share your words as a testimonial?', options: ['Yes, with my name and brand', 'Yes, without my name', 'Ask me first', 'No, keep them private']},
      {id: 'credit', type: 'short', q: 'If yes, how should I credit you?', placeholder: 'e.g. name, role, brand'},
      {id: 'video', type: 'one', q: 'Would you record a short video (under a minute) about it?', options: ['Yes', 'Maybe later', 'No']},
    ]},
  ];

  async function api(method, url, body) {
    const h = {'Content-Type': 'application/json'};
    const v = localStorage.getItem('rysn_view_key'), e = localStorage.getItem('rysn_edit_key');
    if (v) h['x-view-key'] = v; if (e) h['x-edit-key'] = e;
    const r = await fetch(url, {method, headers: h, body: body ? JSON.stringify(body) : undefined});
    const out = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(out.error || 'HTTP ' + r.status), {status: r.status});
    return out;
  }

  /* ---------- Form ---------- */
  const form = document.querySelector('#fb-form'), done = document.querySelector('#fb-done');
  const err = document.querySelector('#fb-unsaved'), fields = document.querySelector('#fb-fields');
  const choice = (type, name, value, label) => {
    const l = el('label', 'fb-opt'), i = el('input'); i.type = type; i.name = name; i.value = value;
    l.append(i, el('span', '', label)); return l;
  };
  const ends = (e) => { const d = el('div', 'fb-ends'); d.append(el('span', '', '1 = ' + e[0]), el('span', '', '5 = ' + e[1])); return d; };
  function field(it) {
    if (it.type === 'long' || it.type === 'short') {
      const l = el('label', 'fb-q'), i = el(it.type === 'long' ? 'textarea' : 'input', 'ry-in');
      i.name = it.id; i.maxLength = it.type === 'long' ? 4000 : 160; if (it.type === 'long') i.rows = 3; if (it.placeholder) i.placeholder = it.placeholder;
      l.append(el('span', 'fb-t', it.q), i); return l;
    }
    const f = el('fieldset', 'fb-q'); f.append(el('legend', 'fb-t', it.q));
    if (it.type === 'rate') {
      f.append(ends(it.ends));
      it.rows.forEach(([id, label]) => {
        const r = el('div', 'fb-row'), o = el('div', 'fb-scale'); r.setAttribute('role', 'radiogroup'); r.setAttribute('aria-label', label);
        SCORE.forEach((n) => o.append(choice('radio', id, n, n)));
        if (it.na) o.append(choice('radio', id, 'N/A', 'N/A'));
        r.append(el('span', '', label), o); f.append(r);
      });
      return f;
    }
    const o = el('div', it.type === 'nps' ? 'fb-scale nps' : 'fb-opts');
    if (it.type === 'nps') for (let n = 0; n <= 10; n++) o.append(choice('radio', it.id, String(n), String(n)));
    else it.options.forEach((x) => o.append(choice(it.type === 'many' ? 'checkbox' : 'radio', it.id, x, x)));
    f.append(o);
    if (it.type === 'nps') { const d = el('div', 'fb-ends'); d.append(el('span', '', '0 = ' + it.ends[0]), el('span', '', '10 = ' + it.ends[1])); f.append(d); }
    return f;
  }
  PARTS.forEach((p, i) => {
    const box = el('div', 'ry-panel'), h = el('div', 'ry-phead'); h.append(el('span', 'fb-n', String(i + 1)), el('h3', '', p.title)); box.append(h);
    if (p.note) box.append(el('p', 'fb-note', p.note));
    p.items.forEach((it) => box.append(field(it)));
    fields.append(box);
  });
  const MANY = new Set(PARTS.flatMap((p) => p.items).filter((i) => i.type === 'many').map((i) => i.id));
  const read = () => {
    const out = {};
    for (const [k, v] of new FormData(form)) { const t = String(v).trim(); if (!t) continue; if (MANY.has(k)) (out[k] = out[k] || []).push(t); else out[k] = t; }
    return out;
  };
  // Keep a draft in this browser, so closing the page doesn't lose the answers.
  form.addEventListener('input', () => { try { localStorage.setItem(DRAFT, JSON.stringify(read())); } catch (e) { /* private mode */ } });
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT) || '{}');
    [...form.elements].forEach((i) => { if (!i.name || d[i.name] == null) return; if (i.type === 'radio' || i.type === 'checkbox') i.checked = [].concat(d[i.name]).includes(i.value); else i.value = d[i.name]; });
  } catch (e) { /* no draft */ }
  const fail = (t) => { err.textContent = t; err.hidden = !t; };
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const answers = read(), btn = form.querySelector('[type=submit]');
    if (!Object.keys(answers).some((k) => k !== 'name')) { fail('Answer at least one question before sending.'); return; }
    fail(''); btn.disabled = true; btn.textContent = 'Sending…';
    try {
      await api('POST', '/api/feedback', {answers});
      localStorage.removeItem(DRAFT); form.reset(); form.hidden = true; done.hidden = false;
      done.scrollIntoView({block: 'center'});
      if (!list.hidden) load();
    } catch (e) { fail('Your answers weren\'t sent, but they are still here. Please try again in a minute.'); }
    btn.disabled = false; btn.textContent = 'Send feedback';
  });
  document.querySelector('#fb-again').addEventListener('click', () => { done.hidden = true; form.hidden = false; });

  /* ---------- Answers (edit password) ---------- */
  const list = document.querySelector('#fb-list'), open = document.querySelector('#fb-open'), msg = document.querySelector('#fb-read-err');
  const copy = (b, text) => async () => {
    const was = b.textContent;
    try { await navigator.clipboard.writeText(text); b.textContent = '✓ Copied'; } catch (e) { b.textContent = 'Copy didn\'t work'; }
    setTimeout(() => { b.textContent = was; }, 2500);
  };
  const button = (text, cls) => { const b = el('button', cls || 'ry-btn ghost sm', text); b.type = 'button'; return b; };
  const lines = (a) => PARTS.flatMap((p) => p.items.flatMap((it) => (it.type === 'rate'
    ? it.rows.filter(([id]) => a[id]).map(([id, l]) => ({q: l, v: a[id] === 'N/A' ? 'N/A' : a[id] + ' of 5', low: Number(a[id]) <= 3}))
    : a[it.id] ? [{q: it.q, v: [].concat(a[it.id]).join(', ') + (it.type === 'nps' ? ' of 10' : ''), quote: it.quote, long: it.type === 'long'}] : [])));
  const when = (r) => new Date(r.sent_at).toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'});
  function card(r) {
    const a = r.answers || {}, c = el('article', 'ry-panel fb-card'), h = el('div', 'ry-phead'), ls = lines(a);
    const named = /^Yes, with my/.test(a.share || ''), anon = /^Yes, without/.test(a.share || '');
    h.append(el('h3', '', a.name || 'No name'), el('span', 'ry-lab', when(r)), pill(named || anon ? 'ok' : 'neutral', a.share ? 'Testimonial: ' + a.share : 'Testimonial: not answered'));
    const all = button('Copy all answers'), rm = button('Delete');
    all.addEventListener('click', copy(all, [`Feedback from ${a.name || 'no name'}, ${when(r)}`, ...ls.map((x) => `${x.q}\n${x.v}`)].join('\n\n')));
    rm.addEventListener('click', async () => {
      if (rm.textContent === 'Delete') { rm.textContent = 'Click to confirm'; return; }
      try { await api('DELETE', '/api/feedback?id=' + encodeURIComponent(r.id)); await load(); } catch (e) { rm.textContent = 'Couldn\'t delete'; }
    });
    const acts = el('div', 'fb-acts'); acts.append(all, rm); h.append(acts); c.append(h);
    ls.forEach((x) => {
      const w = el('div', x.long ? 'fb-a long' : 'fb-a'); w.append(el('span', 'fb-aq', x.q), el('p', x.low ? 'low' : '', x.v));
      if (x.quote && (named || anon)) { const b = button('Copy as testimonial'); b.addEventListener('click', copy(b, `“${x.v}”` + (named ? '\n— ' + (a.credit || a.name || 'RYSN') : ''))); w.append(b); }
      c.append(w);
    });
    return c;
  }
  async function load() {
    msg.hidden = true;
    if (!localStorage.getItem('rysn_edit_key')) {
      const k = prompt('Edit password (to read the answers):'); if (!k) return;
      localStorage.setItem('rysn_edit_key', k);
    }
    try {
      const rows = (await api('GET', '/api/feedback')).rows.sort((a, b) => String(b.sent_at).localeCompare(String(a.sent_at)));
      list.replaceChildren(...(rows.length ? rows.map(card) : [el('p', 'ry-empty', 'No answers yet.')]));
      list.hidden = false; open.textContent = 'Hide answers';
    } catch (e) {
      if (e.status === 403) localStorage.removeItem('rysn_edit_key');
      msg.textContent = e.status === 403 ? 'That password doesn\'t open the answers.' : 'Couldn\'t load the answers. Try again in a minute.'; msg.hidden = false;
    }
  }
  open.addEventListener('click', () => { if (list.hidden) load(); else { list.hidden = true; list.replaceChildren(); open.textContent = 'See answers'; } });
})();
