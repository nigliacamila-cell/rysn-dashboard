// Step 2 of the daily update: reads the answers saved in tmp/ and merges them into data/.
import fs from 'node:fs';
import path from 'node:path';
import {COLS, DIR} from '../lib/daily.js';

const {asOf, todo} = JSON.parse(fs.readFileSync('tmp/todo.json', 'utf8'));
const parse = (x) => { if (typeof x !== 'string') return x; try { return JSON.parse(x); } catch (e) { const i = x.indexOf('{'); return i >= 0 ? JSON.parse(x.slice(i, x.lastIndexOf('}') + 1)) : null; } };
const num = (v) => (v == null ? 0 : typeof v === 'object' ? Number(v.value || 0) : Number(v) || 0);
const r2 = (v) => Math.round(v * 100) / 100;
const file = (n) => path.join(DIR, n + '.json');
const load = (n, d) => { try { return JSON.parse(fs.readFileSync(file(n), 'utf8')); } catch (e) { return d; } };
const save = (n, v) => fs.writeFileSync(file(n), JSON.stringify(v));
const metaList = (a) => { const l = parse(a && a.ad_entities); if (!Array.isArray(l)) throw new Error('no ad_entities'); return l; };
const winRows = (a) => { if (!a || a.status !== 'done' || !Array.isArray(a.data)) throw new Error('Windsor not done'); return a.data; };
const ptDay = (iso) => new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Los_Angeles'}).format(new Date(iso));

const TABLE = {
  meta_ad: (a) => metaList(a).map((r) => [r.date_start, String(r.id), r.name, r.effective_status || null, r2(num(r.amount_spent)), num(r.impressions), num(r.clicks), num(r.link_click), num(r.landing_page_view), num(r.omni_add_to_cart), num(r.omni_initiated_checkout), num(r.omni_purchase)]),
  pixel: (a) => { const m = new Map(); for (const s of a.stats || []) for (const d of s.data || []) { const k = String(s.timestamp).slice(0, 10) + '|' + d.value; m.set(k, (m.get(k) || 0) + Number(d.count || 0)); } return [...m].map(([k, c]) => [...k.split('|'), c]); },
  gpt: (a) => winRows(a).map((r) => [r.date, r.campaign, r.ad_group, r.ad, r.ad_title, r.ad_status, num(r.spend), num(r.impressions), num(r.clicks), num(r.conversions), num(r.order_created_attributed_sales)]),
  kl_msg: (a, t) => (a.data.attributes.results || []).map((r) => { const s = r.statistics, f = (r.flow_details && r.flow_details.attributes) || {}; return [t.from, r.groupings.flow_id, f.name || null, f.status || null, r.groupings.flow_message_id, r.groupings.flow_message_name || null, r.groupings.send_channel || 'email', num(s.recipients), num(s.delivered), num(s.opens_unique), num(s.clicks_unique), num(s.conversions), num(s.unsubscribes), num(s.bounced), num(s.spam_complaints), num(s.conversion_value)]; }),
  kl_camp: (a, t) => (a.data.attributes.results || []).map((r) => { const s = r.statistics, c = (r.campaign_details && r.campaign_details.attributes) || {}; return [t.from, r.groupings.campaign_id, c.name || r.groupings.campaign_id, c.send_time || c.scheduled_at || '', r.groupings.send_channel || 'email', num(s.delivered), num(s.opens_unique), num(s.clicks_unique), num(s.conversions), num(s.conversion_value)]; }),
  kl_list_subs: (a) => { const at = ((a.result || a).data).attributes; const out = []; for (const g of at.data || []) { const c = g.measurements.count || []; at.dates.forEach((d, i) => { if (Number(c[i])) out.push([ptDay(d), g.dimensions[0] || '', Number(c[i])]); }); } return out; },
  kl_subs: (a) => { const at = ((a.result || a).data).attributes; const c = (at.data[0] && at.data[0].measurements.count) || []; return at.dates.map((d, i) => [ptDay(d), Number(c[i] || 0)]); },
};
for (const [fam, segs] of Object.entries({meta_age_gender: ['age', 'gender'], meta_country: ['country'], meta_region: ['region'], meta_placement: ['publisher_platform', 'platform_position', 'device_platform']}))
  TABLE[fam] = (a) => metaList(a).map((r) => [r.date_start, String(r.id), r.name, ...segs.map((s) => r[s] || null), r2(num(r.amount_spent)), num(r.impressions), num(r.link_click), num(r.post_engagement), num(r.omni_purchase)]);
for (const s of ['country', 'device', 'platform']) TABLE['gpt_' + s] = (a) => winRows(a).map((r) => [r.date, r.ad, r[s], num(r.spend), num(r.impressions), num(r.clicks)]);

