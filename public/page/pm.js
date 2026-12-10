/* Paid media: channel tabs, Meta audience & placement, ChatGPT breakdowns */

dash.loader('meta_age_gender', pmMetaLoader());
dash.loader('meta_region', pmMetaLoader());
dash.loader('meta_country', pmMetaLoader());
dash.loader('meta_placement', pmMetaLoader());
function pmMetaLoader() {
  return {
    description: 'Reads one row per Meta ad and audience segment, following every page of the answer; amounts become numbers, empty counts become 0.',
    fn: async ({answer, items, call, args}) => {
      const parse = (it) => { let p = it; if (typeof p === 'string') { try { p = JSON.parse(p); } catch (e) { return null; } } return p; };
      const grab = (list) => { for (const it of list) { const p = parse(it); if (p && p.error_message) throw new Error(p.error_message); if (p && p.ad_entities !== undefined) return p; } return null; };
      const num = (v) => (v == null ? 0 : typeof v === 'object' ? Number(v.value) : Number(v));
      let page = grab([answer, ...(items || [])]);
      if (!page) throw new Error('Meta did not return ad data.');
      const rows = []; let pages = 0, truncated = false;
      while (page) {
        const list = typeof page.ad_entities === 'string' ? JSON.parse(page.ad_entities) : page.ad_entities;
        for (const r of list || []) rows.push({
          ad: r.name, ad_id: r.id, age: r.age || null, gender: r.gender || null, region: r.region || null, country: r.country || null,
          publisher_platform: r.publisher_platform || null, platform_position: r.platform_position || null, device_platform: r.device_platform || null,
          spend: num(r.amount_spent), impressions: num(r.impressions), link_clicks: num(r.link_click), engagement: num(r.post_engagement), purchases: num(r.omni_purchase),
        });
        const next = page.pagination && page.pagination.next_cursor;
        if (!next) break;
        if (++pages >= 10) { truncated = true; break; }
        page = grab([await call('ads_get_ad_entities', Object.assign({}, args, {cursor: next}))]);
      }
      return {data: rows, truncated};
    },
  };
}

dash.loader('gpt_struct', pmWindsorLoader());
dash.loader('gpt_by_country', pmWindsorLoader());
dash.loader('gpt_by_device', pmWindsorLoader());
dash.loader('gpt_by_platform', pmWindsorLoader());
function pmWindsorLoader() {
  return {
    description: 'Waits for Windsor to finish the report, then returns its rows with amounts as numbers.',
    fn: async ({answer, call, args}) => {
      let a = typeof answer === 'string' ? JSON.parse(answer) : answer;
      for (let i = 0; i < 4 && a && a.status && a.status !== 'done'; i++) {
        a = await call('get_data', args, {poll: true});
        if (typeof a === 'string') a = JSON.parse(a);
      }
      if (a && a.error) throw new Error(a.error.message || String(a.error));
      if (!a || a.status !== 'done') throw new Error('Windsor is still preparing this report. Refresh in a minute.');
      const numeric = ['spend', 'impressions', 'clicks', 'conversions', 'order_created_attributed_sales'];
      return (a.data || []).map((r) => { const o = Object.assign({}, r); numeric.forEach((k) => { if (k in o) o[k] = Number(o[k] || 0); }); return o; });
    },
  };
}

