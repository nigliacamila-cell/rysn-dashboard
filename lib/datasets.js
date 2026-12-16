// Same data sources as the Claude artifact. Each "call" dataset names the platform and
// the request; {{name}} is filled from the page's date filters. Each "store" dataset is
// a table of rows saved on the page (kept in Supabase).
const D = '^20[0-9]{2}-[01][0-9]-[0-3][0-9]$';
const U = '^[0-9]{10}$';
const META_ACCOUNT = '1773048170400089';
const PIXEL = '1278357184403368';
const IG_ACCOUNT = '17841425683835053';
const KLAVIYO_PLACED_ORDER = 'SBkK5h';
const KLAVIYO_SUBSCRIBED = 'TvG8PT';

const meta = (o) => ({kind: 'call', connector: 'meta', tool: 'ads_get_ad_entities', args: Object.assign({ad_account_id: META_ACCOUNT}, o)});
const metaPeriod = (level, fields, extra) => meta(Object.assign({level, fields, time_range: '{"since":"{{since}}","until":"{{until}}"}'}, extra || {}));
const windsor = (from, to, fields) => ({kind: 'call', connector: 'windsor', tool: 'get_data', args: {connector: 'openai_ads', accounts: ['2540'], date_from: `{{${from}}}`, date_to: `{{${to}}}`, fields}});
const shopify = (query) => ({kind: 'call', connector: 'shopify', tool: 'graphql_query', args: {query}});
const tf = {start: '{{since}}T00:00:00-08:00', end: '{{until}}T23:59:59-08:00'};
const store = (path) => ({kind: 'store', path});

const AUD = ['name', 'amount_spent', 'impressions', 'link_click', 'post_engagement', 'omni_purchase'];
const GPT_DAY = ['date', 'ad', 'spend', 'impressions', 'clicks', 'conversions'];

