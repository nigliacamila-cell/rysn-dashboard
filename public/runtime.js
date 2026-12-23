/* A small stand-in for the Claude artifact's dashboard runtime: dash.data / calc / loader /
   draw / params, and claude.use('db'). The page files in /page are the artifact's own,
   unchanged; only where the data comes from is different (our /api instead of connectors). */
(function () {
  const PAGE = '/page/';
  const FILES_CSS = ['app.css', 'pm.css', 'feedback.css', 'where.css'];
  const keys = {
    get view() { return localStorage.getItem('rysn_view_key') || ''; },
    get edit() { return localStorage.getItem('rysn_edit_key') || ''; },
  };
  const authHeaders = () => { const h = {}; if (keys.view) h['x-view-key'] = keys.view; if (keys.edit) h['x-edit-key'] = keys.edit; return h; };

  let DEFS = {};
  const entries = {};        // dataset id -> {status, data, message, refreshing, truncated, key, columns, at}
  const calcs = {};          // id -> {inputs, fn}
  const loaders = {};        // id -> {fn}
  const draws = {};          // name -> fn | {mount, update}
  const onDataFns = [];
  let params = {};
  let version = 0;
  const calcMemo = {};

  /* ---------- redraw scheduling ---------- */
  let ready = false, queued = false;
  function bump() { version++; if (!ready || queued) return; queued = true; requestAnimationFrame(() => { queued = false; redrawAll(); }); }
  function runDraw(name) {
    const d = draws[name]; if (!d) return;
    document.querySelectorAll(`[data-draw="${CSS.escape(name)}"]`).forEach((el) => {
      try {
        if (typeof d === 'function') d(el);
        else { if (!el.__dashMount) el.__dashMount = d.mount ? d.mount(el) || {} : {}; if (d.update) d.update(el, el.__dashMount); }
      } catch (err) { console.error('draw ' + name, err); }
    });
  }
  function redrawAll() {
    onDataFns.forEach((fn) => { try { fn(); } catch (err) { console.error(err); } });
    Object.keys(draws).forEach(runDraw);
    updateFresh();
  }

  /* ---------- data ---------- */
  const keyFor = (def) => JSON.stringify((def.vars || []).map((v) => params[v]));
  const asRows = (out) => {
    if (Array.isArray(out)) return {rows: out, truncated: false};
    if (out && typeof out === 'object') {
      const r = out.rows || out.data || out.results;
      if (Array.isArray(r)) return {rows: r, truncated: !!out.truncated};
    }
    return {rows: out, truncated: false};
  };
  async function api(url, init) {
    const r = await fetch(url, Object.assign({}, init, {headers: Object.assign({'Content-Type': 'application/json'}, authHeaders(), (init || {}).headers)}));
    const body = await r.json().catch(() => ({}));
    if (r.status === 401) { showLock(); throw new Error('locked'); }
    if (!r.ok) throw new Error(body.error || ('HTTP ' + r.status));
    return body;
  }
  async function load(id, force) {
    const def = DEFS[id]; if (!def) return;
    const key = keyFor(def);
    const e = entries[id] || (entries[id] = {status: 'loading', data: [], columns: []});
    if (!force && e.key === key && (e.status === 'ok' || e.pending === key)) return;
    if (e.pending === key && !force) return;
    e.pending = key;
    if (e.status === 'ok' && e.key === key) e.refreshing = true;
    else if (e.key !== key && e.status === 'ok') { e.refreshing = true; }
    else e.status = 'loading';
    try {
      let rows, truncated = false, at = null;
      if (def.kind === 'store') {
        rows = (await api('/api/store?path=' + encodeURIComponent(def.path))).rows;
      } else {
        const q = new URLSearchParams({id, p: JSON.stringify(params)}); if (force) q.set('fresh', '1');
        const body = await api('/api/ds?' + q.toString());
        at = body.at;
        const call = async (tool, extra) => (await api('/api/ds?' + new URLSearchParams({id, p: JSON.stringify(params)}).toString())).answer;
        const L = loaders[id];
        const out = L ? await L.fn({answer: body.answer, items: [], args: body.args, call}) : body.answer;
        ({rows, truncated} = asRows(out));
      }
      if (e.pending !== key) return;
      Object.assign(e, {status: 'ok', data: rows, message: '', refreshing: false, truncated, key, at, pending: null,
        columns: Array.isArray(rows) && rows[0] && typeof rows[0] === 'object' ? Object.keys(rows[0]) : []});
    } catch (err) {
      if (e.pending !== key) return;
      console.error('dataset ' + id, err);
      Object.assign(e, {status: 'error', data: [], message: String(err.message || err), refreshing: false, key, pending: null});
    }
    bump();
  }
  function data(id) {
    if (calcs[id]) return calcData(id);
    const def = DEFS[id];
    if (!def) return {status: 'missing', data: [], message: '', refreshing: false, truncated: false, meta: null, columns: []};
    const e = entries[id];
    if (!e || e.key !== keyFor(def)) load(id);
    const cur = entries[id];
    return {status: cur.status, data: cur.data, message: cur.message || '', refreshing: !!cur.refreshing, truncated: !!cur.truncated, meta: null, columns: cur.columns || []};
  }
  function calcData(id) {
    const m = calcMemo[id];
    if (m && m.v === version) return m.res;
    const c = calcs[id];
    const ins = c.inputs.map((i) => data(i));
    let res;
    const bad = ins.find((d) => d.status === 'error');
    const wait = ins.find((d) => d.status !== 'ok' && d.status !== 'error');
    if (bad) res = {status: 'error', data: null, message: bad.message};
    else if (wait) res = {status: wait.status === 'missing' ? 'missing' : 'loading', data: null, message: ''};
    else {
      try {
        const out = c.fn(...ins.map((d) => (Array.isArray(d.data) || (d.data && typeof d.data === 'object') ? d.data : [])));
        res = {status: 'ok', data: out, message: '', columns: Array.isArray(out) && out[0] ? Object.keys(out[0]) : []};
      } catch (err) { console.error('calc ' + id, err); res = {status: 'error', data: null, message: String(err.message || err)}; }
    }
    res.refreshing = ins.some((d) => d.refreshing); res.truncated = ins.some((d) => d.truncated); res.meta = null; res.columns = res.columns || [];
    calcMemo[id] = {v: version, res};
    return res;
  }

  const dash = window.dash = {
    data,
    onData(fn) { onDataFns.push(fn); if (ready) try { fn(); } catch (err) { console.error(err); } },
    calc(id, spec) { calcs[id] = spec; },
    loader(id, spec) { loaders[id] = spec; },
    draw(name, spec) { if (spec) draws[name] = spec; if (ready) runDraw(name); },
    colors: ['#2F4C81', '#9C8FCC', '#1C2536', '#6B7488', '#C9CEDB', '#2E7D5B'],
    refresh(id) { if (DEFS[id]) load(id, true); },
    params() { return Object.assign({}, params); },
    setParams(p) { params = Object.assign({}, params, p); bump(); },
    resetParams() { params = {}; bump(); },
    setLink(name) { try { history.replaceState(null, '', '#' + name); } catch (e) { /* ignore */ } },
  };

  /* ---------- saved rows (claude.use('db')) ---------- */
  async function write(op, path, d) {
    if (!keys.edit) {
      const k = prompt('Edit password (only the team saves changes):');
      if (!k) throw new Error('No edit password');
      localStorage.setItem('rysn_edit_key', k);
    }
    try { return await api('/api/store', {method: 'POST', body: JSON.stringify({op, path, data: d})}); }
    catch (err) { if (/editors/.test(err.message)) localStorage.removeItem('rysn_edit_key'); throw err; }
    finally {
      const coll = path.split('/').slice(0, 3).join('/');
      Object.entries(DEFS).forEach(([id, def]) => { if (def.kind === 'store' && def.path === coll) load(id, true); });
    }
  }
  const db = {
    doc: (path) => ({set: (d) => write('set', path, d), update: (d) => write('update', path, d), delete: () => write('delete', path)}),
    collection: (path) => ({add: (d) => write('add', path, d)}),
  };
  window.claude = {use: async (name) => { if (name === 'db') return db; throw new Error(name + ' is not available here'); }};

  /* ---------- freshness badge ---------- */
  let freshEl = null, snapshot = null;
  function updateFresh() {
    if (!freshEl) {
      freshEl = document.createElement('div'); freshEl.className = 'dash-fresh';
      document.body.append(freshEl);
    }
    const times = Object.values(entries).map((e) => e.at).filter(Boolean).sort();
    const busy = Object.values(entries).some((e) => e.status === 'loading' || e.refreshing);
    if (snapshot) {
      const day = snapshot.asOf ? new Date(snapshot.asOf + 'T12:00:00Z').toLocaleDateString('en-US', {month: 'short', day: 'numeric', timeZone: 'UTC'}) : null;
      freshEl.replaceChildren(document.createTextNode(busy ? 'Loading…' : day ? 'Data through ' + day + ' (updates daily)' : 'Waiting for the first daily update'));
      return;
    }
    freshEl.replaceChildren(document.createTextNode(busy ? 'Updating…' : times.length ? 'Data from ' + new Date(times[0]).toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'}) : ''));
    if (!busy) { const b = document.createElement('button'); b.textContent = 'Refresh'; b.onclick = () => Object.keys(entries).forEach((id) => load(id, true)); freshEl.append(b); }
  }

  /* ---------- password screen ---------- */
  function showLock() {
    const root = document.getElementById('dash-root');
    if (root.querySelector('.dash-lock')) return;
    root.innerHTML = '<form class="dash-lock"><b>RYSN dashboard</b><input type="password" placeholder="Password" autofocus><button>Open</button></form>';
    root.querySelector('form').onsubmit = (ev) => { ev.preventDefault(); localStorage.setItem('rysn_view_key', root.querySelector('input').value); location.reload(); };
  }

  /* ---------- boot: mount the artifact's page exactly as it is ---------- */
  const fix = (t) => t.replace(/"RManrope"/g, '"Manrope"').replace(/"RInter"/g, '"Inter"').replace(/\/_blob\/([0-9a-f]+)/g, '/assets/$1');
  async function boot() {
    try { DEFS = await api('/api/ds'); if (DEFS.__snapshot) { snapshot = DEFS.__snapshot; delete DEFS.__snapshot; if (snapshot.asOf) window.RYSN_ASOF = snapshot.asOf; } } catch (err) { if (err.message !== 'locked') document.getElementById('dash-boot').textContent = "Couldn't start: " + err.message; return; }
    const [html, ...css] = await Promise.all(['index.html', ...FILES_CSS].map((f) => fetch(PAGE + f).then((r) => r.text())));
    const style = document.createElement('style'); style.textContent = css.map(fix).join('\n'); document.head.append(style);
    const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
    const body = fix(html).replace(/<script[\s\S]*?<\/script>/g, '').replace(/<link[^>]*>/g, '').replace(/<meta[^>]*>/g, '');
    document.getElementById('dash-root').innerHTML = body;
    for (const src of scripts) {
      await new Promise((resolve) => { const s = document.createElement('script'); s.src = PAGE + src; s.onload = resolve; s.onerror = resolve; document.body.append(s); });
    }
    ready = true;
    redrawAll();
    let w = window.innerWidth;
    window.addEventListener('resize', () => { if (Math.abs(window.innerWidth - w) > 20) { w = window.innerWidth; bump(); } });
  }
  boot();
})();