dash.calc('meta_aud', {
  title: 'Meta audience and placement, per ad',
  description: 'For each breakdown (age, gender, age and gender, state, country, platform, placement, device): one row per ad and segment, plus the sum of all ads. CTR = link clicks ÷ impressions; CPC = spend ÷ link clicks. Purchases are what Meta reports: compare only, never added to sales.',
  inputs: ['meta_age_gender', 'meta_region', 'meta_country', 'meta_placement'],
  fn: (ageGender, region, country, placement) => {
    const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
    const slug = (s) => String(s).replace(/[^A-Za-z0-9]+/g, '-');
    const PLATFORM = {facebook: 'Facebook', instagram: 'Instagram', audience_network: 'Audience Network', messenger: 'Messenger', threads: 'Threads', unknown: 'Unknown'};
    const DEVICE = {mobile_app: 'Mobile app', mobile_web: 'Mobile web', desktop: 'Desktop', unknown: 'Unknown'};
    const POSITION = {feed: 'Feed', facebook_reels: 'Reels', instagram_reels: 'Reels', facebook_stories: 'Stories', instagram_stories: 'Stories', instream_video: 'In-stream video', right_hand_column: 'Right column', search: 'Search results', facebook_profile_feed: 'Profile feed', instagram_explore: 'Explore', instagram_explore_grid_home: 'Explore home', marketplace: 'Marketplace', video_feeds: 'Video feeds', an_classic: 'Native, banner and interstitial', rewarded_video: 'Rewarded video', unknown: 'Unknown'};
    let names = null; try { names = new Intl.DisplayNames(['en'], {type: 'region'}); } catch (e) { names = null; }
    const out = [];
    const add = (dimKey, dim, rows, segOf) => {
      const m = new Map();
      for (const r of rows) {
        const seg = segOf(r); if (seg == null) continue;
        for (const ad of ['All ads', r.ad]) {
          const k = ad + '\u0001' + seg;
          let g = m.get(k);
          if (!g) { g = {id: [dimKey, slug(ad), slug(seg)].join('_'), dim, ad, segment: seg, spend: 0, impressions: 0, link_clicks: 0, engagement: 0, purchases: 0}; m.set(k, g); }
          g.spend += r.spend; g.impressions += r.impressions; g.link_clicks += r.link_clicks; g.engagement += r.engagement; g.purchases += r.purchases;
        }
      }
      for (const g of m.values()) {
        g.spend = Math.round(g.spend * 100) / 100;
        g.ctr = g.impressions ? g.link_clicks / g.impressions : null;
        g.cpc = g.link_clicks ? g.spend / g.link_clicks : null;
        out.push(g);
      }
    };
    add('age', 'Age', ageGender, (r) => r.age);
    add('gender', 'Gender', ageGender, (r) => cap(r.gender));
    add('agegender', 'Age and gender', ageGender, (r) => (r.gender && r.age ? cap(r.gender) + ' ' + r.age : null));
    add('state', 'State', region, (r) => r.region);
    add('country', 'Country', country, (r) => (r.country ? (names && /^[A-Z]{2}$/.test(r.country) ? names.of(r.country) : r.country) : null));
    add('platform', 'Platform', placement, (r) => PLATFORM[r.publisher_platform] || cap(r.publisher_platform));
    add('placement', 'Placement', placement, (r) => (PLATFORM[r.publisher_platform] || cap(r.publisher_platform)) + ' · ' + (POSITION[r.platform_position] || cap(String(r.platform_position || 'unknown').replace(/_/g, ' '))));
    add('device', 'Device', placement, (r) => DEVICE[r.device_platform] || cap(r.device_platform));
    return out;
  },
});

dash.calc('gpt_aud', {
  title: 'ChatGPT country, device and platform, per ad',
  description: 'OpenAI gives these breakdowns one at a time and without conversions. One row per ad and segment, plus the sum of all ads. CTR = clicks ÷ impressions; CPC = spend ÷ clicks.',
  inputs: ['gpt_by_country', 'gpt_by_device', 'gpt_by_platform'],
  fn: (byCountry, byDevice, byPlatform) => {
    const slug = (s) => String(s).replace(/[^A-Za-z0-9]+/g, '-');
    const LABEL = {mobile: 'Mobile', desktop: 'Desktop', tablet: 'Tablet', ios_app: 'iOS app', android_app: 'Android app', web: 'Web', macos_app: 'macOS app', windows_app: 'Windows app'};
    const label = (v) => LABEL[v] || String(v).replace(/_/g, ' ');
    const out = [];
    const add = (dimKey, dim, rows, field) => {
      const m = new Map();
      for (const r of rows) {
        const seg = r[field] ? label(r[field]) : 'Unknown';
        for (const ad of ['All ads', r.ad]) {
          const k = ad + '\u0001' + seg;
          let g = m.get(k);
          if (!g) { g = {id: [dimKey, slug(ad), slug(seg)].join('_'), dim, ad, segment: seg, spend: 0, impressions: 0, clicks: 0}; m.set(k, g); }
          g.spend += r.spend; g.impressions += r.impressions; g.clicks += r.clicks;
        }
      }
      for (const g of m.values()) {
        g.spend = Math.round(g.spend * 100) / 100;
        g.ctr = g.impressions ? g.clicks / g.impressions : null;
        g.cpc = g.clicks ? g.spend / g.clicks : null;
        out.push(g);
      }
    };
    add('country', 'Country', byCountry, 'country');
    add('device', 'Device', byDevice, 'device');
    add('platform', 'Platform', byPlatform, 'platform');
    return out;
  },
});

