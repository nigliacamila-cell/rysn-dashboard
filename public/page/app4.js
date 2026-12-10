(function () {
  const {int, fmtDate, el, statusText} = window.RYH;
  const W = {pick: null};
  const arr = (v) => { if (Array.isArray(v)) return v; if (typeof v === 'string') { try { const p = JSON.parse(v); return Array.isArray(p) ? p : p && typeof p === 'object' ? Object.values(p) : [v]; } catch (err) { return v ? [v] : []; } } return v && typeof v === 'object' ? Object.values(v) : []; };
  const fix = (w) => Object.assign({}, w, {kpis: arr(w.kpis).map((k) => { if (typeof k === 'string') { try { return JSON.parse(k); } catch (err) { return {label: k, value: ''}; } } return k || {}; }), wins: arr(w.wins), watch: arr(w.watch), next: arr(w.next), tested: arr(w.tested), learned: arr(w.learned)});
  const rows = () => { const d = dash.data('weekly'); const r = d.status === 'ok' && d.data ? [...d.data].map(fix).sort((a, b) => String(b.week_start).localeCompare(String(a.week_start))) : []; return {d, r}; };
  const current = () => { const {d, r} = rows(); return {d, r, w: r.find((x) => x.week_start === W.pick) || r[0]}; };
  const range = (w) => `${fmtDate(w.week_start)} to ${fmtDate(w.week_end)}`;
  const redraw = () => ['wk-hero', 'wk-learn', 'wk-kpis', 'wk-cols', 'wk-copy'].forEach((n) => dash.draw(n));

  dash.draw('wk-learn', (e) => {
    e.replaceChildren();
    const {w} = current();
    if (!w) return;
    if (!(w.tested || []).length && !(w.learned || []).length) { e.append(el('p', 'ry-empty', 'This week was written before the learning log, so it has no tested and learned list.')); return; }
    [['tested', 'What we tested', 'stage'], ['learned', 'What we learned', 'ok']].forEach(([k, t, cls]) => {
      const c = el('div', 'or-col ' + cls); c.append(el('div', 'or-col-h', t));
      const ul = el('ul'); (w[k] || []).forEach((x) => ul.append(el('li', '', x))); if (!(w[k] || []).length) ul.append(el('li', 'wk-none', 'Nothing this week'));
      c.append(ul); e.append(c);
    });
  });

  dash.draw('wk-pick', (s) => {
    const {r} = rows(); s.replaceChildren();
    if (!r.length) { s.append(new Option('No weeks yet', '')); s.disabled = true; return; }
    s.disabled = false;
    r.forEach((w, i) => s.append(new Option((i === 0 ? 'Latest: ' : '') + range(w), w.week_start)));
    s.value = W.pick && r.some((w) => w.week_start === W.pick) ? W.pick : r[0].week_start;
    s.onchange = () => { W.pick = s.value; redraw(); dash.draw('wk-trend'); };
  });

  dash.draw('wk-hero', (e) => {
    e.replaceChildren();
    const {d, w} = current();
    if (d.status !== 'ok') { e.append(el('p', '', statusText(d))); return; }
    if (!w) {
      e.append(el('span', 'or-month', 'First summary'), el('div', 'or-head', 'Monday, 9:00 Pacific time'));
      e.append(el('p', 'wk-sub', 'Every Monday Claude reads last week (Monday to Sunday) from Shopify, Meta, ChatGPT Ads and Klaviyo and writes it here, ready to send to Rosalyn.'));
      return;
    }
    e.append(el('span', 'or-month', 'Week of ' + range(w)), el('div', 'or-head', w.headline || ''));
    const { stageNow } = window.RYH;
    e.append(el('p', 'wk-stage', `${w.stage || (stageNow ? stageNow().name + ' · week ' + stageNow().wk : 'Launch')}: a new brand building its own baseline. Every number here is read against our own previous weeks, not against established brands.`));
    if (w.written_at) e.append(el('p', 'wk-sub', 'Written ' + fmtDate(String(w.written_at).slice(0, 10))));
  });

  dash.draw('wk-kpis', (e) => {
    e.replaceChildren();
    const {w} = current();
    if (!w || !(w.kpis || []).length) return;
    (w.kpis || []).forEach((k) => {
      const c = el('div', 'wk-kpi');
      c.append(el('span', 'wk-lab', k.label), el('b', 'wk-val', k.value));
      if (k.delta) {
        const dir = /^[-−]/.test(k.delta) ? 'down' : /^\+/.test(k.delta) ? 'up' : 'flat';
        const tone = k.good === true ? 'ok' : k.good === false ? 'bad' : 'neutral';
        c.append(el('span', 'wk-delta ' + tone, (dir === 'up' ? '▲ ' : dir === 'down' ? '▼ ' : '') + k.delta + ' vs prior week'));
      }
      if (k.target) {
        const t = el('div', 'wk-target'); const bar = el('div', 'wk-bar'); const fill = el('i');
        fill.style.width = Math.max(0, Math.min(1, Number(k.progress) || 0)) * 100 + '%'; if ((Number(k.progress) || 0) >= 1) fill.className = 'full';
        bar.append(fill); t.append(bar, el('span', '', 'Plan: ' + k.target)); c.append(t);
      }
      e.append(c);
    });
  });

  dash.draw('wk-cols', (e) => {
    e.replaceChildren();
    const {w} = current();
    if (!w) return;
    [['wins', 'What worked', 'ok'], ['watch', 'To watch', 'warn'], ['next', 'Next this week', 'next']].forEach(([k, t, cls]) => {
      const c = el('div', 'or-col ' + cls); c.append(el('div', 'or-col-h', t));
      const ul = el('ul'); (w[k] || []).forEach((x) => ul.append(el('li', '', x))); if (!(w[k] || []).length) ul.append(el('li', 'wk-none', 'Nothing this week'));
      c.append(ul); e.append(c);
    });
    if (w.tracking) e.append(el('p', 'or-note wk-track', w.tracking));
  });

  dash.draw('wk-copy', (e) => {
    e.replaceChildren();
    const {w} = current();
    if (!w || !w.email_text) { e.append(el('p', 'ry-empty', 'The text for Rosalyn appears here on Monday.')); return; }
    const pre = el('div', 'wk-text', w.email_text);
    const b = el('button', 'ry-btn', 'Copy text');
    b.type = 'button';
    b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(w.email_text); b.textContent = 'Copied'; } catch (err) { b.textContent = 'Select the text to copy'; } setTimeout(() => { b.textContent = 'Copy text'; }, 2000); });
    const bar = el('div', 'wk-copybar'); bar.append(el('span', 'ry-lab', 'In English, in your voice. Nothing is sent on its own.'), b);
    e.append(bar, pre);
  });

  dash.draw('wk-trend', (e) => {
    e.replaceChildren();
    const {d, r} = rows();
    if (d.status !== 'ok') { e.append(el('p', 'ry-empty', statusText(d))); return; }
    const data = [...r].reverse().slice(-12);
    if (!data.length) { e.append(el('p', 'ry-empty', 'Weeks build up here, one column per Monday.')); return; }
    const mx = Math.max(1, ...data.map((w) => Number(w.revenue) || 0));
    const sel = (current().w || {}).week_start;
    const wrap = el('div', 'wk-cols-chart');
    data.forEach((w) => {
      const col = el('button', 'wk-colbar' + (w.week_start === sel ? ' on' : '')); col.type = 'button';
      const bar = el('i'); bar.style.height = Math.max(2, (Number(w.revenue) || 0) / mx * 110) + 'px';
      col.append(el('span', 'wk-colv', '$' + int(Number(w.revenue) || 0)), bar, el('span', 'wk-coln', int(Number(w.orders) || 0) + ' orders'), el('span', 'wk-cold', fmtDate(w.week_start)));
      col.addEventListener('click', () => { W.pick = w.week_start; dash.draw('wk-pick'); redraw(); dash.draw('wk-trend'); });
      wrap.append(col);
    });
    e.append(wrap);
  });
})();
