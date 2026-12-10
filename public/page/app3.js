(function () {
  const {usd, int, pct, fmtDate, el, pill, emptyRow, statusText, state, hbars} = window.RYH;
  const useDb = () => claude.use('db');
  const FORMAT_COLORS = {Reel: '#2F4C81', Carousel: '#9C8FCC', Image: '#6B7488', Video: '#1C2536', Story: '#C9CEDB', Other: '#E4E7F0'};
  const fc = (t) => FORMAT_COLORS[t] || FORMAT_COLORS.Other;

  /* ---------- Reading the Business Suite CSV ---------- */
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
  function parseCsv(text) {
    text = text.replace(/^﻿/, '');
    const lines = text.split(/\r?\n/);
    if (/^sep=/i.test(lines[0])) lines.shift();
    const body = lines.join('\n');
    const first = body.split('\n')[0] || '';
    const delim = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : (first.includes('\t') ? '\t' : ',');
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < body.length; i++) {
      const c = body[i];
      if (q) { if (c === '"') { if (body[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true;
      else if (c === delim) { row.push(cell); cell = ''; }
      else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter((r) => r.some((c) => String(c).trim() !== ''));
  }
  const FIELDS = [
    ['link_clicks', ['link clicks', 'clics en el enlace', 'clics en enlaces']],
    ['post_id', ['post id', 'media id', 'identificador de la publicacion', 'id de la publicacion', 'identificador del contenido']],
    ['permalink', ['permalink', 'enlace permanente', 'enlace']],
    ['account', ['account username', 'nombre de usuario de la cuenta', 'account name', 'nombre de la cuenta', 'page name', 'nombre de la pagina']],
    ['date', ['publish time', 'hora de publicacion', 'fecha de publicacion', 'publish date', 'date', 'fecha']],
    ['type', ['post type', 'tipo de publicacion', 'tipo de contenido', 'content type', 'type', 'tipo']],
    ['caption', ['description', 'descripcion', 'message', 'mensaje', 'caption']],
    ['title', ['title', 'titulo']],
    ['reach', ['reach', 'alcance', 'viewers', 'espectadores']],
    ['views', ['views', 'visualizaciones', 'impressions', 'impresiones', 'reproducciones', 'plays']],
    ['likes', ['likes', 'me gusta', 'reactions', 'reacciones']],
    ['comments', ['comments', 'comentarios']],
    ['shares', ['shares', 'veces que se compartio', 'compartidos', 'compartido']],
    ['saves', ['saves', 'veces que se guardo', 'guardados', 'guardado']],
    ['follows', ['follows', 'seguimientos', 'nuevos seguidores', 'follows from post']],
  ];
  function mapHeader(header) {
    const h = header.map(norm), used = new Set(), map = {};
    FIELDS.forEach(([field, keys]) => {
      for (const k of keys) {
        let i = h.findIndex((x, j) => !used.has(j) && x === k);
        if (i < 0) i = h.findIndex((x, j) => !used.has(j) && x.includes(k));
        if (i >= 0) { map[field] = i; used.add(i); break; }
      }
    });
    return map;
  }
  const num = (v) => {
    let s = String(v == null ? '' : v).trim(); if (!s || s === '-') return 0;
    s = s.replace(/[^\d.,-]/g, '');
    if (s.includes(',') && s.includes('.')) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    else if (s.includes(',')) s = /,\d{3}$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    const n = Number(s); return isFinite(n) ? n : 0;
  };
  const fmtType = (t, permalink) => {
    const x = norm(t);
    if (/reel/.test(x) || /\/reel\//.test(permalink || '')) return 'Reel';
    if (/carous|carrusel|album|secuencia/.test(x)) return 'Carousel';
    if (/stor|histor/.test(x)) return 'Story';
    if (/video/.test(x)) return 'Video';
    if (/image|imagen|photo|foto|post|publicacion/.test(x)) return 'Image';
    return x ? t : 'Other';
  };
  function parseDates(raw) {
    let dmy = false;
    raw.forEach((s) => { const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/.exec(String(s).trim()); if (m && +m[1] > 12) dmy = true; });
    return raw.map((s) => {
      s = String(s || '').trim();
      let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); if (m) return `${m[1]}-${m[2]}-${m[3]}`;
      m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/.exec(s);
      if (m) { const [a, b] = dmy ? [m[2], m[1]] : [m[1], m[2]]; const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${String(a).padStart(2, '0')}-${String(b).padStart(2, '0')}`; }
      const d = new Date(s); return isNaN(d) ? null : d.toISOString().slice(0, 10);
    });
  }
  function readReport(text, platformChoice) {
    const rows = parseCsv(text);
    const hi = rows.findIndex((r) => { const m = mapHeader(r); return (m.reach != null || m.views != null || m.likes != null) && (m.date != null || m.post_id != null || m.permalink != null); });
    if (hi < 0) return {error: "This file doesn't look like a content export: no reach, views or likes columns were found. Export from Insights → Content in Business Suite."};
    const map = mapHeader(rows[hi]);
    const data = rows.slice(hi + 1).filter((r) => r.length >= 3);
    const dates = parseDates(data.map((r) => (map.date != null ? r[map.date] : '')));
    const posts = data.map((r, i) => {
      const g = (f) => (map[f] != null ? r[map[f]] : '');
      const permalink = String(g('permalink')).trim();
      const platform = platformChoice !== 'auto' ? platformChoice : /instagram\.com/.test(permalink) ? 'Instagram' : /facebook\.com|fb\.com/.test(permalink) ? 'Facebook' : 'Instagram';
      const p = {platform, post_id: String(g('post_id')).trim(), date: dates[i], type: fmtType(g('type'), permalink), caption: (String(g('caption')).trim() || String(g('title')).trim()).slice(0, 160), permalink: /^https?:\/\//.test(permalink) ? permalink : '',
        reach: num(g('reach')), views: num(g('views')), likes: num(g('likes')), comments: num(g('comments')), shares: num(g('shares')), saves: num(g('saves')), follows: num(g('follows')), link_clicks: num(g('link_clicks'))};
      p.interactions = p.likes + p.comments + p.shares + p.saves;
      if (!p.post_id) p.post_id = (p.date || 'nodate') + '-' + Math.abs([...p.caption].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7));
      return p;
    }).filter((p) => p.date);
    const missing = ['reach', 'views', 'likes', 'comments', 'shares', 'saves', 'follows'].filter((f) => map[f] == null);
    return {posts, missing, columns: Object.keys(map)};
  }

  const upload = {result: null, saving: false, saved: null, error: null};
  document.querySelectorAll('#org-read').forEach((b) => b.addEventListener('click', () => {
    const fileInput = document.querySelector('#org-file'), plat = document.querySelector('#org-platform');
    const f = fileInput && fileInput.files && fileInput.files[0];
    upload.saved = null; upload.error = null; upload.result = null;
    if (!f) { upload.error = 'Choose the CSV file first.'; dash.draw('org-preview'); return; }
    const r = new FileReader();
    r.onload = () => { const out = readReport(String(r.result), plat ? plat.value : 'auto'); if (out.error) upload.error = out.error; else upload.result = out; dash.draw('org-preview'); };
    r.onerror = () => { upload.error = "The file couldn't be read."; dash.draw('org-preview'); };
    r.readAsText(f);
  }));
  async function saveUpload() {
    if (!upload.result || upload.saving) return;
    upload.saving = true; dash.draw('org-preview');
    let ok = 0, failed = 0;
    try {
      const db = await useDb();
      const stamp = new Date().toISOString();
      for (const p of upload.result.posts) {
        const id = (p.platform + '-' + p.post_id).replace(/[^A-Za-z0-9_.~:@+-]/g, '').slice(0, 120);
        try { await db.doc('data/rysn/organic_posts/' + id).set(Object.assign({}, p, {source: 'upload', uploaded_at: stamp})); ok++; } catch (err) { failed++; }
      }
      const ds = upload.result.posts.map((p) => p.date).sort();
      try { await db.collection('data/rysn/organic_uploads').add({at: stamp, posts: ok, from: ds[0] || '', to: ds[ds.length - 1] || '', platforms: [...new Set(upload.result.posts.map((p) => p.platform))].join(', ')}); } catch (err) { /* log only */ }
    } catch (err) { failed = upload.result.posts.length; }
    upload.saving = false; upload.saved = {ok, failed}; if (!failed) upload.result = null;
    dash.draw('org-preview');
  }
  dash.draw('org-preview', (e) => {
    e.replaceChildren();
    if (upload.error) { e.append(el('p', 'ry-err', upload.error)); return; }
    if (upload.saved) {
      const p = el('p', upload.saved.failed ? 'ry-err' : 'ry-note');
      p.textContent = upload.saved.failed ? `${upload.saved.ok} posts saved, ${upload.saved.failed} not saved. Only editors of this page can save.` : `${upload.saved.ok} posts saved. The analysis below now includes them.`;
      e.append(p); return;
    }
    if (!upload.result) return;
    const {posts, missing} = upload.result;
    const ds = posts.map((p) => p.date).sort(), by = d3.rollups(posts, (v) => v.length, (p) => p.platform);
    const box = el('div', 'ry-cta');
    box.append(el('p', '', `Found ${posts.length} posts (${by.map(([k, v]) => `${v} ${k}`).join(', ')}) from ${ds.length ? fmtDate(ds[0]) : '—'} to ${ds.length ? fmtDate(ds[ds.length - 1]) : '—'}.${missing.length ? ' Not in this file: ' + missing.join(', ') + '.' : ''} Posts already loaded are updated, not duplicated.`));
    const b = el('button', 'ry-btn', upload.saving ? 'Saving…' : `Save ${posts.length} posts`); b.disabled = upload.saving; b.addEventListener('click', saveUpload); box.append(b);
    e.append(box);
  });

  /* ---------- Analysis ---------- */
  const view = () => { const d = dash.data('organic_view'); return {d, rows: d.status === 'ok' && d.data ? d.data : []}; };
  const plat = {v: 'all'};
  document.querySelectorAll('#org-plat-filter').forEach((s) => s.addEventListener('change', () => { plat.v = s.value; ['org-kpis', 'org-chart', 'org-chart-note', 'org-format', 'org-format-note', 'org-weekday', 'org-top', 'org-insights', 'org-split'].forEach((n) => dash.draw(n)); }));
  const filtered = () => { const {d, rows} = view(); return {d, rows: plat.v === 'all' ? rows : rows.filter((r) => r.platform === plat.v)}; };
  const er = (rows) => { const r = d3.sum(rows, (x) => x.reach); return r ? d3.sum(rows, (x) => x.interactions) / r : null; };

  dash.draw('org-kpis', (e) => {
    e.replaceChildren();
    const {d, rows} = filtered();
    if (d.status !== 'ok') { e.append(el('p', 'ry-empty', statusText(d))); return; }
    const withReach = rows.filter((r) => r.reach > 0);
    const items = [
      ['Posts', int(rows.length), `${int(rows.filter((r) => r.source === 'live').length)} from the live Instagram feed`],
      ['Reach', withReach.length ? int(d3.sum(withReach, (r) => r.reach)) : '—', withReach.length ? `${int(d3.mean(withReach, (r) => r.reach))} per post` : 'needs the report'],
      ['Interactions', int(d3.sum(rows, (r) => r.interactions)), 'likes, comments, shares, saves'],
      ['Engagement rate', withReach.length ? pct(er(withReach), 1) : '—', 'interactions ÷ reach'],
      ['Saves + shares', int(d3.sum(rows, (r) => r.saves + r.shares)), 'the strongest signal of value'],
      ['Follows from posts', int(d3.sum(rows, (r) => r.follows)), 'people who followed after a post'],
    ];
    items.forEach(([l, v, s], i) => { const k = el('div', 'ry-kpi' + (i === 1 ? ' is-hero' : '')); k.append(el('div', 'ry-lab', l), el('div', 'ry-num', v), el('div', 'ry-mline', s)); e.append(k); });
  });
  dash.draw('org-split', (tb) => {
    tb.replaceChildren();
    const {d, rows} = view();
    if (d.status !== 'ok') { emptyRow(tb, 6, statusText(d)); return; }
    const groups = d3.rollups(rows, (v) => v, (r) => r.platform);
    if (!groups.length) { emptyRow(tb, 6, 'No posts in this period yet.'); return; }
    groups.forEach(([p, v]) => { const wr = v.filter((r) => r.reach > 0); const tr = el('tr'); tr.dataset.key = p; tr.append(el('td', 'strong', p), el('td', 'n', int(v.length)), el('td', 'n', wr.length ? int(d3.sum(wr, (r) => r.reach)) : '—'), el('td', 'n', int(d3.sum(v, (r) => r.interactions))), el('td', 'n', wr.length ? pct(er(wr), 1) : '—'), el('td', 'n', int(d3.sum(v, (r) => r.follows)))); tb.append(tr); });
  });
  dash.draw('org-chart', {
    mount: (e) => { e.replaceChildren(); return {svg: d3.select(e).append('svg').attr('role', 'img'), tip: d3.select(e).append('div').attr('class', 'ry-ttip').style('display', 'none')}; },
    update: (e, {svg, tip}) => {
      const {d, rows} = filtered(); svg.selectAll('*').remove();
      const data = [...rows].sort((a, b) => a.date.localeCompare(b.date));
      if (d.status !== 'ok' || !data.length) { svg.attr('height', 40).append('text').attr('y', 24).attr('fill', '#6B7488').text(d.status === 'error' ? "Couldn't load." : 'No posts in this period.'); return; }
      const hasReach = data.some((r) => r.reach > 0), metric = hasReach ? 'reach' : 'interactions';
      const W = e.clientWidth || 600, H = 240, m = {t: 16, r: 8, b: 28, l: 44};
      svg.attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('aria-label', `${hasReach ? 'Reach' : 'Interactions'} of each post in date order, colored by format`);
      const x = d3.scaleBand().domain(data.map((r, i) => i)).range([m.l, W - m.r]).padding(0.2);
      const y = d3.scaleLinear().domain([0, d3.max(data, (r) => r[metric]) || 1]).nice().range([H - m.b, m.t]);
      svg.append('g').attr('class', 'grid').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-(W - m.l - m.r)).tickFormat('')).call((g) => g.select('.domain').remove());
      svg.append('g').attr('class', 'axis').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat(d3.format('~s'))).call((g) => g.select('.domain').remove());
      const step = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor((W - m.l) / 60))));
      svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(data.map((r, i) => i).filter((i) => i % step === 0)).tickFormat((i) => fmtDate(data[i].date)).tickSize(0)).call((g) => g.select('.domain').attr('stroke', '#E4E7F0'));
      svg.append('g').selectAll('rect').data(data).join('rect').attr('x', (r, i) => x(i)).attr('width', x.bandwidth()).attr('y', (r) => y(r[metric])).attr('height', (r) => Math.max(0, y(0) - y(r[metric]))).attr('rx', 3).attr('fill', (r) => fc(r.type))
        .on('pointermove', (ev, r) => { const i = data.indexOf(r); tip.style('display', null).selectAll('*').remove(); tip.append('div').append('b').text(`${fmtDate(r.date)}, ${r.platform} ${r.type}`); tip.append('div').text(`${r.reach ? int(r.reach) + ' reach, ' : ''}${int(r.interactions)} interactions${r.saves ? ', ' + int(r.saves) + ' saves' : ''}`); tip.append('div').text((r.caption || '').slice(0, 60)); const tw = tip.node().offsetWidth; tip.style('left', Math.max(0, Math.min(W - tw, x(i) + x.bandwidth() / 2 - tw / 2)) + 'px').style('top', '0px'); })
        .on('pointerleave', () => tip.style('display', 'none'));
    },
  });
  dash.draw('org-chart-note', (e) => { const {rows} = filtered(); e.textContent = rows.some((r) => r.reach > 0) ? 'Bar height: reach of each post.' : 'Bar height: interactions (load the report to see reach).'; });
  dash.draw('org-format', (e) => {
    const {d, rows} = filtered();
    if (d.status !== 'ok') { e.textContent = statusText(d); return; }
    if (!rows.length) { e.replaceChildren(el('p', 'ry-empty', 'No posts in this period.')); return; }
    const hasReach = rows.some((r) => r.reach > 0);
    const g = d3.rollups(rows, (v) => ({n: v.length, avg: d3.mean(v, (r) => (hasReach ? r.reach : r.interactions)), er: er(v.filter((r) => r.reach > 0))}), (r) => r.type).sort((a, b) => b[1].avg - a[1].avg);
    hbars(e, g.map(([t, s]) => ({label: t, value: s.avg || 0, color: fc(t), note: `${s.n} post${s.n > 1 ? 's' : ''}${s.er != null ? ', ' + pct(s.er, 1) + ' eng.' : ''}`})), int);
  });
  dash.draw('org-format-note', (e) => { const {rows} = filtered(); e.textContent = rows.some((r) => r.reach > 0) ? 'Average reach per post' : 'Average interactions per post'; });
  dash.draw('org-weekday', (e) => {
    const {d, rows} = filtered();
    if (d.status !== 'ok') { e.textContent = statusText(d); return; }
    if (!rows.length) { e.replaceChildren(el('p', 'ry-empty', 'No posts in this period.')); return; }
    const hasReach = rows.some((r) => r.reach > 0);
    const names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const g = d3.rollups(rows, (v) => ({n: v.length, avg: d3.mean(v, (r) => (hasReach ? r.reach : r.interactions))}), (r) => (new Date(r.date + 'T12:00:00Z').getUTCDay() + 6) % 7).sort((a, b) => a[0] - b[0]);
    const best = d3.max(g, (x) => x[1].avg);
    hbars(e, g.map(([w, s]) => ({label: names[w], value: s.avg || 0, color: s.avg === best ? '#2F4C81' : '#C9CEDB', note: `${s.n} post${s.n > 1 ? 's' : ''}`})), int);
  });
  dash.draw('org-top', (tb) => {
    tb.replaceChildren();
    const {d, rows} = filtered();
    if (d.status !== 'ok') { emptyRow(tb, 7, statusText(d)); return; }
    if (!rows.length) { emptyRow(tb, 7, 'No posts in this period.'); return; }
    const hasReach = rows.some((r) => r.reach > 0);
    const score = (r) => (hasReach ? (r.reach > 0 ? r.interactions / r.reach : -1) : r.interactions);
    [...rows].sort((a, b) => score(b) - score(a) || b.interactions - a.interactions).slice(0, 8).forEach((r, i) => {
      const tr = el('tr'); tr.dataset.key = r.key;
      const cap = el('td'); const strong = el('div', 'strong', `${r.platform} ${r.type} `); if (i === 0) strong.append(pill('ok', 'Best')); cap.append(strong, el('div', 'ry-lab', (r.caption || '').slice(0, 90)));
      const link = el('td', 'n'); if (r.permalink && /^https:\/\//.test(r.permalink)) { const a = el('a', '', 'Open'); a.href = r.permalink; a.target = '_blank'; a.rel = 'noopener'; link.append(a); }
      tr.append(el('td', '', fmtDate(r.date)), cap, el('td', 'n', r.reach ? int(r.reach) : '—'), el('td', 'n', int(r.interactions)), el('td', 'n', r.reach ? pct(r.interactions / r.reach, 1) : '—'), el('td', 'n', int(r.saves + r.shares)), link);
      tb.append(tr);
    });
  });
  dash.draw('org-insights', (e) => {
    e.replaceChildren();
    const {d, rows} = filtered();
    if (d.status !== 'ok' || !rows.length) { e.append(el('p', 'ry-empty', d.status === 'ok' ? 'Load a report to see what the numbers say.' : statusText(d))); return; }
    const out = [];
    const reachRows = rows.filter((r) => r.reach > 0);
    const base = reachRows.length >= 3 ? reachRows : rows, key = reachRows.length >= 3 ? 'reach' : 'interactions', label = key === 'reach' ? 'reach' : 'interactions';
    const fm = d3.rollups(base, (v) => ({n: v.length, avg: d3.mean(v, (r) => r[key])}), (r) => r.type).filter(([, s]) => s.n >= 2).sort((a, b) => b[1].avg - a[1].avg);
    if (fm.length >= 2 && fm[fm.length - 1][1].avg > 0) out.push(['Format', `${fm[0][0]}s get ${(fm[0][1].avg / fm[fm.length - 1][1].avg).toFixed(1)}x the ${label} of ${fm[fm.length - 1][0].toLowerCase()}s (${int(fm[0][1].avg)} vs ${int(fm[fm.length - 1][1].avg)} per post).`, (fm[0][1].avg / fm[fm.length - 1][1].avg).toFixed(1) + 'x']);
    if (reachRows.length) {
      const t = [...reachRows].sort((a, b) => b.interactions / b.reach - a.interactions / a.reach)[0];
      out.push(['Best post', `${fmtDate(t.date)} ${t.type.toLowerCase()} on ${t.platform}: ${pct(t.interactions / t.reach, 1)} engagement on ${int(t.reach)} reach. "${(t.caption || '').slice(0, 70)}${(t.caption || '').length > 70 ? '…' : ''}"`, pct(t.interactions / t.reach, 1)]);
    }
    const sv = d3.sum(rows, (r) => r.saves + r.shares), lk = d3.sum(rows, (r) => r.likes);
    if (lk) out.push(['Depth', sv ? `${int(sv)} saves and shares against ${int(lk)} likes: ${pct(sv / lk, 0)} of likers went further. Saves are the signal that the education lands.` : `${int(lk)} likes so far. Saves and shares usually come once the audience grows; teaching posts (routine, "which goes first?") are the ones people save.`, int(sv)]);
    const weeks = Math.max(1, (Date.parse(state.until) - Date.parse(state.since)) / 864e5 / 7);
    out.push(['Rhythm', `${(rows.length / weeks).toFixed(1)} posts a week in this period.`, (rows.length / weeks).toFixed(1)]);
    const fol = d3.sum(rows, (r) => r.follows); if (fol) out.push(['Growth', `${int(fol)} follows came from posts.`, int(fol)]);
    if (!reachRows.length) out.push(['Missing', 'Reach, views, saves and shares need the monthly report: the live feed only carries likes and comments.', '', '']);
    const grid = el('div', 'ins-grid');
    out.forEach(([k, t, big, cls]) => { const c = el('div', 'ins-card' + (cls ? ' ' + cls : '')); c.append(el('span', 'ins-k', k)); if (big) c.append(el('div', 'ins-big', big)); c.append(el('p', '', t)); grid.append(c); });
    e.append(grid);
  });
  dash.draw('org-analysis', (e) => {
    e.replaceChildren();
    const d = dash.data('organic_analysis');
    let row = d.status === 'ok' && d.data && d.data[0];
    if (!row) { e.append(el('p', 'ry-empty', d.status === 'ok' ? 'After each monthly report, Claude writes the read here.' : statusText(d))); return; }
    if (row.headline) {
      const arr = (v) => { if (Array.isArray(v)) return v; if (typeof v === 'string') { try { const p = JSON.parse(v); return Array.isArray(p) ? p : p && typeof p === 'object' ? Object.values(p) : [v]; } catch (err) { return v ? [v] : []; } } return v && typeof v === 'object' ? Object.values(v) : []; };
      row = Object.assign({}, row, {stats: arr(row.stats).map((s) => { if (typeof s === 'string') { try { return JSON.parse(s); } catch (err) { return {value: s, label: ''}; } } return s || {}; }), worked: arr(row.worked), didnt: arr(row.didnt), next: arr(row.next)});
      e.append(el('span', 'or-month', row.month || 'Latest read'), el('div', 'or-head', row.headline));
      const st = el('div', 'or-stats');
      (row.stats || []).forEach((s) => { const c = el('div', 'or-stat'); c.append(el('b', '', s.value), el('span', '', s.label)); if (s.note) c.append(el('i', '', s.note)); st.append(c); });
      e.append(st);
      const cols = el('div', 'or-cols');
      if (row.expected) row.expected = arr(row.expected);
      [['worked', 'Worked', 'ok'], row.expected ? ['expected', 'Normal at this stage', 'stage'] : ['didnt', "Didn't", 'warn'], ['next', 'Next month', 'next']].forEach(([k, t, cls]) => {
        const c = el('div', 'or-col ' + cls); c.append(el('div', 'or-col-h', t));
        const ul = el('ul'); (row[k] || []).forEach((x) => ul.append(el('li', '', x))); c.append(ul); cols.append(c);
      });
      e.append(cols);
      if (row.note) e.append(el('p', 'or-note', row.note));
      return;
    }
    e.append(el('p', 'ry-lab', row.month ? `Read for ${row.month}` : 'Latest read'));
    String(row.text || '').split(/\n+/).forEach((para) => {
      const p = el('p'); p.style.margin = '0 0 10px';
      para.split(/(\*\*[^*]+\*\*)/).forEach((part) => { if (/^\*\*[^*]+\*\*$/.test(part)) p.append(el('mark', 'ry-hl', part.slice(2, -2))); else if (part) p.append(document.createTextNode(part)); });
      e.append(p);
    });
  });
  dash.draw('org-uploads', (tb) => {
    tb.replaceChildren();
    const d = dash.data('organic_uploads');
    if (d.status !== 'ok') { emptyRow(tb, 4, statusText(d)); return; }
    if (!d.data.length) { emptyRow(tb, 4, 'No reports uploaded yet.'); return; }
    [...d.data].sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 12).forEach((u) => { const tr = el('tr'); tr.dataset.key = u.id; tr.append(el('td', '', fmtDate(String(u.at).slice(0, 10))), el('td', '', u.platforms || ''), el('td', '', u.from ? `${fmtDate(u.from)} – ${fmtDate(u.to)}` : '—'), el('td', 'n', int(u.posts))); tb.append(tr); });
  });
})();