dash.calc('gpt_struct_view', {
  title: 'ChatGPT ads with campaign and status',
  description: 'One row per ad for the period, with its campaign, ad group and status. CTR = clicks ÷ impressions; CPC = spend ÷ clicks; CPM = spend ÷ impressions × 1,000. Conversions and attributed sales count only once "Sales" is linked in OpenAI.',
  inputs: ['gpt_struct'],
  fn: (rows) => rows.map((r) => ({
    ad: r.ad, campaign: r.campaign, ad_group: r.ad_group, status: r.ad_status, spend: r.spend, impressions: r.impressions, clicks: r.clicks,
    ctr: r.impressions ? r.clicks / r.impressions : null, cpc: r.clicks ? r.spend / r.clicks : null, cpm: r.impressions ? r.spend / r.impressions * 1000 : null,
    conversions: r.conversions, sales: r.order_created_attributed_sales,
  })).sort((a, b) => b.spend - a.spend),
});

(function () {
  const {usd, int, pct, el, pill, emptyRow} = window.RYH;
  const MIN_IMPR = 100;
  const pick = {meta: 'All ads', gpt: 'All ads'};

  /* Channel tabs */
  const tabs = [...document.querySelectorAll('.pm-tab')];
  const panes = [...document.querySelectorAll('[data-pm-pane]')];
  const showPane = (name) => {
    tabs.forEach((t) => { const on = t.dataset.pm === name; t.classList.toggle('is-on', on); t.setAttribute('aria-selected', on ? 'true' : 'false'); });
    panes.forEach((p) => { p.hidden = p.dataset.pmPane !== name; });
  };
  tabs.forEach((t) => t.addEventListener('click', () => showPane(t.dataset.pm)));
  let hidForPrint = [];
  window.addEventListener('beforeprint', () => { hidForPrint = panes.filter((p) => p.hidden); hidForPrint.forEach((p) => { p.hidden = false; }); });
  window.addEventListener('afterprint', () => { hidForPrint.forEach((p) => { p.hidden = true; }); hidForPrint = []; });

  const tbBar = (txt, share, cls) => { const td = el('td', 'n'); const w = el('div', 'tb-bar' + (cls ? ' ' + cls : '')); const tr = el('span', 'tb-track'); const b = el('i'); b.style.width = Math.max(0, Math.min(1, share || 0)) * 100 + '%'; tr.append(b); w.append(el('span', '', txt), tr); td.append(w); return td; };

  /* Ad pickers */
  const pickNames = {meta: ['maud-age', 'maud-gender', 'maud-agegender', 'maud-state', 'maud-country', 'maud-platform', 'maud-placement', 'maud-device', 'maud-insight', 'maud-scope'], gpt: ['gaud-country', 'gaud-device', 'gaud-platform', 'gaud-scope']};
  const adPicker = (name, src, key) => dash.draw(name, (sel) => {
    const d = dash.data(src);
    const ads = d.status === 'ok' ? [...new Set(d.data.filter((r) => r.ad !== 'All ads').map((r) => r.ad))].sort() : [];
    if (pick[key] !== 'All ads' && d.status === 'ok' && !ads.includes(pick[key])) pick[key] = 'All ads';
    sel.replaceChildren(new Option('All ads', 'All ads'), ...ads.map((a) => new Option(a, a)));
    sel.value = pick[key];
    sel.onchange = () => { pick[key] = sel.value; pickNames[key].forEach((n) => dash.draw(n)); };
  });
  adPicker('maud-pick', 'meta_aud', 'meta');
  adPicker('gaud-pick', 'gpt_aud', 'gpt');
  dash.draw('maud-scope', (e) => { e.textContent = pick.meta === 'All ads' ? 'all Meta ads' : pick.meta; });
  dash.draw('gaud-scope', (e) => { e.textContent = pick.gpt === 'All ads' ? 'all ChatGPT ads' : pick.gpt; });

  /* Segment tables */
  const segTable = (name, src, key, dim, withPurch) => dash.draw(name, (tb) => {
    const d = dash.data(src); tb.replaceChildren();
    const cols = withPurch ? 7 : 6;
    if (d.status !== 'ok') { emptyRow(tb, cols, d.status === 'error' ? "Couldn't load this breakdown." : 'Loading…'); return; }
    const clicksOf = (r) => (withPurch ? r.link_clicks : r.clicks);
    const rows = d.data.filter((r) => r.dim === dim && r.ad === pick[key]).sort((a, b) => b.impressions - a.impressions || b.spend - a.spend);
    if (!rows.length) { emptyRow(tb, cols, 'No delivery in this period.'); return; }
    const mxI = d3.max(rows, (r) => r.impressions) || 1, mxC = d3.max(rows, (r) => r.ctr || 0) || 1;
    const enough = rows.filter((r) => r.impressions >= MIN_IMPR && r.ctr);
    const best = enough.length > 1 ? d3.max(enough, (r) => r.ctr) : null;
    rows.forEach((r) => {
      const tr = el('tr', r.impressions < MIN_IMPR ? 'pm-few' : ''); tr.dataset.key = r.id;
      const n = el('td', 'strong', r.segment + ' '); if (best != null && r.ctr === best) n.append(pill('ok', '✓ Clicks most'));
      tr.append(n, tbBar(int(r.impressions), r.impressions / mxI, ''), el('td', 'n', usd(r.spend)), el('td', 'n', int(clicksOf(r))), tbBar(pct(r.ctr), (r.ctr || 0) / mxC, 'g'), el('td', 'n', usd(r.cpc)));
      if (withPurch) tr.append(el('td', 'n', int(r.purchases)));
      tb.append(tr);
    });
  });
  [['maud-age', 'Age'], ['maud-gender', 'Gender'], ['maud-agegender', 'Age and gender'], ['maud-state', 'State'], ['maud-country', 'Country'], ['maud-platform', 'Platform'], ['maud-placement', 'Placement'], ['maud-device', 'Device']]
    .forEach(([n, dim]) => segTable(n, 'meta_aud', 'meta', dim, true));
  [['gaud-country', 'Country'], ['gaud-device', 'Device'], ['gaud-platform', 'Platform']]
    .forEach(([n, dim]) => segTable(n, 'gpt_aud', 'gpt', dim, false));

  /* Who clicks most, in one line */
  dash.draw('maud-insight', (e) => {
    const d = dash.data('meta_aud'); e.replaceChildren();
    if (d.status !== 'ok') { e.textContent = '—'; return; }
    const parts = [];
    [['Age and gender', 'audience'], ['Placement', 'placement'], ['State', 'state']].forEach(([dim, word]) => {
      const rows = d.data.filter((r) => r.dim === dim && r.ad === pick.meta && r.impressions >= MIN_IMPR && r.ctr);
      if (rows.length < 2) return;
      const top = rows.reduce((a, b) => (b.ctr > a.ctr ? b : a));
      parts.push([word, top]);
    });
    if (!parts.length) { e.append(el('b', '', 'Too early to call. '), document.createTextNode(`No segment has ${MIN_IMPR} impressions yet for this selection, so the click rates below are shown but not compared.`)); return; }
    e.append(document.createTextNode(`Among segments with at least ${MIN_IMPR} impressions, the highest click rates are: `));
    parts.forEach(([word, r], i) => {
      if (i) e.append(document.createTextNode(i === parts.length - 1 ? ' and ' : ', '));
      e.append(document.createTextNode(word + ' '), el('b', '', r.segment), document.createTextNode(' ('));
      const v = el('span', '', pct(r.ctr)); v.dataset.source = 'meta_aud'; v.dataset.field = 'ctr'; v.dataset.where = 'id=' + r.id; e.append(v);
      e.append(document.createTextNode(` on ${int(r.impressions)} impressions)`));
    });
    e.append(document.createTextNode('.'));
  });

  /* ChatGPT ads with campaign and status */
  dash.draw('gpt-struct-body', (tb) => {
    const d = dash.data('gpt_struct_view'); tb.replaceChildren();
    if (d.status !== 'ok') { emptyRow(tb, 10, d.status === 'error' ? "Couldn't load ChatGPT ads." : 'Loading…'); return; }
    if (!d.data.length) { emptyRow(tb, 10, 'No ChatGPT delivery in this period.'); return; }
    const mxS = d3.max(d.data, (a) => a.spend) || 1, mxC = d3.max(d.data, (a) => a.ctr || 0) || 1;
    d.data.forEach((a) => {
      const tr = el('tr');
      const n = el('td', 'strong', a.ad); n.append(el('div', 'ry-lab', `${a.campaign || '—'} · ${a.ad_group || '—'}`));
      const s = el('td'); s.append(pill(a.status === 'active' ? 'ok' : 'neutral', a.status ? a.status.charAt(0).toUpperCase() + a.status.slice(1) : '—'));
      tr.append(n, s, tbBar(usd(a.spend), a.spend / mxS, ''), el('td', 'n', int(a.impressions)), el('td', 'n', int(a.clicks)), tbBar(pct(a.ctr), (a.ctr || 0) / mxC, 'g'), el('td', 'n', usd(a.cpc)), el('td', 'n', usd(a.cpm)), el('td', 'n', int(a.conversions)), el('td', 'n', usd(a.sales)));
      tb.append(tr);
    });
  });
})();
