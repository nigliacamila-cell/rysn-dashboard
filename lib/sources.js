// Calls each platform with the tokens kept in Vercel's environment variables and answers
// in the same shape the Claude connectors used, so the page's loaders work unchanged.
const env = (k) => {
  const v = process.env[k];
  if (!v) throw Object.assign(new Error(`Missing ${k} in Vercel settings`), {status: 500});
  return v;
};

async function getJson(url, init) {
  const r = await fetch(url, init);
  const text = await r.text();
  let body; try { body = JSON.parse(text); } catch (e) { body = {raw: text}; }
  if (!r.ok) {
    const msg = (body.error && (body.error.message || body.error)) || (body.errors && body.errors[0] && (body.errors[0].detail || body.errors[0].message)) || text.slice(0, 300);
    throw Object.assign(new Error(String(msg)), {status: 502});
  }
  return body;
}

/* ---------------- Meta (Graph API) ---------------- */
const GRAPH = 'https://graph.facebook.com/v23.0';
const graph = (path, params) => {
  const u = new URL(path.startsWith('http') ? path : GRAPH + path);
  Object.entries(params || {}).forEach(([k, v]) => { if (v != null) u.searchParams.set(k, typeof v === 'string' ? v : JSON.stringify(v)); });
  if (!u.searchParams.has('access_token')) u.searchParams.set('access_token', env('META_TOKEN'));
  return getJson(u.toString());
};
async function graphAll(path, params, max = 20) {
  let page = await graph(path, params), out = page.data || [], n = 0;
  while (page.paging && page.paging.next && ++n < max) { page = await graph(page.paging.next); out = out.concat(page.data || []); }
  return out;
}
const act = (list, type) => { const a = (list || []).find((x) => x.action_type === type); return a ? Number(a.value) : 0; };
const INSIGHT_FIELDS = 'ad_id,ad_name,spend,impressions,clicks,inline_link_clicks,actions,date_start,date_stop';

function metaRow(r, fields) {
  const out = {id: r.ad_id || r.id, name: r.ad_name || r.name, date_start: r.date_start};
  const want = new Set(fields);
  if (want.has('amount_spent')) out.amount_spent = Number(r.spend || 0);
  if (want.has('impressions')) out.impressions = Number(r.impressions || 0);
  if (want.has('clicks')) out.clicks = Number(r.clicks || 0);
  if (want.has('link_click')) out.link_click = Number(r.inline_link_clicks || 0);
  if (want.has('landing_page_view')) out.landing_page_view = act(r.actions, 'landing_page_view');
  if (want.has('omni_add_to_cart')) out.omni_add_to_cart = act(r.actions, 'omni_add_to_cart');
  if (want.has('omni_initiated_checkout')) out.omni_initiated_checkout = act(r.actions, 'omni_initiated_checkout');
  if (want.has('omni_purchase')) out.omni_purchase = act(r.actions, 'omni_purchase');
  if (want.has('post_engagement')) out.post_engagement = act(r.actions, 'post_engagement');
  ['age', 'gender', 'region', 'country', 'publisher_platform', 'platform_position', 'device_platform'].forEach((k) => { if (r[k] != null) out[k] = r[k]; });
  return out;
}

async function metaEntities(a) {
  const accountPath = `/act_${a.ad_account_id}`;
  if (a.level === 'adset') {
    const sets = await graphAll(accountPath + '/adsets', {fields: 'name,effective_status,learning_stage_info,insights.date_preset(maximum){spend,actions}', limit: '100'});
    return {ad_entities: sets.map((s) => {
      const ins = (s.insights && s.insights.data && s.insights.data[0]) || {};
      return {id: s.id, name: s.name, effective_status: s.effective_status, learning_stage_info: s.learning_stage_info || null, amount_spent: Number(ins.spend || 0), omni_purchase: act(ins.actions, 'omni_purchase')};
    })};
  }
  const params = {level: a.level === 'ad_account' ? 'account' : 'ad', fields: INSIGHT_FIELDS, limit: '500'};
  if (a.time_range) params.time_range = a.time_range;
  if (a.date_preset) params.date_preset = a.date_preset;
  if (a.time_increment) params.time_increment = a.time_increment;
  if (a.breakdowns) params.breakdowns = a.breakdowns.join(',');
  const rows = await graphAll(accountPath + '/insights', params);
  let list = rows.map((r) => metaRow(r, a.fields));
  if (a.fields.includes('effective_status')) {
    const ads = await graphAll(accountPath + '/ads', {fields: 'id,effective_status', limit: '500'});
    const st = new Map(ads.map((x) => [x.id, x.effective_status]));
    list = list.map((r) => Object.assign(r, {effective_status: st.get(r.id) || null}));
  }
  return {ad_entities: list};
}

