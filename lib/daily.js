// Daily data kept in the repo (data/*.json). A Claude scheduled task adds the last days
// every morning with Camila's Claude connectors; nothing here calls a platform.
// For any period the page asks for, the answer is rebuilt from the daily rows in the same
// shape the connectors give, so the page's own loaders work unchanged.
import fs from 'node:fs';
import path from 'node:path';

export const DIR = path.join(process.cwd(), 'data');
const M = ['spend', 'impressions', 'link_click', 'engagement', 'purchase'];
export const COLS = {
  meta_ad: ['date', 'id', 'name', 'status', 'spend', 'impressions', 'clicks', 'link_click', 'lpv', 'atc', 'ic', 'purchase'],
  meta_age_gender: ['date', 'id', 'name', 'age', 'gender', ...M],
  meta_country: ['date', 'id', 'name', 'country', ...M],
  meta_region: ['date', 'id', 'name', 'region', ...M],
  meta_placement: ['date', 'id', 'name', 'publisher_platform', 'platform_position', 'device_platform', ...M],
  pixel: ['date', 'event', 'count'],
  gpt: ['date', 'campaign', 'ad_group', 'ad', 'ad_title', 'ad_status', 'spend', 'impressions', 'clicks', 'conversions', 'sales'],
  gpt_country: ['date', 'ad', 'country', 'spend', 'impressions', 'clicks'],
  gpt_device: ['date', 'ad', 'device', 'spend', 'impressions', 'clicks'],
  gpt_platform: ['date', 'ad', 'platform', 'spend', 'impressions', 'clicks'],
  kl_msg: ['date', 'flow_id', 'flow_name', 'flow_status', 'message_id', 'message_name', 'channel', 'recipients', 'delivered', 'opens_unique', 'clicks_unique', 'conversions', 'unsubscribes', 'bounced', 'spam', 'value'],
  kl_camp: ['date', 'campaign_id', 'name', 'send_time', 'channel', 'delivered', 'opens_unique', 'clicks_unique', 'conversions', 'value'],
  kl_subs: ['date', 'count'],
  kl_list_subs: ['date', 'list', 'count'],
};

