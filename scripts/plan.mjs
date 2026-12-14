// Step 1 of the daily update: lists the connector calls to make and where each answer goes
// (tmp/todo.json). Usage:
//   node scripts/plan.mjs                      -> the usual daily run (the last finished days)
//   node scripts/plan.mjs backfill FROM TO     -> every day from FROM to TO (one-time history)
import fs from 'node:fs';
import {DATASETS} from '../lib/datasets.js';

const ptToday = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Los_Angeles'}).format(new Date());
const addDays = (s, n) => new Date(Date.parse(s + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const ptOffsetH = (s) => (/PDT/.test(new Date(s + 'T20:00:00Z').toLocaleString('en-US', {timeZone: 'America/Los_Angeles', timeZoneName: 'short'})) ? 7 : 8);
const tz = (d) => '-0' + ptOffsetH(d) + ':00';
const unix = (d) => String(Math.floor(Date.parse(d + 'T00:00:00Z') / 1000) + ptOffsetH(d) * 3600);
const max = (a, b) => (a > b ? a : b);
// To save tokens, things that change slowly (breakdowns, ad and ad set lists, Instagram posts,
// flow definitions) are only fetched on Mondays (Pacific), covering the last 8 days.
// `node scripts/plan.mjs full` fetches everything on any day.
const weekly = ['backfill', 'full'].includes(process.argv[2]) || new Date(ptToday + 'T00:00:00Z').getUTCDay() === 1;

const asOf = addDays(ptToday, -1);
const back = process.argv[2] === 'backfill';
const from = back ? process.argv[3] : addDays(asOf, -2);
const bdFrom = back ? process.argv[3] : addDays(asOf, -7);
const to = back ? (process.argv[4] || asOf) : asOf;
const ACC = '1773048170400089', ORDER = 'SBkK5h';
const todo = [];
const add = (family, connector, tool, args, f, t, note) => todo.push({n: todo.length + 1, family, connector, tool, args, from: f, to: t, out: `tmp/${todo.length + 1}-${family}.json`, note});
const range = JSON.stringify({since: from, until: to});
const MB = ['name', 'amount_spent', 'impressions', 'link_click', 'post_engagement', 'omni_purchase'];
const bdRange = JSON.stringify({since: bdFrom, until: back ? (process.argv[4] || asOf) : asOf});
const all = 'If the answer has pagination.next_cursor, fetch every page (same arguments plus cursor) and save one answer whose ad_entities holds all rows.';

add('meta_ad', 'Meta', 'ads_get_ad_entities', {ad_account_id: ACC, level: 'ad', fields: ['name', 'effective_status', 'amount_spent', 'impressions', 'clicks', 'link_click', 'landing_page_view', 'omni_add_to_cart', 'omni_initiated_checkout', 'omni_purchase'], time_range: range, time_increment: '1', limit: 5000, include_additional_context: false}, from, to, all);
if (weekly) for (const [fam, bd] of [['meta_age_gender', ['age', 'gender']], ['meta_country', ['country']], ['meta_region', ['region']], ['meta_placement', ['publisher_platform', 'platform_position', 'device_platform']]])
  add(fam, 'Meta', 'ads_get_ad_entities', {ad_account_id: ACC, level: 'ad', fields: MB, breakdowns: bd, time_range: bdRange, time_increment: '1', limit: 5000, include_additional_context: false}, bdFrom, to, all);
if (weekly) add('meta_ad_list', 'Meta', 'ads_get_ad_entities', {ad_account_id: ACC, level: 'ad', fields: ['name', 'effective_status'], date_preset: 'maximum', include_additional_context: false});
if (weekly) add('meta_adset', 'Meta', 'ads_get_ad_entities', Object.assign({}, DATASETS.meta_adset.args, {include_additional_context: false}));
const pxFrom = max(from, addDays(ptToday, -27));
if (pxFrom <= to) add('pixel', 'Meta', 'ads_get_dataset_stats', {dataset_id: '1278357184403368', aggregation: 'event', granularity: 'hour', start_time: unix(pxFrom), end_time: String(Number(unix(addDays(to, 1))) - 1)}, pxFrom, to);
if (weekly) add('ig_media', 'Meta', 'ads_get_ig_media', {ig_account_id: '17841425683835053', since: unix(back ? '2026-09-01' : addDays(asOf, -60)), until: String(Number(unix(ptToday)) - 1)}, null, null, 'If the answer has next_cursor, fetch every page (same arguments plus cursor) and save one answer whose ig_media holds all posts.');

const gFrom = max(from, addDays(ptToday, -29));
const win = (fields) => ({connector: 'openai_ads', accounts: ['2540'], date_from: gFrom, date_to: to, fields});
const wnote = 'If status is not "done", call again with the same arguments until it is.';
if (gFrom <= to) {
  add('gpt', 'Windsor.ai', 'get_data', win(['date', 'campaign', 'ad_group', 'ad', 'ad_title', 'ad_status', 'spend', 'impressions', 'clicks', 'conversions', 'order_created_attributed_sales']), gFrom, to, wnote);
  const bFrom = max(bdFrom, addDays(ptToday, -29));
  if (weekly) for (const s of ['country', 'device', 'platform']) add('gpt_' + s, 'Windsor.ai', 'get_data', Object.assign(win(['date', 'ad', s, 'spend', 'impressions', 'clicks']), {date_from: bFrom}), bFrom, to, wnote);
}

// Klaviyo reports have no daily split: one call per day. The one-time history uses daily
// event counts per flow email instead (4 calls for the whole range).
if (back) {
  const agg = (metric, measurements, by) => ({body: {data: {type: 'metric-aggregate', attributes: {metric_id: metric, measurements, by, interval: 'day', timezone: 'America/Los_Angeles', page_size: 500,
    filter: [`greater-or-equal(datetime,${from}T00:00:00)`, `less-than(datetime,${addDays(to, 1)}T00:00:00)`]}}}});
  add('kl_agg_recv', 'Klaviyo', 'query_metric_aggregates', agg('RTGs7g', ['count'], ['$flow', '$message']), from, to);
  add('kl_agg_open', 'Klaviyo', 'query_metric_aggregates', agg('XTZ9fk', ['unique'], ['$flow', '$message']), from, to);
  add('kl_agg_click', 'Klaviyo', 'query_metric_aggregates', agg('WJAimu', ['unique'], ['$flow', '$message']), from, to);
  add('kl_agg_order', 'Klaviyo', 'query_metric_aggregates', agg('SBkK5h', ['count', 'sum_value'], ['$attributed_flow', '$attributed_message']), from, to);
}
const kFrom = back ? addDays(to, 1) : asOf;
for (let d = kFrom; d <= to; d = addDays(d, 1)) {
  const timeframe = {start: d + 'T00:00:00' + tz(d), end: d + 'T23:59:59' + tz(d)};
  add('kl_msg', 'Klaviyo', 'get_flow_report', {conversion_metric_id: ORDER, statistics: ['recipients', 'delivered', 'opens_unique', 'clicks_unique', 'conversions', 'unsubscribes', 'bounced', 'spam_complaints'], value_statistics: ['conversion_value'], group_by: ['flow_id', 'flow_message_id', 'flow_message_name', 'send_channel'], timeframe}, d, d);
  add('kl_camp', 'Klaviyo', 'get_campaign_report', {conversion_metric_id: ORDER, statistics: ['delivered', 'opens_unique', 'clicks_unique', 'conversions'], value_statistics: ['conversion_value'], timeframe}, d, d);
}
add('kl_subs', 'Klaviyo', 'query_metric_aggregates', {body: {data: {type: 'metric-aggregate', attributes: {metric_id: 'TvG8PT', measurements: ['count'], interval: 'day', timezone: 'America/Los_Angeles', filter: [`greater-or-equal(datetime,${from}T00:00:00)`, `less-than(datetime,${addDays(to, 1)}T00:00:00)`]}}}}, from, to);
add('kl_list_subs', 'Klaviyo', 'query_metric_aggregates', {body: {data: {type: 'metric-aggregate', attributes: {metric_id: 'XHyWtu', measurements: ['count'], interval: 'day', by: ['List'], timezone: 'America/Los_Angeles', filter: [`greater-or-equal(datetime,${from}T00:00:00)`, `less-than(datetime,${addDays(to, 1)}T00:00:00)`]}}}}, from, to);
if (weekly) add('flow_defs', 'Klaviyo', 'get_flows', DATASETS.flow_defs.args);
if (back) add('kl_msg_names', 'Klaviyo', 'get_flow_report', {conversion_metric_id: ORDER, statistics: ['recipients'], group_by: ['flow_id', 'flow_message_id', 'flow_message_name'], timeframe: {key: 'last_365_days'}});
for (const id of ['orders', 'checkouts', 'reviews']) add(id, 'Shopify', 'graphql_query', DATASETS[id].args);

fs.rmSync('tmp', {recursive: true, force: true});
fs.mkdirSync('tmp');
fs.writeFileSync('tmp/todo.json', JSON.stringify({asOf: back ? null : asOf, todo}, null, 1));
console.log(`${todo.length} calls (${from} to ${to}). Save each answer, unchanged, as JSON in the file shown.`);
for (const t of todo) console.log(`${t.n}. ${t.connector} ${t.tool} ${JSON.stringify(t.args)} => ${t.out}${t.note ? '  (' + t.note + ')' : ''}`);