const ptDate = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit'});
async function pixelStats(a) {
  const buckets = await graphAll(`/${a.dataset_id}/stats`, {aggregation: 'event', start_time: a.start_time, end_time: a.end_time}, 50);
  const byDay = new Map();
  for (const b of buckets) {
    const day = ptDate.format(new Date(b.start_time));
    if (!byDay.has(day)) byDay.set(day, new Map());
    const m = byDay.get(day);
    for (const d of b.data || []) m.set(d.value, (m.get(d.value) || 0) + Number(d.count || 0));
  }
  return {stats: [...byDay].map(([day, m]) => ({timestamp: day, data: [...m].map(([value, count]) => ({value, count}))}))};
}

async function igMedia(a) {
  const media = await graphAll(`/${a.ig_account_id}/media`, {fields: 'id,timestamp,media_type,media_product_type,like_count,comments_count,caption,permalink', since: a.since, until: a.until, limit: '100'}, 10);
  return {ig_media: media};
}

/* ---------------- Windsor.ai (ChatGPT Ads) ---------------- */
async function windsor(a) {
  const u = new URL('https://connectors.windsor.ai/' + a.connector);
  u.searchParams.set('api_key', env('WINDSOR_KEY'));
  u.searchParams.set('date_from', a.date_from);
  u.searchParams.set('date_to', a.date_to);
  u.searchParams.set('fields', a.fields.join(','));
  if (process.env.WINDSOR_ACCOUNTS) u.searchParams.set('select_accounts', process.env.WINDSOR_ACCOUNTS);
  const body = await getJson(u.toString());
  return {status: 'done', data: body.data || body.result || []};
}

/* ---------------- Shopify ---------------- */
let shopToken = null;
async function shopifyToken() {
  if (process.env.SHOPIFY_TOKEN) return process.env.SHOPIFY_TOKEN;
  if (shopToken && shopToken.until > Date.now()) return shopToken.value;
  const body = await getJson(`https://${env('SHOPIFY_STORE')}/admin/oauth/access_token`, {
    method: 'POST', headers: {'Content-Type': 'application/x-www-form-urlencoded'},
    body: new URLSearchParams({grant_type: 'client_credentials', client_id: env('SHOPIFY_CLIENT_ID'), client_secret: env('SHOPIFY_CLIENT_SECRET')}),
  });
  shopToken = {value: body.access_token, until: Date.now() + ((body.expires_in || 3600) - 300) * 1000};
  return shopToken.value;
}
async function shopify(a) {
  return getJson(`https://${env('SHOPIFY_STORE')}/admin/api/2025-10/graphql.json`, {
    method: 'POST', headers: {'Content-Type': 'application/json', 'X-Shopify-Access-Token': await shopifyToken()},
    body: JSON.stringify({query: a.query}),
  });
}