export const DATASETS = {
  alerts: store('data/rysn/alerts'),
  brief_directions: store('data/rysn/brief_directions'),
  budgets: store('data/rysn/budgets'),
  changes: store('data/rysn/changes'),
  chatgpt_history: store('data/rysn/chatgpt_daily'),
  classifications: store('data/rysn/classifications'),
  concepts: store('data/rysn/concepts'),
  costs: store('data/rysn/costs'),
  layout: store('data/rysn/layout'),
  manual: store('data/rysn/manual'),
  manual_metrics: store('data/rysn/manual_metrics'),
  organic_analysis: store('data/rysn/organic_analysis'),
  organic_posts: store('data/rysn/organic_posts'),
  organic_uploads: store('data/rysn/organic_uploads'),
  readout: store('data/rysn/readout'),
  weekly: store('data/rysn/weekly'),

  chatgpt: windsor('gpt_from', 'gpt_to', GPT_DAY),
  chatgpt_launch: windsor('gpt_l_from', 'gpt_l_to', GPT_DAY),
  chatgpt_prev: windsor('gpt_prev_from', 'gpt_prev_to', GPT_DAY),
  gpt_by_country: windsor('gpt_from', 'gpt_to', ['ad', 'country', 'spend', 'impressions', 'clicks']),
  gpt_by_device: windsor('gpt_from', 'gpt_to', ['ad', 'device', 'spend', 'impressions', 'clicks']),
  gpt_by_platform: windsor('gpt_from', 'gpt_to', ['ad', 'platform', 'spend', 'impressions', 'clicks']),
  gpt_struct: windsor('gpt_from', 'gpt_to', ['campaign', 'ad_group', 'ad', 'ad_title', 'ad_status', 'spend', 'impressions', 'clicks', 'conversions', 'order_created_attributed_sales']),

  checkouts: shopify('query { abandonedCheckouts(first: 100, sortKey: CREATED_AT, reverse: true) { nodes { name createdAt completedAt totalPriceSet { shopMoney { amount } } } } }'),
  orders: shopify('query { orders(first: 100, sortKey: CREATED_AT, reverse: true) { nodes { name createdAt totalPriceSet { shopMoney { amount } } currentSubtotalLineItemsQuantity discountCodes displayFulfillmentStatus test customer { numberOfOrders firstName lastName } billingAddress { firstName lastName } customAttributes { key value } customerJourneySummary { customerOrderIndex lastVisit { source utmParameters { source medium campaign content } } firstVisit { utmParameters { source medium campaign content } } } lineItems(first: 20) { nodes { title currentQuantity discountedTotalSet { shopMoney { amount } } sellingPlan { name } } } } } }'),
  reviews: shopify('query { products(first: 20, query: "status:active") { nodes { title handle count: metafield(namespace: "reviews", key: "rating_count") { value } rating: metafield(namespace: "reviews", key: "rating") { value } widget: metafield(namespace: "judgeme", key: "review_widget_data") { value } } } }'),

  meta_ads: metaPeriod('ad', ['name', 'effective_status', 'amount_spent', 'impressions', 'link_click', 'landing_page_view', 'omni_add_to_cart', 'omni_purchase']),
  meta_ads_launch: meta({level: 'ad', fields: ['name', 'effective_status', 'amount_spent', 'impressions', 'link_click', 'landing_page_view', 'omni_add_to_cart', 'omni_purchase'], time_range: '{"since":"2026-11-01","until":"{{l_until}}"}'}),
  meta_adset: meta({level: 'adset', fields: ['name', 'effective_status', 'learning_stage_info', 'amount_spent', 'omni_purchase'], date_preset: 'maximum'}),
  meta_daily: metaPeriod('ad_account', ['amount_spent', 'impressions', 'clicks', 'link_click', 'landing_page_view', 'omni_add_to_cart', 'omni_initiated_checkout', 'omni_purchase'], {time_increment: '1'}),
  meta_prev: meta({level: 'ad_account', fields: ['amount_spent', 'omni_purchase'], time_range: '{"since":"{{prev_since}}","until":"{{prev_until}}"}'}),
  meta_age_gender: metaPeriod('ad', AUD, {breakdowns: ['age', 'gender']}),
  meta_country: metaPeriod('ad', AUD, {breakdowns: ['country']}),
  meta_region: metaPeriod('ad', AUD, {breakdowns: ['region']}),
  meta_placement: metaPeriod('ad', AUD, {breakdowns: ['publisher_platform', 'platform_position', 'device_platform']}),

  pixel: {kind: 'call', connector: 'meta', tool: 'ads_get_dataset_stats', args: {dataset_id: PIXEL, start_time: '{{pixel_start}}', end_time: '{{pixel_end}}'}},
  ig_live: {kind: 'call', connector: 'meta', tool: 'ads_get_ig_media', args: {ig_account_id: IG_ACCOUNT, since: '{{ig_since}}', until: '{{ig_until}}'}},

  klaviyo_flows: {kind: 'call', connector: 'klaviyo', tool: 'get_flow_report', args: {mode: 'flows', conversion_metric_id: KLAVIYO_PLACED_ORDER, statistics: ['recipients', 'delivered', 'opens_unique', 'clicks_unique', 'conversions', 'conversion_value'], timeframe: tf}},
  flow_messages: {kind: 'call', connector: 'klaviyo', tool: 'get_flow_report', args: {mode: 'messages', conversion_metric_id: KLAVIYO_PLACED_ORDER, statistics: ['recipients', 'delivered', 'opens_unique', 'clicks_unique', 'conversions', 'unsubscribes', 'bounced', 'spam_complaints', 'conversion_value'], timeframe: tf}},
  klaviyo_campaigns: {kind: 'call', connector: 'klaviyo', tool: 'get_campaign_report', args: {conversion_metric_id: KLAVIYO_PLACED_ORDER, statistics: ['delivered', 'open_rate', 'click_rate', 'conversions', 'conversion_value'], timeframe: tf}},
  flow_defs: {kind: 'call', connector: 'klaviyo', tool: 'get_flows', args: {include: ['flow-actions'], fields_flow: ['name', 'status'], fields_flow_action: ['definition']}},
  subs: {kind: 'call', connector: 'klaviyo', tool: 'query_metric_aggregates', args: {body: {data: {type: 'metric-aggregate', attributes: {metric_id: KLAVIYO_SUBSCRIBED, measurements: ['count'], interval: 'day', timezone: 'America/Los_Angeles', filter: ['greater-or-equal(datetime,{{since}}T00:00:00)', 'less-than(datetime,{{until}}T23:59:59)']}}}}},
};

// Which page filter each {{name}} may hold.
export const RULES = {
  since: D, until: D, prev_since: D, prev_until: D, l_until: D,
  gpt_from: D, gpt_to: D, gpt_prev_from: D, gpt_prev_to: D, gpt_l_from: D, gpt_l_to: D,
  pixel_start: U, pixel_end: U, ig_since: U, ig_until: U,
};

export const varsOf = (def) => [...new Set((JSON.stringify(def.args || {}).match(/\{\{(\w+)\}\}/g) || []).map((m) => m.slice(2, -2)))];

export function fill(def, params) {
  const missing = [];
  const text = JSON.stringify(def.args).replace(/\{\{(\w+)\}\}/g, (m, name) => {
    const v = params[name];
    if (v == null || !new RegExp(RULES[name] || '^$').test(String(v))) { missing.push(name); return ''; }
    return String(v);
  });
  if (missing.length) throw Object.assign(new Error('Bad or missing filter: ' + missing.join(', ')), {status: 400});
  return JSON.parse(text);
}