const cache = new Map();
export function readFile(name, fallback) {
  const f = path.join(DIR, name + '.json');
  try {
    const st = fs.statSync(f);
    const c = cache.get(f);
    if (c && c.m === st.mtimeMs) return c.v;
    const v = JSON.parse(fs.readFileSync(f, 'utf8'));
    cache.set(f, {m: st.mtimeMs, v});
    return v;
  } catch (e) { return fallback; }
}
// Rows of a table between two days (both included), as objects.
function rows(fam, from, to) {
  const t = readFile(fam, {rows: []});
  const cols = COLS[fam];
  return t.rows.filter((r) => r[0] >= from && r[0] <= to).map((r) => Object.fromEntries(cols.map((c, i) => [c, r[i]])));
}
function group(list, keyOf, sums, keep) {
  const m = new Map();
  for (const r of list) {
    const k = keyOf(r);
    let g = m.get(k);
    if (!g) { g = Object.assign({}, r); sums.forEach((s) => { g[s] = 0; }); m.set(k, g); }
    sums.forEach((s) => { g[s] += Number(r[s] || 0); });
    if (r.date >= (g._last || '')) { g._last = r.date; (keep || []).forEach((c) => { g[c] = r[c]; }); }
  }
  return [...m.values()];
}
const money = (v) => ({value: String(Math.round(v * 100) / 100), unit: 'USD'});
const cnt = (v) => (v ? String(v) : null);
const metaAnswer = (list) => ({ad_entities: list});
const ptOffsetH = (s) => (/PDT/.test(new Date(s + 'T20:00:00Z').toLocaleString('en-US', {timeZone: 'America/Los_Angeles', timeZoneName: 'short'})) ? 7 : 8);
const ptDayOfUnix = (u) => new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Los_Angeles'}).format(new Date(Number(u) * 1000));
const addDays = (s, n) => new Date(Date.parse(s + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const tz = (d) => '-0' + ptOffsetH(d) + ':00';

function metaAds(from, to) {
  const status = new Map((readFile('meta_ad_list', {list: []}).list || []).map((a) => [String(a.id), a.effective_status]));
  return metaAnswer(group(rows('meta_ad', from, to), (r) => r.id, ['spend', 'impressions', 'clicks', 'link_click', 'lpv', 'atc', 'ic', 'purchase'], ['name', 'status']).map((g) => ({
    id: g.id, name: g.name, effective_status: status.get(String(g.id)) || g.status,
    amount_spent: money(g.spend), impressions: String(g.impressions), clicks: String(g.clicks), link_click: cnt(g.link_click),
    landing_page_view: cnt(g.lpv), omni_add_to_cart: cnt(g.atc), omni_initiated_checkout: cnt(g.ic), omni_purchase: cnt(g.purchase),
  })));
}
function metaAccount(from, to, byDay) {
  const list = group(rows('meta_ad', from, to), (r) => (byDay ? r.date : 'all'), ['spend', 'impressions', 'clicks', 'link_click', 'lpv', 'atc', 'ic', 'purchase']).map((g) => ({
    date_start: byDay ? g.date : from, date_stop: byDay ? g.date : to,
    amount_spent: money(g.spend), impressions: String(g.impressions), clicks: String(g.clicks), link_click: cnt(g.link_click),
    landing_page_view: cnt(g.lpv), omni_add_to_cart: cnt(g.atc), omni_initiated_checkout: cnt(g.ic), omni_purchase: cnt(g.purchase),
  }));
  if (byDay) list.sort((a, b) => a.date_start.localeCompare(b.date_start));
  return metaAnswer(list);
}
function metaBreakdown(fam, segs, from, to) {
  return metaAnswer(group(rows(fam, from, to), (r) => [r.id, ...segs.map((s) => r[s])].join('|'), M, ['name']).map((g) => Object.assign(
    {id: g.id, name: g.name}, Object.fromEntries(segs.map((s) => [s, g[s]])),
    {amount_spent: money(g.spend), impressions: String(g.impressions), link_click: cnt(g.link_click), post_engagement: cnt(g.engagement), omni_purchase: cnt(g.purchase)})));
}
const done = (data) => ({status: 'done', data});
function gptDaily(from, to) {
  return done(group(rows('gpt', from, to), (r) => r.date + '|' + r.ad, ['spend', 'impressions', 'clicks', 'conversions']).map((g) => ({date: g.date, ad: g.ad, spend: g.spend, impressions: g.impressions, clicks: g.clicks, conversions: g.conversions}))
    .sort((a, b) => (a.date + a.ad).localeCompare(b.date + b.ad)));
}
function gptStruct(from, to) {
  return done(group(rows('gpt', from, to), (r) => [r.campaign, r.ad_group, r.ad, r.ad_title].join('|'), ['spend', 'impressions', 'clicks', 'conversions', 'sales'], ['ad_status']).map((g) => ({
    campaign: g.campaign, ad_group: g.ad_group, ad: g.ad, ad_title: g.ad_title, ad_status: g.ad_status,
    spend: g.spend, impressions: g.impressions, clicks: g.clicks, conversions: g.conversions, order_created_attributed_sales: g.sales})));
}
function gptBy(fam, seg, from, to) {
  return done(group(rows(fam, from, to), (r) => r.ad + '|' + r[seg], ['spend', 'impressions', 'clicks']).map((g) => ({ad: g.ad, [seg]: g[seg], spend: g.spend, impressions: g.impressions, clicks: g.clicks})));
}
const KS = ['recipients', 'delivered', 'opens_unique', 'clicks_unique', 'conversions', 'unsubscribes', 'bounced', 'spam', 'value'];
// Opens and clicks are counted per day, so a person opening on two days counts twice: keep them at most the emails delivered.
const cap = (v, d) => (d ? Math.min(v, d) : v);
const klStats = (g) => ({recipients: g.recipients, delivered: g.delivered, opens_unique: cap(g.opens_unique, g.delivered), clicks_unique: cap(g.clicks_unique, g.delivered), conversions: g.conversions,
  unsubscribes: g.unsubscribes, bounced: g.bounced, spam_complaints: g.spam, conversion_value: Math.round(g.value * 100) / 100});
function klFlows(from, to) {
  const flow_aggregation = group(rows('kl_msg', from, to), (r) => r.flow_id, KS, ['flow_name', 'flow_status']).map((g) => ({
    flow_id: g.flow_id, flow_details: {type: 'flow', id: g.flow_id, attributes: {name: g.flow_name, status: g.flow_status}}, statistics: klStats(g)}));
  return {data: {attributes: {flow_aggregation}}};
}
function klMessages(from, to) {
  const results = group(rows('kl_msg', from, to), (r) => r.message_id, KS, ['message_name']).map((g) => ({
    groupings: {flow_id: g.flow_id, flow_message_id: g.message_id, flow_message_name: g.message_name, send_channel: g.channel}, statistics: klStats(g)}));
  return {data: {attributes: {results}}};
}
function klCampaigns(from, to) {
  const results = group(rows('kl_camp', from, to), (r) => r.campaign_id + '|' + r.channel, ['delivered', 'opens_unique', 'clicks_unique', 'conversions', 'value'], ['name', 'send_time']).map((g) => ({
    groupings: {campaign_id: g.campaign_id, send_channel: g.channel}, campaign_details: {attributes: {name: g.name, send_time: g.send_time}},
    statistics: {delivered: g.delivered, open_rate: g.delivered ? g.opens_unique / g.delivered : 0, click_rate: g.delivered ? g.clicks_unique / g.delivered : 0, conversions: g.conversions, conversion_value: Math.round(g.value * 100) / 100}}));
  return {data: {attributes: {results}}};
}
// Lists filled by importing contacts, not by people signing up. Their sign-ups are counted apart
// ("imported") so New subscribers shows only real sign-ups. Add a list's exact Klaviyo name here.
export const IMPORTED_LISTS = ["Rosalyn's Ladies Night"];
function klSubs(from, to) {
  const by = new Map(rows('kl_subs', from, to).map((r) => [r.date, r.count]));
  const imp = new Map();
  for (const r of rows('kl_list_subs', from, to)) if (IMPORTED_LISTS.includes(r.list)) imp.set(r.date, (imp.get(r.date) || 0) + Number(r.count || 0));
  const dates = [], count = [], imported = [];
  for (let d = from; d <= to; d = addDays(d, 1)) { dates.push(d + 'T12:00:00' + tz(d)); count.push(Number(by.get(d) || 0)); imported.push(imp.get(d) || 0); }
  return {data: {attributes: {dates, data: [{dimensions: [], measurements: {count, imported}}]}}};
}
function pixel(from, to) {
  const by = new Map();
  for (const r of rows('pixel', from, to)) { if (!by.has(r.date)) by.set(r.date, []); by.get(r.date).push({value: r.event, count: Number(r.count)}); }
  return {stats: [...by.entries()].sort().map(([d, data]) => ({aggregation: 'event', timestamp: d + 'T12:00:00' + tz(d).replace(':', ''), data}))};
}
function igMedia(sinceU, untilU) {
  const all = readFile('ig_media', {list: []}).list || [];
  return {ig_media: all.filter((m) => { const t = Date.parse(m.timestamp) / 1000; return t >= Number(sinceU) && t <= Number(untilU); })};
}
const shop = (name, key) => ({data: {[key]: {nodes: readFile(name, {nodes: []}).nodes || []}}});

// id -> answer for the page's filters (p). Returns null when the dataset is not kept.
export function answerFor(id, p) {
  switch (id) {
    case 'meta_ads': return metaAds(p.since, p.until);
    case 'meta_ads_launch': return metaAds('2026-11-01', p.l_until);
    case 'meta_daily': return metaAccount(p.since, p.until, true);
    case 'meta_prev': return metaAccount(p.prev_since, p.prev_until, false);
    case 'meta_age_gender': return metaBreakdown('meta_age_gender', ['age', 'gender'], p.since, p.until);
    case 'meta_country': return metaBreakdown('meta_country', ['country'], p.since, p.until);
    case 'meta_region': return metaBreakdown('meta_region', ['region'], p.since, p.until);
    case 'meta_placement': return metaBreakdown('meta_placement', ['publisher_platform', 'platform_position', 'device_platform'], p.since, p.until);
    case 'meta_adset': return metaAnswer(readFile('meta_adset', {list: []}).list || []);
    case 'pixel': return pixel(ptDayOfUnix(p.pixel_start), ptDayOfUnix(p.pixel_end));
    case 'ig_live': return igMedia(p.ig_since, p.ig_until);
    case 'chatgpt': return gptDaily(p.since, p.until);
    case 'chatgpt_prev': return gptDaily(p.prev_since, p.prev_until);
    case 'chatgpt_launch': return gptDaily('2026-11-18', p.gpt_l_to);
    case 'gpt_struct': return gptStruct(p.since, p.until);
    case 'gpt_by_country': return gptBy('gpt_country', 'country', p.since, p.until);
    case 'gpt_by_device': return gptBy('gpt_device', 'device', p.since, p.until);
    case 'gpt_by_platform': return gptBy('gpt_platform', 'platform', p.since, p.until);
    case 'klaviyo_flows': return klFlows(p.since, p.until);
    case 'flow_messages': return klMessages(p.since, p.until);
    case 'klaviyo_campaigns': return klCampaigns(p.since, p.until);
    case 'subs': return klSubs(p.since, p.until);
    case 'flow_defs': return readFile('flow_defs', {data: []});
    case 'orders': return shop('orders', 'orders');
    case 'checkouts': return shop('checkouts', 'abandonedCheckouts');
    case 'reviews': return readFile('reviews', {data: {products: {nodes: []}}});
    default: return null;
  }
}
export const dataMeta = () => readFile('meta', {});