const WHOLE = {
  meta_ad_list: (a) => ({list: metaList(a)}),
  meta_adset: (a) => ({list: metaList(a)}),
  ig_media: (a) => { const l = parse(a.ig_media); if (!Array.isArray(l)) throw new Error('no ig_media'); const old = load('ig_media', {list: []}).list; const m = new Map(old.map((x) => [String(x.id), x])); l.forEach((x) => m.set(String(x.id), x)); return {list: [...m.values()].sort((x, y) => String(y.timestamp).localeCompare(String(x.timestamp)))}; },
  flow_defs: (a) => { if (!a || !Array.isArray(a.data)) throw new Error('no flows'); return a; },
  orders: (a) => ({nodes: a.data.orders.nodes}),
  checkouts: (a) => ({nodes: a.data.abandonedCheckouts.nodes}),
  kl_msg_names: (a) => Object.fromEntries((a.data.attributes.results || []).map((r) => [r.groupings.flow_message_id, r.groupings.flow_message_name])),
  reviews: (a) => { if (!a.data || !a.data.products) throw new Error('no products'); return a; },
};

fs.mkdirSync(DIR, {recursive: true});
const ok = [], bad = [], AGG = {};
for (const t of todo) {
  try {
    if (!fs.existsSync(t.out)) throw new Error('no answer saved');
    const a = parse(fs.readFileSync(t.out, 'utf8'));
    // Extra pages saved as N-family.p2.json, .p3.json...: their rows join the first page.
    const base = t.out.replace(/\.json$/, '');
    for (let i = 2; fs.existsSync(`${base}.p${i}.json`); i++) {
      const b = parse(fs.readFileSync(`${base}.p${i}.json`, 'utf8'));
      if (a.ad_entities !== undefined) a.ad_entities = metaList(a).concat(metaList(b));
      if (a.ig_media !== undefined) a.ig_media = parse(a.ig_media).concat(parse(b.ig_media));
    }
    if (a && (a.error || a.errors || a.error_message)) throw new Error(JSON.stringify(a.error || a.errors || a.error_message).slice(0, 120));
    if (t.family.startsWith('kl_agg_')) { AGG[t.family] = a; AGG.t = t; }
    else if (TABLE[t.family]) {
      const fresh = TABLE[t.family](a, t);
      const tab = load(t.family, {cols: COLS[t.family], rows: []});
      tab.rows = tab.rows.filter((r) => r[0] < t.from || r[0] > t.to).concat(fresh.filter((r) => r[0] >= t.from && r[0] <= t.to)).sort((x, y) => String(x[0]).localeCompare(String(y[0])));
      tab.cols = COLS[t.family];
      save(t.family, tab);
    } else save(t.family, WHOLE[t.family](a, t));
    ok.push(t.n);
  } catch (e) { bad.push(`${t.n} ${t.family}: ${e.message}`); }
}
// One-time history of flow emails from daily event counts.
if (AGG.t) {
  const flows = new Map(((load('flow_defs', {data: []}).data) || []).map((f) => [f.id, f.attributes || {}]));
  const names = load('kl_msg_names', {});
  const m = new Map();
  const take = (fam, field, meas) => {
    const at = AGG[fam] && ((AGG[fam].result || AGG[fam]).data || {}).attributes; if (!at) return;
    for (const row of at.data || []) {
      const [flow, msg] = row.dimensions || [];
      if (!flow || !msg) continue;
      (row.measurements[meas] || []).forEach((v, i) => {
        if (!v) return;
        const k = ptDay(at.dates[i]) + '|' + flow + '|' + msg;
        const g = m.get(k) || {}; g[field] = (g[field] || 0) + Number(v); m.set(k, g);
      });
    }
  };
  take('kl_agg_recv', 'recv', 'count'); take('kl_agg_open', 'open', 'unique'); take('kl_agg_click', 'click', 'unique');
  take('kl_agg_order', 'conv', 'count'); take('kl_agg_order', 'value', 'sum_value');
  const fresh = [...m].map(([k, g]) => { const [d, f, msg] = k.split('|'); const fa = flows.get(f) || {};
    return [d, f, fa.name || f, fa.status || null, msg, names[msg] || msg, 'email', g.recv || 0, g.recv || 0, g.open || 0, g.click || 0, g.conv || 0, 0, 0, 0, Math.round((g.value || 0) * 100) / 100]; });
  const tab = load('kl_msg', {cols: COLS.kl_msg, rows: []});
  tab.rows = tab.rows.filter((r) => r[0] < AGG.t.from || r[0] > AGG.t.to).concat(fresh).sort((x, y) => String(x[0]).localeCompare(String(y[0])));
  save('kl_msg', tab);
}
const meta = load('meta', {});
const last = asOf || todo.reduce((x, t) => (t.to && t.to > x ? t.to : x), '');
if (last && ok.length && (!meta.asOf || last >= meta.asOf)) { meta.asOf = last; meta.at = new Date().toISOString(); }
meta.lastRun = {at: new Date().toISOString(), saved: ok.length, of: todo.length, failed: bad};
save('meta', meta);
fs.rmSync('tmp', {recursive: true, force: true});
console.log(`Saved ${ok.length} of ${todo.length}.` + (bad.length ? '\nFailed:\n' + bad.join('\n') : ''));