/* ---------------- Klaviyo ---------------- */
const kHeaders = () => ({Authorization: 'Klaviyo-API-Key ' + env('KLAVIYO_KEY'), revision: '2025-10-15', accept: 'application/vnd.api+json', 'content-type': 'application/vnd.api+json'});
const kGet = (path) => getJson('https://a.klaviyo.com/api' + path, {headers: kHeaders()});
const kPost = (path, body) => getJson('https://a.klaviyo.com/api' + path, {method: 'POST', headers: kHeaders(), body: JSON.stringify(body)});
async function kAll(path) {
  let page = await kGet(path), data = page.data || [], included = page.included || [], n = 0;
  while (page.links && page.links.next && ++n < 10) { page = await getJson(page.links.next, {headers: kHeaders()}); data = data.concat(page.data || []); included = included.concat(page.included || []); }
  return {data, included};
}
async function klaviyoFlows() {
  return kAll('/flows/?include=flow-actions&fields[flow]=name,status&fields[flow-action]=definition&page[size]=50');
}
async function flowReport(a) {
  const stats = a.statistics.filter((s) => s !== 'conversion_value');
  const body = await kPost('/flow-values-reports/', {data: {type: 'flow-values-report', attributes: {statistics: stats.concat(['conversion_value']), timeframe: a.timeframe, conversion_metric_id: a.conversion_metric_id}}});
  const results = (body.data && body.data.attributes && body.data.attributes.results) || [];
  const flows = await klaviyoFlows();
  const flowInfo = new Map(flows.data.map((f) => [f.id, f.attributes]));
  const msgName = new Map();
  flows.included.forEach((x) => { const d = x.attributes && x.attributes.definition; if (d && d.data && d.data.message) msgName.set(d.data.message.id, d.data.message.name); });
  if (a.mode === 'messages') {
    return {data: {attributes: {results: results.map((r) => ({groupings: Object.assign({}, r.groupings, {flow_message_name: msgName.get(r.groupings.flow_message_id) || r.groupings.flow_message_id}), statistics: r.statistics}))}}};
  }
  const agg = new Map();
  for (const r of results) {
    const id = r.groupings.flow_id;
    if (!agg.has(id)) agg.set(id, {flow_id: id, flow_details: {attributes: flowInfo.get(id) || {name: id, status: ''}}, statistics: {}});
    const s = agg.get(id).statistics;
    Object.entries(r.statistics).forEach(([k, v]) => { if (typeof v === 'number' && !/_rate$/.test(k)) s[k] = (s[k] || 0) + v; });
  }
  return {data: {attributes: {flow_aggregation: [...agg.values()]}}};
}
async function campaignReport(a) {
  const body = await kPost('/campaign-values-reports/', {data: {type: 'campaign-values-report', attributes: {statistics: a.statistics, timeframe: a.timeframe, conversion_metric_id: a.conversion_metric_id}}});
  const results = (body.data && body.data.attributes && body.data.attributes.results) || [];
  const ids = [...new Set(results.map((r) => r.groupings.campaign_id))];
  const details = new Map();
  for (const id of ids) { try { const c = await kGet(`/campaigns/${id}/?fields[campaign]=name,send_time`); details.set(id, {attributes: c.data.attributes}); } catch (e) { /* name stays the id */ } }
  return {data: {attributes: {results: results.map((r) => Object.assign({}, r, {campaign_details: details.get(r.groupings.campaign_id) || null}))}}};
}

/* ---------------- Router ---------------- */
export async function run(def, args) {
  if (def.connector === 'meta' && def.tool === 'ads_get_ad_entities') return metaEntities(args);
  if (def.connector === 'meta' && def.tool === 'ads_get_dataset_stats') return pixelStats(args);
  if (def.connector === 'meta' && def.tool === 'ads_get_ig_media') return igMedia(args);
  if (def.connector === 'windsor') return windsor(args);
  if (def.connector === 'shopify') return shopify(args);
  if (def.tool === 'get_flow_report') return flowReport(args);
  if (def.tool === 'get_campaign_report') return campaignReport(args);
  if (def.tool === 'get_flows') return klaviyoFlows();
  if (def.tool === 'query_metric_aggregates') return kPost('/metric-aggregates/', args.body);
  throw new Error('Unknown source');
}

// How long an answer is reused before asking the platform again (minutes).
export const TTL = {shopify: 5, meta: 15, windsor: 30, klaviyo: 60};
