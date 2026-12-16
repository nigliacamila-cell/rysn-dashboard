/* Loaders: reshape each connector's answer into rows. */

dash.loader('orders', {
  description: 'Reads the order list out of the Shopify GraphQL answer and puts each order date in Pacific time.',
  fn: ({answer, items}) => {
    const pick = (x) => {
      if (x && typeof x === 'object') return x;
      if (typeof x === 'string' && x.includes('{')) { try { return JSON.parse(x.slice(x.indexOf('{'), x.lastIndexOf('}') + 1)); } catch (e) { return null; } }
      return null;
    };
    let body = null;
    for (const it of [answer, ...(items || [])]) { const p = pick(it); if (p && p.data && p.data.orders) { body = p; break; } if (p && p.errors) throw new Error(JSON.stringify(p.errors).slice(0, 300)); }
    if (!body) throw new Error('Shopify did not return orders.');
    const pt = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit'});
    const utmOf = (o) => {
      const at = {};
      (o.customAttributes || []).forEach((a) => { at[String(a.key).toLowerCase().replace(/^_+/, '')] = a.value; });
      if (at.utm_source) return {source: at.utm_source, medium: at.utm_medium || '', campaign: at.utm_campaign || '', content: at.utm_content || '', via: 'cart'};
      const j = o.customerJourneySummary || {};
      const u = (j.lastVisit && j.lastVisit.utmParameters) || (j.firstVisit && j.firstVisit.utmParameters);
      if (u && u.source) return {source: u.source, medium: u.medium || '', campaign: u.campaign || '', content: u.content || '', via: 'visit'};
      return {source: '', medium: '', campaign: '', content: '', via: ''};
    };
    return body.data.orders.nodes.map((o) => { const u = utmOf(o); const j = o.customerJourneySummary || {}; const plan = ((o.lineItems && o.lineItems.nodes) || []).map((l) => l.sellingPlan && l.sellingPlan.name).find(Boolean) || ''; return {
      order: o.name,
      customer: [((o.customer && o.customer.firstName) || (o.billingAddress && o.billingAddress.firstName) || ''), ((o.customer && o.customer.lastName) || (o.billingAddress && o.billingAddress.lastName) || '')].join(' ').trim(),
      date: pt.format(new Date(o.createdAt)),
      created_at: o.createdAt,
      total: Number(o.totalPriceSet.shopMoney.amount),
      code: (o.discountCodes || []).join(', '),
      fulfillment: o.displayFulfillmentStatus,
      test: !!o.test,
      customer_orders: o.customer ? Number(o.customer.numberOfOrders) : null,
      units: Number(o.currentSubtotalLineItemsQuantity || 1),
      utm_source: u.source, utm_medium: u.medium, utm_campaign: u.campaign, utm_content: u.content, utm_via: u.via,
      referrer: ((j.lastVisit && j.lastVisit.source) || '').replace(/^https?:\/\/(www\.)?/, '').replace(/\/.*$/, ''),
      order_index: j.customerOrderIndex != null ? Number(j.customerOrderIndex) : null,
      subscription: plan,
      items: ((o.lineItems && o.lineItems.nodes) || []).map((l) => ({title: l.title || 'Product not read yet', qty: l.currentQuantity == null ? 1 : Number(l.currentQuantity), amount: l.discountedTotalSet ? Number(l.discountedTotalSet.shopMoney.amount) : null})),
    }; });
  },
});

dash.loader('checkouts', {
  description: 'Reads abandoned checkouts out of the Shopify GraphQL answer, with dates in Pacific time.',
  fn: ({answer, items}) => {
    const pick = (x) => {
      if (x && typeof x === 'object') return x;
      if (typeof x === 'string' && x.includes('{')) { try { return JSON.parse(x.slice(x.indexOf('{'), x.lastIndexOf('}') + 1)); } catch (e) { return null; } }
      return null;
    };
    let body = null;
    for (const it of [answer, ...(items || [])]) { const p = pick(it); if (p && p.data && p.data.abandonedCheckouts) { body = p; break; } }
    if (!body) throw new Error('Shopify did not return abandoned checkouts.');
    const pt = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit'});
    const tm = new Intl.DateTimeFormat('en-US', {timeZone: 'America/Los_Angeles', hour: 'numeric', minute: '2-digit', second: '2-digit'});
    return body.data.abandonedCheckouts.nodes.map((c) => ({
      id: c.name, created_at: c.createdAt, date: pt.format(new Date(c.createdAt)), time: tm.format(new Date(c.createdAt)),
      total: Number(c.totalPriceSet.shopMoney.amount), completed: !!c.completedAt,
    }));
  },
});

const metaLoader = (desc) => ({
  description: desc,
  fn: ({answer, items}) => {
    const all = [answer, ...(items || [])];
    let list = null;
    for (const it of all) {
      let p = it;
      if (typeof p === 'string') { try { p = JSON.parse(p); } catch (e) { continue; } }
      if (p && p.error_message) throw new Error(p.error_message);
      if (p && p.ad_entities !== undefined) { list = typeof p.ad_entities === 'string' ? JSON.parse(p.ad_entities) : p.ad_entities; break; }
    }
    if (!list) throw new Error('Meta did not return ad data.');
    const num = (v) => (v == null ? 0 : typeof v === 'object' ? Number(v.value) : Number(v));
    return list.map((r) => ({
      date: r.date_start || null,
      id: r.id, name: r.name, status: r.effective_status || null,
      spend: num(r.amount_spent), impressions: num(r.impressions), clicks_all: num(r.clicks),
      link_clicks: num(r.link_click), lpv: num(r.landing_page_view), atc: num(r.omni_add_to_cart),
      ic: num(r.omni_initiated_checkout), purchases: num(r.omni_purchase),
      learning: r.learning_stage_info ? JSON.stringify(r.learning_stage_info) : null,
    }));
  },
});
dash.loader('meta_daily', metaLoader('Reads Meta account rows (one per day) out of the answer; amounts become numbers, empty counts become 0.'));
dash.loader('meta_ads', metaLoader('Reads one row per Meta ad out of the answer; amounts become numbers, empty counts become 0.'));
dash.loader('meta_adset', metaLoader('Reads the Meta ad set, its delivery status and learning stage.'));
dash.loader('meta_prev', metaLoader('Reads Meta account totals for the comparison period.'));

const windsorLoader = {
  description: 'Waits for Windsor to finish the report, then returns its rows.',
  fn: async ({answer, call, args}) => {
    let a = typeof answer === 'string' ? JSON.parse(answer) : answer;
    for (let i = 0; i < 4 && a && a.status && a.status !== 'done'; i++) {
      a = await call('get_data', args, {poll: true});
      if (typeof a === 'string') a = JSON.parse(a);
    }
    if (a && a.error) throw new Error(a.error.message || String(a.error));
    if (!a || a.status !== 'done') throw new Error('Windsor is still preparing this report. Refresh in a minute.');
    return (a.data || []).map((r) => ({date: r.date || null, ad: r.ad || null, spend: Number(r.spend || 0), impressions: Number(r.impressions || 0), clicks: Number(r.clicks || 0), conversions: Number(r.conversions || 0)}));
  },
};
dash.loader('chatgpt', windsorLoader);
dash.loader('chatgpt_prev', windsorLoader);

dash.loader('pixel', {
  description: 'Turns the pixel event stats into one row per day and event, dated in Pacific time.',
  fn: ({answer}) => {
    const a = typeof answer === 'string' ? JSON.parse(answer) : answer;
    if (a && a.error_message) throw new Error(a.error_message);
    const rows = [];
    for (const s of (a.stats || [])) for (const d of (s.data || [])) rows.push({date: String(s.timestamp).slice(0, 10), event: d.value, count: Number(d.count)});
    return rows;
  },
});

dash.loader('klaviyo_flows', {
  description: 'Returns one row per flow from the Klaviyo flow report totals.',
  fn: ({answer}) => {
    const a = typeof answer === 'string' ? JSON.parse(answer) : answer;
    if (a && a.errors) throw new Error((a.errors[0] && a.errors[0].detail) || 'Klaviyo error');
    const agg = (a.data && a.data.attributes && a.data.attributes.flow_aggregation) || [];
    return agg.map((f) => ({
      flow_id: f.flow_id, raw_name: f.flow_details.attributes.name, status: f.flow_details.attributes.status,
      recipients: f.statistics.recipients, delivered: f.statistics.delivered, opens_unique: f.statistics.opens_unique,
      clicks_unique: f.statistics.clicks_unique, conversions: f.statistics.conversions, revenue: f.statistics.conversion_value,
    }));
  },
});

dash.loader('klaviyo_campaigns', {
  description: 'Returns one row per campaign message from the Klaviyo campaign report.',
  fn: ({answer}) => {
    const a = typeof answer === 'string' ? JSON.parse(answer) : answer;
    if (a && a.errors) throw new Error((a.errors[0] && a.errors[0].detail) || 'Klaviyo error');
    const res = (a.data && a.data.attributes && a.data.attributes.results) || [];
    return res.map((r) => ({
      campaign_id: r.groupings.campaign_id, name: r.campaign_details ? r.campaign_details.attributes.name : r.groupings.campaign_id,
      send_time: r.campaign_details ? r.campaign_details.attributes.send_time : '', channel: r.groupings.send_channel,
      delivered: r.statistics.delivered, open_rate: r.statistics.open_rate, click_rate: r.statistics.click_rate,
      conversions: r.statistics.conversions, revenue: r.statistics.conversion_value,
    }));
  },
});

dash.loader('subs', {
  description: 'Turns the Klaviyo daily counts of "Subscribed to Email Marketing" into one row per Pacific day. new_subscribers leaves out people added by importing a list (lists named in IMPORTED_LISTS in lib/daily.js); imported counts them apart.',
  fn: ({answer, args}) => {
    const a = typeof answer === 'string' ? JSON.parse(answer) : answer;
    if (a && a.errors) throw new Error((a.errors[0] && a.errors[0].detail) || 'Klaviyo error');
    const m = /datetime,(\d{4}-\d{2}-\d{2})/.exec(String(args.body.data.attributes.filter[0]));
    const first = m ? m[1] : '0000-00-00';
    const at = a.data.attributes;
    const ms = (at.data[0] && at.data[0].measurements) || {};
    const counts = ms.count || [], imp = ms.imported || [];
    const pt = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit'});
    return at.dates.map((d, i) => {
      const all = Number(counts[i] || 0), imported = Math.min(all, Number(imp[i] || 0));
      return {date: pt.format(new Date(d)), new_subscribers: all - imported, imported, all_subscribers: all};
    }).filter((r) => r.date >= first);
  },
});

/* Calculations */

dash.calc('orders_view', {
  title: 'Orders in period, classified',
  description: 'Shopify orders dated inside the selected period, with the saved classification (To review when none is saved), shipping state, origin (the UTM Shopify saw or the cart passed; "No UTM" when none reached Shopify, with whether Meta reported a purchase that day), subscription plan and whether it is the customer\'s second order or later.',
  inputs: ['orders', 'classifications', 'meta_daily'],
  fn: (orders, classifications, metaDaily) => {
    const p = dash.params();
    const saved = new Map(classifications.map((c) => [c.order, c.class]));
    const metaDays = new Set(metaDaily.filter((d) => d.purchases > 0).map((d) => d.date));
    const now = Date.now();
    return orders.filter((o) => o.date >= p.since && o.date <= p.until).map((o) => {
      const cls = saved.get(o.order) || (o.test ? 'Test/internal' : 'To review');
      const ageDays = (now - new Date(o.created_at).getTime()) / 864e5;
      const shipped = o.fulfillment === 'FULFILLED';
      const shipping = shipped ? 'Shipped' : ageDays > 3 ? 'Overdue' : 'To ship';
      const LABEL = {meta: 'Meta', facebook: 'Meta', fb: 'Meta', ig: 'Instagram', instagram: 'Instagram', chatgpt: 'ChatGPT', openai: 'ChatGPT', klaviyo: 'Email', email: 'Email', judgeme: 'Judge.me', google: 'Google'};
      const src = String(o.utm_source || '').toLowerCase();
      const origin = src ? (LABEL[src] || o.utm_source) : 'No UTM';
      const originDetail = src ? [o.utm_campaign, o.utm_content].filter(Boolean).join(' · ') : (metaDays.has(o.date) ? 'Meta reported a purchase that day' : (o.referrer ? 'arrived from ' + o.referrer : ''));
      return {order: o.order, customer: o.customer || '', date: o.date, total: o.total, units: o.units, code: o.code || '—', class: cls, shipping,
        repeat: o.order_index != null ? o.order_index > 1 : (o.customer_orders || 1) > 1, subscription: o.subscription ? 'Yes' : 'No', plan: o.subscription || '', items: o.items || [],
        origin, origin_detail: originDetail, meta_signal: metaDays.has(o.date) ? 'Yes' : 'No'};
    });
  },
});

dash.calc('checkouts_view', {
  title: 'Abandoned checkout attempts',
  description: 'Abandoned checkouts in the period. Two records with the same value less than 10 seconds apart are one attempt and the second is marked Duplicate.',
  inputs: ['checkouts'],
  fn: (checkouts) => {
    const p = dash.params();
    const rows = checkouts.filter((c) => !c.completed && c.date >= p.since && c.date <= p.until).sort((a, b) => a.created_at.localeCompare(b.created_at));
    let prev = null;
    return rows.map((c) => {
      const dup = prev && prev.total === c.total && (new Date(c.created_at) - new Date(prev.created_at)) < 10000;
      prev = c;
      return {id: c.id, date: c.date, time: c.time, total: c.total, dup: dup ? 'Duplicate' : 'Attempt'};
    });
  },
});

dash.calc('chatgpt_all', {
  title: 'ChatGPT daily rows (live + saved history)',
  description: 'Windsor rows for the period; days Windsor no longer returns (older than 30 days) come from the daily check\'s saved history.',
  inputs: ['chatgpt', 'chatgpt_history'],
  fn: (live, history) => {
    const p = dash.params();
    const inLive = live.filter((r) => r.date >= p.since && r.date <= p.until);
    const liveDays = new Set(inLive.map((r) => r.date));
    const old = history.filter((h) => h.date >= p.since && h.date <= p.until && !liveDays.has(h.date))
      .map((h) => ({date: h.date, ad: h.ad, spend: Number(h.spend), impressions: Number(h.impressions), clicks: Number(h.clicks), conversions: Number(h.conversions || 0)}));
    return inLive.concat(old);
  },
});

dash.calc('kpis', {
  title: 'Headline numbers for the period',
  description: 'Orders and revenue exclude Test/internal. Blended cost per new customer = Meta + ChatGPT spend ÷ orders classified New. Visits = pixel PageView events. Total return = revenue ÷ total ad spend.',
  inputs: ['orders_view', 'meta_daily', 'chatgpt_all', 'pixel'],
  fn: (orders, metaDaily, gpt, pixel) => {
    const real = orders.filter((o) => o.class !== 'Test/internal');
    const revenue = d3.sum(real, (o) => o.total);
    const newC = real.filter((o) => o.class === 'New').length;
    const metaSpend = d3.sum(metaDaily, (d) => d.spend);
    const gptSpend = d3.sum(gpt, (d) => d.spend);
    const spend = metaSpend + gptSpend;
    const visits = d3.sum(pixel.filter((r) => r.event === 'PageView'), (r) => r.count);
    return [{
      orders: real.length, revenue: Math.round(revenue * 100) / 100, aov: real.length ? Math.round(revenue / real.length * 100) / 100 : null,
      new_customers: newC, known: real.filter((o) => o.class === 'Known').length, to_review: real.filter((o) => o.class === 'To review').length,
      repeat_orders: real.filter((o) => o.repeat).length,
      meta_spend: Math.round(metaSpend * 100) / 100, chatgpt_spend: Math.round(gptSpend * 100) / 100, spend: Math.round(spend * 100) / 100,
      blended_cpa: newC ? Math.round(spend / newC * 100) / 100 : null,
      visits, site_conversion: visits ? real.length / visits : null,
      total_return: spend ? Math.round(revenue / spend * 100) / 100 : null,
    }];
  },
});

dash.calc('kpis_prev', {
  title: 'Comparison period numbers',
  description: 'Orders, revenue and ad spend for the comparison period, same definitions as the headline numbers. ChatGPT days older than Windsor keeps come from the saved history.',
  inputs: ['orders', 'classifications', 'meta_prev', 'chatgpt_prev', 'chatgpt_history'],
  fn: (orders, classifications, metaPrev, gptLive, history) => {
    const p = dash.params();
    const live = gptLive.filter((r) => r.date >= p.prev_since && r.date <= p.prev_until);
    const liveDays = new Set(live.map((r) => r.date));
    const gptPrev = live.concat(history.filter((h) => h.date >= p.prev_since && h.date <= p.prev_until && !liveDays.has(h.date)).map((h) => ({spend: Number(h.spend)})));
    const saved = new Map(classifications.map((c) => [c.order, c.class]));
    const real = orders.filter((o) => o.date >= p.prev_since && o.date <= p.prev_until && (saved.get(o.order) || (o.test ? 'Test/internal' : 'To review')) !== 'Test/internal');
    const revenue = d3.sum(real, (o) => o.total);
    const newC = real.filter((o) => saved.get(o.order) === 'New').length;
    const spend = d3.sum(metaPrev, (d) => d.spend) + d3.sum(gptPrev, (d) => d.spend);
    return [{orders: real.length, revenue, spend, blended_cpa: newC ? spend / newC : null, total_return: spend ? revenue / spend : null}];
  },
});

dash.calc('daily', {
  title: 'Daily sales and ad spend',
  description: 'Per Pacific day: Shopify revenue (excluding Test/internal) and Meta + ChatGPT spend.',
  inputs: ['orders_view', 'meta_daily', 'chatgpt_all'],
  fn: (orders, metaDaily, gpt) => {
    const p = dash.params();
    const days = [];
    for (let d = new Date(p.since + 'T00:00:00Z'); d <= new Date(p.until + 'T00:00:00Z'); d = new Date(d.getTime() + 864e5)) days.push(d.toISOString().slice(0, 10));
    return days.map((day) => ({
      date: day,
      sales: Math.round(d3.sum(orders.filter((o) => o.date === day && o.class !== 'Test/internal'), (o) => o.total) * 100) / 100,
      meta_spend: Math.round(d3.sum(metaDaily.filter((m) => m.date === day), (m) => m.spend) * 100) / 100,
      chatgpt_spend: Math.round(d3.sum(gpt.filter((g) => g.date === day), (g) => g.spend) * 100) / 100,
    })).map((r) => Object.assign(r, {spend: Math.round((r.meta_spend + r.chatgpt_spend) * 100) / 100}));
  },
});

dash.calc('channels', {
  title: 'Meta vs ChatGPT',
  description: 'Platform-reported totals for the period. CPM = spend ÷ impressions × 1,000. Meta CTR uses all clicks (benchmark definition); CPC uses link clicks. ChatGPT clicks are its only click type.',
  inputs: ['meta_daily', 'chatgpt_all'],
  fn: (meta, gpt) => {
    const m = {spend: d3.sum(meta, (d) => d.spend), imp: d3.sum(meta, (d) => d.impressions), all: d3.sum(meta, (d) => d.clicks_all), link: d3.sum(meta, (d) => d.link_clicks), pur: d3.sum(meta, (d) => d.purchases)};
    const g = {spend: d3.sum(gpt, (d) => d.spend), imp: d3.sum(gpt, (d) => d.impressions), clk: d3.sum(gpt, (d) => d.clicks), pur: d3.sum(gpt, (d) => d.conversions)};
    const div = (a, b) => (b ? a / b : null);
    return [
      {metric: 'Spend', meta: m.spend, chatgpt: g.spend, fmt: 'usd', benchmark: ''},
      {metric: 'Impressions', meta: m.imp, chatgpt: g.imp, fmt: 'int', benchmark: ''},
      {metric: 'CPM', meta: div(m.spend * 1000, m.imp), chatgpt: div(g.spend * 1000, g.imp), fmt: 'usd', benchmark: 'Meta beauty median $19.53'},
      {metric: 'CTR', meta: div(m.all, m.imp), chatgpt: div(g.clk, g.imp), fmt: 'pct', benchmark: 'Meta 2.53% (all clicks); ChatGPT 0.68% average, 1.57% top brands'},
      {metric: 'Clicks', meta: m.link, chatgpt: g.clk, fmt: 'int', benchmark: 'Meta: link clicks'},
      {metric: 'CPC', meta: div(m.spend, m.link), chatgpt: div(g.spend, g.clk), fmt: 'usd', benchmark: 'Meta ≈ $0.77 implied; ChatGPT bid $3–$5'},
      {metric: 'Purchases reported', meta: m.pur, chatgpt: g.pur, fmt: 'int', benchmark: 'Not added to sales'},
      {metric: 'Cost per purchase', meta: div(m.spend, m.pur), chatgpt: div(g.spend, g.pur), fmt: 'usd', benchmark: 'Meta beauty CPA $40.44'},
    ];
  },
});

dash.calc('meta_creatives', {
  title: 'Meta creatives',
  description: 'Per ad for the period. CTR link = link clicks ÷ impressions; CPC = spend ÷ link clicks.',
  inputs: ['meta_ads'],
  fn: (ads) => ads.map((a) => ({ad: a.name, status: a.status, spend: a.spend, impressions: a.impressions,
    ctr_link: a.impressions ? a.link_clicks / a.impressions : null, cpc: a.link_clicks ? a.spend / a.link_clicks : null,
    lpv: a.lpv, atc: a.atc, purchases: a.purchases})).sort((x, y) => y.spend - x.spend),
});

dash.calc('gpt_creatives', {
  title: 'ChatGPT creatives',
  description: 'Per ad for the period. CTR = clicks ÷ impressions; CPC = spend ÷ clicks.',
  inputs: ['chatgpt_all'],
  fn: (rows) => d3.rollups(rows, (v) => ({spend: d3.sum(v, (d) => d.spend), impressions: d3.sum(v, (d) => d.impressions), clicks: d3.sum(v, (d) => d.clicks)}), (d) => d.ad)
    .map(([ad, s]) => ({ad, spend: Math.round(s.spend * 100) / 100, impressions: s.impressions, clicks: s.clicks, ctr: s.impressions ? s.clicks / s.impressions : null, cpc: s.clicks ? s.spend / s.clicks : null}))
    .sort((x, y) => y.spend - x.spend),
});

dash.calc('journey', {
  title: 'Customer journey, one date window',
  description: 'Seen = Meta + ChatGPT impressions + organic reach (posts from the uploaded Instagram and Facebook reports, by publish date, plus Reach rows in Manual data). Clicked = Meta link clicks + ChatGPT clicks + organic Link clicks. Visited, viewed the Duo, added to cart = Meta pixel events from the browser only (Shopify also sends a server copy of some events, which would count them twice). Started checkout = deduplicated Shopify abandoned attempts + orders; Shopify only records an abandoned checkout once an email is entered. Bought = Shopify orders without Test/internal. Every step uses the pixel window (Meta keeps 28 days of pixel stats).',
  inputs: ['pixel', 'meta_daily', 'chatgpt_all', 'orders_view', 'checkouts_view', 'manual_metrics', 'organic_posts'],
  fn: (pixel, meta, gpt, orders, checkouts, manual, organic) => {
    const p = dash.params();
    const toPt = (ts) => new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date(Number(ts) * 1000));
    const from = toPt(p.pixel_start), to = toPt(p.pixel_end);
    const inWin = (d) => d >= from && d <= to;
    const ev = (name) => d3.sum(pixel.filter((r) => r.event === name), (r) => r.count);
    const m = meta.filter((r) => inWin(r.date)), g = gpt.filter((r) => inWin(r.date));
    const org = (metric) => d3.sum(manual.filter((r) => r.metric === metric && inWin(String(r.date))), (r) => Number(r.value) || 0);
    const bought = orders.filter((o) => o.class !== 'Test/internal' && inWin(o.date)).length;
    const attempts = checkouts.filter((c) => c.dup !== 'Duplicate' && inWin(c.date)).length;
    const rows = [
      {step: 'Seen', label: 'Times seen', stage: 'Awareness', meta: d3.sum(m, (r) => r.impressions), chatgpt: d3.sum(g, (r) => r.impressions), other: org('Reach') + d3.sum(organic.filter((r) => inWin(String(r.date))), (r) => +r.reach || 0), site: 0, source: 'Ad impressions + organic reach (times shown, not people)'},
      {step: 'Clicked', label: 'Ad clicks', stage: 'Interest', meta: d3.sum(m, (r) => r.link_clicks), chatgpt: d3.sum(g, (r) => r.clicks), other: org('Link clicks'), site: 0, source: 'Link clicks to the site'},
      {step: 'Visited', label: 'Page views', stage: 'Consideration', meta: 0, chatgpt: 0, other: 0, site: ev('PageView'), source: 'Pixel page views (every page load, not people; includes our own visits)'},
      {step: 'Viewed the Duo', label: 'Duo page views', stage: 'Consideration', meta: 0, chatgpt: 0, other: 0, site: ev('ViewProduct') + ev('ViewContent'), source: 'Pixel product views (not people; includes our own visits)'},
      {step: 'Added to cart', label: 'Add to cart', stage: 'Intent', meta: 0, chatgpt: 0, other: 0, site: ev('AddToCart'), source: 'Pixel add-to-cart events'},
      {step: 'Started checkout', stage: 'Intent', meta: 0, chatgpt: 0, other: 0, site: attempts + bought, source: 'Shopify checkouts (abandoned attempts + orders)'},
      {step: 'Bought', stage: 'Purchase', meta: 0, chatgpt: 0, other: 0, site: bought, source: 'Shopify orders'},
    ];
    rows.forEach((r, i) => {
      r.value = r.meta + r.chatgpt + r.other + r.site;
      r.rate = i && rows[i - 1].value ? r.value / rows[i - 1].value : null;
      r.from = from; r.to = to;
    });
    return rows;
  },
});

dash.calc('journey_after', {
  title: 'After the first touch',
  description: 'In the selected period: new email subscribers (Klaviyo), orders from returning customers (Shopify) and orders Klaviyo attributes to flows.',
  inputs: ['subs', 'orders_view', 'klaviyo_flows'],
  fn: (subs, orders, flows) => [
    {label: 'Joined the list', value: d3.sum(subs, (s) => s.new_subscribers)},
    {label: 'Bought again', value: orders.filter((o) => o.repeat && o.class !== 'Test/internal').length},
    {label: 'Recovered by email', value: d3.sum(flows, (f) => f.conversions)},
  ],
});

// A product's cost per unit: its own per-unit costs plus the ones saved for All products. null = none saved.
const unitCostOf = (active) => (title) => {
  const list = active.filter((c) => c.kind === 'unit' && (!c.product || c.product === 'All products' || c.product === title));
  return list.length ? d3.sum(list, (c) => Number(c.amount) || 0) : null;
};

dash.calc('by_product', {
  title: 'Sales by product',
  description: 'Units and revenue per product in the period, without Test/internal. Each order\'s Shopify total is split across its products by line value, so the column adds up to Revenue. Margin per unit = revenue per unit − per-unit costs, before shipping, fees and ads. Active Shopify products with no sales show 0.',
  inputs: ['orders_view', 'costs', 'reviews'],
  fn: (orders, costs, reviews) => {
    const p = dash.params();
    const unitCost = unitCostOf(costs.filter((c) => String(c.from || '0000-00') <= p.until.slice(0, 7)));
    const m = new Map();
    const row = (t) => { if (!m.has(t)) m.set(t, {product: t, units: 0, orders: 0, revenue: 0}); return m.get(t); };
    reviews.filter((r) => r.kind === 'product').forEach((r) => row(r.product));
    orders.filter((o) => o.class !== 'Test/internal').forEach((o) => {
      const items = o.items.length ? o.items : [{title: 'Product not read yet', qty: o.units || 1, amount: null}];
      const base = d3.sum(items, (i) => i.amount || 0);
      items.forEach((i) => { const r = row(i.title); r.units += i.qty; r.orders += 1; r.revenue += o.total * (base ? (i.amount || 0) / base : 1 / items.length); });
    });
    const total = d3.sum([...m.values()], (r) => r.revenue);
    return [...m.values()].map((r) => {
      const per = r.units ? r.revenue / r.units : null, c = unitCost(r.product);
      return Object.assign(r, {share: total ? r.revenue / total : null, per_unit: per, unit_cost: c, unit_margin: per != null && c != null ? per - c : null});
    }).sort((a, b) => b.revenue - a.revenue || a.product.localeCompare(b.product));
  },
});

dash.calc('business', {
  title: 'Business result for the period',
  description: 'Uses the costs saved in Manual data that apply to the period. Product costs = units of each product × its per-unit costs (a cost saved for All products applies to every unit); per-order costs × orders; fees = revenue × %; fixed monthly costs × days ÷ 30.4. Break-even cost per customer = gross profit per order; break-even ROAS = revenue ÷ gross profit.',
  inputs: ['orders_view', 'costs', 'kpis'],
  fn: (orders, costs, kpis) => {
    const p = dash.params();
    const k = kpis[0] || {};
    const real = orders.filter((o) => o.class !== 'Test/internal');
    const revenue = d3.sum(real, (o) => o.total), units = d3.sum(real, (o) => o.units || 1), n = real.length;
    const days = Math.round((Date.parse(p.until + 'T00:00:00Z') - Date.parse(p.since + 'T00:00:00Z')) / 864e5) + 1;
    const active = costs.filter((c) => String(c.from || '0000-00') <= p.until.slice(0, 7));
    const sum = (kind) => d3.sum(active.filter((c) => c.kind === kind), (c) => Number(c.amount) || 0);
    const unitCost = unitCostOf(active);
    const lines = real.flatMap((o) => (o.items.length ? o.items : [{title: 'Product not read yet', qty: o.units || 1}]));
    const missing = [...new Set(lines.filter((l) => l.qty > 0 && unitCost(l.title) == null).map((l) => l.title))];
    const product = d3.sum(lines, (l) => l.qty * (unitCost(l.title) || 0)), perOrder = n * sum('order'), fees = revenue * sum('percent') / 100, fixed = sum('monthly') * days / 30.4;
    const gross = revenue - product - perOrder - fees, ads = k.spend || 0;
    const r2 = (v) => Math.round(v * 100) / 100;
    return [{
      has_costs: active.length ? 1 : 0, cost_items: active.length, revenue: r2(revenue), orders: n, units, days,
      product_costs: r2(product), order_costs: r2(perOrder), fees: r2(fees), gross_profit: r2(gross),
      gross_margin: revenue ? gross / revenue : null, ad_spend: r2(ads), contribution: r2(gross - ads), fixed_costs: r2(fixed), net: r2(gross - ads - fixed),
      be_cpa: n ? r2(gross / n) : null, be_roas: gross > 0 ? r2(revenue / gross) : null,
      annual_run_rate: r2(revenue / days * 365), missing_costs: missing.join(', '),
    }];
  },
});

dash.calc('waterfall', {
  title: 'From revenue to net',
  description: 'The business calculation as steps: revenue, each cost taken away, and what is left.',
  inputs: ['business'],
  fn: (b) => {
    const r = b[0]; if (!r) return [];
    return [
      {step: 'Revenue', value: r.revenue, kind: 'in'},
      {step: 'Product', value: -r.product_costs, kind: 'cost'},
      {step: 'Shipping & packing', value: -r.order_costs, kind: 'cost'},
      {step: 'Fees', value: -r.fees, kind: 'cost'},
      {step: 'Ads', value: -r.ad_spend, kind: 'cost'},
      {step: 'Fixed', value: -r.fixed_costs, kind: 'cost'},
      {step: 'Net', value: r.net, kind: 'total'},
    ];
  },
});

dash.calc('flows_view', {
  title: 'Flow performance',
  description: 'Klaviyo flows with sends in the period, with clean names. Open and click rates = unique opens or clicks ÷ delivered.',
  inputs: ['klaviyo_flows'],
  fn: (flows) => flows.map((f) => {
    let name = f.raw_name;
    if (/^Welcome Flow - /.test(name)) name = 'Welcome Flow (legacy)';
    else if (/^discount$/i.test(name)) name = 'Discount (legacy)';
    else name = name.split(' · ').filter((s, i) => !(i < 2 && /^(RYSN|[A-Z])$/.test(s)) && !/PENDING/i.test(s))[0] || name;
    return {flow_id: f.flow_id, name, status: f.status === 'live' ? 'Live' : f.status === 'draft' ? 'Draft' : f.status,
      delivered: f.delivered, open_rate: f.delivered ? f.opens_unique / f.delivered : null, click_rate: f.delivered ? f.clicks_unique / f.delivered : null,
      conversions: f.conversions, revenue: f.revenue};
  }).sort((a, b) => b.revenue - a.revenue || b.delivered - a.delivered),
});

dash.calc('orders_origin', {
  title: 'Where the period\'s orders came from',
  description: 'One row per source for the orders counted in Orders (without Test/internal). Each order is placed once, in this order: the UTM Shopify saw or the cart passed; an outside site it arrived from; a Klaviyo email conversion of the same amount; a purchase Meta or ChatGPT reported that same day; otherwise Direct / unknown.',
  inputs: ['orders_view', 'flows_view', 'klaviyo_campaigns', 'meta_daily', 'chatgpt_all'],
  fn: (orders, flows, camps, metaDaily, gpt) => {
    const real = orders.filter((o) => o.class !== 'Test/internal').map((o) => Object.assign({}, o, {ch: null, how: ''}));
    const ref = (r) => {
      r = String(r || '').toLowerCase();
      if (!r || /rysn/.test(r) || /shopify|shop\.app|checkout/.test(r)) return null;
      if (/facebook|instagram|fb\.|meta/.test(r)) return 'Meta';
      if (/chatgpt|openai/.test(r)) return 'ChatGPT';
      if (/google/.test(r)) return 'Google';
      if (/klaviyo|mail/.test(r)) return 'Email';
      return r;
    };
    real.forEach((o) => {
      if (o.origin !== 'No UTM') { o.ch = o.origin; o.how = 'link tag'; return; }
      const r = ref((o.origin_detail.match(/^arrived from (.+)$/) || [])[1]); if (r) { o.ch = r; o.how = 'came from that site'; }
    });
    const free = () => real.filter((o) => !o.ch);
    /* Klaviyo: one conversion with a known amount matches the order of that amount; others take any open order. */
    const claims = flows.map((f) => ({n: f.conversions || 0, v: f.revenue || 0})).concat(camps.map((c) => ({n: c.conversions || 0, v: c.revenue || 0}))).filter((c) => c.n > 0);
    let emailLeft = 0;
    claims.forEach((c) => {
      const m = c.n === 1 && free().find((o) => Math.abs(o.total - c.v) < 0.01);
      if (m) { m.ch = 'Email'; m.how = 'Klaviyo, same amount'; } else emailLeft += c.n;
    });
    free().slice(0, emailLeft).forEach((o) => { o.ch = 'Email'; o.how = 'Klaviyo reported'; });
    /* Ads: purchases the platform reported on the order's day. */
    const byDay = (rows, f) => { const m = new Map(); rows.forEach((r) => m.set(r.date, (m.get(r.date) || 0) + (Number(r[f]) || 0))); return m; };
    [['Meta', byDay(metaDaily, 'purchases')], ['ChatGPT', byDay(gpt, 'conversions')]].forEach(([name, m]) => {
      free().forEach((o) => { const left = m.get(o.date) || 0; if (left >= 1) { o.ch = name; o.how = name + ' reported a purchase that day'; m.set(o.date, left - 1); } });
    });
    free().forEach((o) => { o.ch = 'Direct / unknown'; o.how = 'no tag'; });
    const groups = d3.rollups(real, (v) => ({orders: v.length, revenue: Math.round(d3.sum(v, (o) => o.total) * 100) / 100, how: [...new Set(v.map((o) => o.how))].join(', '), codes: [...new Set(v.map((o) => o.code).filter((c) => c && c !== '—'))].join(', ')}), (o) => o.ch);
    return groups.map(([channel, g]) => Object.assign({channel, share: real.length ? g.orders / real.length : 0}, g))
      .sort((a, b) => (a.channel === 'Direct / unknown') - (b.channel === 'Direct / unknown') || b.orders - a.orders);
  },
});

dash.calc('email_kpis', {
  title: 'Email totals',
  description: 'Sums of Klaviyo attributed revenue and delivered emails across flows and campaigns, and new email subscribers, in the period.',
  inputs: ['klaviyo_flows', 'klaviyo_campaigns', 'subs'],
  fn: (flows, camps, subs) => [{
    flow_revenue: d3.sum(flows, (f) => f.revenue), campaign_revenue: d3.sum(camps, (c) => c.revenue),
    delivered: d3.sum(flows, (f) => f.delivered) + d3.sum(camps, (c) => c.delivered),
    new_subscribers: d3.sum(subs, (s) => s.new_subscribers),
    imported_subscribers: d3.sum(subs, (s) => s.imported || 0),
  }],
});

dash.loader('ig_live', {
  description: 'Reads @rysnology posts from the Meta connector (following its pages), with format, Pacific date, likes and comments.',
  fn: async ({answer, call, args}) => {
    let a = typeof answer === 'string' ? JSON.parse(answer) : answer;
    if (a && a.error_message) throw new Error(a.error_message);
    const list = (x) => {
      let m = x && x.ig_media;
      if (typeof m === 'string') { try { m = JSON.parse(m); } catch (err) { m = []; } }
      if (m && !Array.isArray(m)) m = Array.isArray(m.data) ? m.data : Array.isArray(m.ig_media) ? m.ig_media : Array.isArray(m.media) ? m.media : (m.id ? [m] : Object.values(m).filter((v) => v && typeof v === 'object' && v.id));
      return Array.isArray(m) ? m : [];
    };
    let media = list(a), cursor = a && a.next_cursor, guard = 0;
    while (cursor && guard++ < 6) { let n = await call('ads_get_ig_media', Object.assign({}, args, {cursor})); if (typeof n === 'string') n = JSON.parse(n); media = media.concat(list(n)); cursor = n && n.next_cursor; }
    const pt = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit'});
    const fmt = (m) => (m.media_product_type === 'REELS' ? 'Reel' : m.media_product_type === 'STORY' ? 'Story' : m.media_type === 'CAROUSEL_ALBUM' ? 'Carousel' : m.media_type === 'VIDEO' ? 'Video' : 'Image');
    return {rows: media.map((m) => ({post_id: String(m.id), date: pt.format(new Date(m.timestamp)), type: fmt(m), likes: Number(m.like_count || 0), comments: Number(m.comments_count || 0), caption: String(m.caption || '').slice(0, 160), permalink: String(m.permalink || '')})), truncated: !!cursor};
  },
});

dash.calc('organic_view', {
  title: 'Organic posts in the period',
  description: 'Posts from the uploaded Business Suite reports (Instagram and Facebook) dated in the period, plus live Instagram posts not in a report yet (likes and comments only). Interactions = likes + comments + shares + saves.',
  inputs: ['organic_posts', 'ig_live'],
  fn: (uploaded, live) => {
    const p = dash.params();
    const inP = (d) => d >= p.since && d <= p.until;
    const up = uploaded.filter((r) => inP(String(r.date))).map((r) => ({key: r.id, platform: r.platform, post_id: String(r.post_id), date: String(r.date), type: r.type, caption: r.caption, permalink: r.permalink,
      reach: +r.reach || 0, views: +r.views || 0, likes: +r.likes || 0, comments: +r.comments || 0, shares: +r.shares || 0, saves: +r.saves || 0, follows: +r.follows || 0, interactions: (+r.likes || 0) + (+r.comments || 0) + (+r.shares || 0) + (+r.saves || 0), source: 'report'}));
    const seen = new Set(up.filter((r) => r.platform === 'Instagram').flatMap((r) => [r.post_id, r.permalink]));
    const lv = live.filter((r) => inP(r.date) && !seen.has(r.post_id) && !seen.has(r.permalink)).map((r) => ({key: 'ig-' + r.post_id, platform: 'Instagram', post_id: r.post_id, date: r.date, type: r.type, caption: r.caption, permalink: r.permalink,
      reach: 0, views: 0, likes: r.likes, comments: r.comments, shares: 0, saves: 0, follows: 0, interactions: r.likes + r.comments, source: 'live'}));
    return up.concat(lv);
  },
});

dash.loader('flow_messages', {
  description: 'Returns one row per flow email from the Klaviyo flow report.',
  fn: ({answer}) => {
    const a = typeof answer === 'string' ? JSON.parse(answer) : answer;
    if (a && a.errors) throw new Error((a.errors[0] && a.errors[0].detail) || 'Klaviyo error');
    const res = (a.data && a.data.attributes && a.data.attributes.results) || [];
    return res.map((r) => ({
      flow_id: r.groupings.flow_id, message_id: r.groupings.flow_message_id, message_name: r.groupings.flow_message_name, channel: r.groupings.send_channel,
      recipients: r.statistics.recipients, delivered: r.statistics.delivered, opens: r.statistics.opens_unique, clicks: r.statistics.clicks_unique,
      conversions: r.statistics.conversions, revenue: r.statistics.conversion_value, unsubscribes: r.statistics.unsubscribes, bounced: r.statistics.bounced, spam: r.statistics.spam_complaints,
    }));
  },
});

dash.loader('flow_defs', {
  description: 'Walks each flow from its first step and lists its emails in order, with subject, preview and the day each one goes out (sum of the delays before it).',
  fn: ({answer}) => {
    const a = typeof answer === 'string' ? JSON.parse(answer) : answer;
    if (a && a.errors) throw new Error((a.errors[0] && a.errors[0].detail) || 'Klaviyo error');
    const included = new Map(((a && a.included) || []).map((x) => [x.id, x]));
    const rows = [];
    for (const f of (a.data || [])) {
      const rel = (f.relationships && f.relationships['flow-actions'] && f.relationships['flow-actions'].data) || [];
      const actions = rel.map((x) => (x.attributes ? x : included.get(x.id))).filter(Boolean).map((x) => x.attributes.definition).filter(Boolean);
      const byId = new Map(actions.map((d) => [String(d.id), d]));
      const nexts = (d) => { const l = d.links || {}; const out = [l.next, l.next_if_true, l.next_if_false]; ((d.data && d.data.branches) || []).forEach((b) => out.push(b.links && b.links.next)); return out.filter((x) => x != null).map(String); };
      const referenced = new Set(actions.flatMap(nexts));
      const queue = actions.filter((d) => !referenced.has(String(d.id))).map((d) => [String(d.id), 0]);
      const seen = new Map();
      while (queue.length) {
        const [id, day] = queue.shift(); const d = byId.get(id);
        if (!d || (seen.has(id) && seen.get(id) <= day)) continue;
        seen.set(id, day);
        let after = day;
        if (d.type === 'time-delay' && d.data) { const v = Number(d.data.value) || 0, u = d.data.unit; after = day + (u === 'hours' ? v / 24 : u === 'minutes' ? v / 1440 : u === 'weeks' ? v * 7 : v); }
        nexts(d).forEach((n) => queue.push([n, after]));
      }
      actions.filter((d) => d.type === 'send-email' && d.data && d.data.message).forEach((d) => {
        const m = d.data.message;
        rows.push({flow_id: f.id, flow_name: f.attributes.name, flow_status: f.attributes.status, message_id: m.id, message_name: m.name, subject: m.subject_line || '', preview: (m.preview_text || '').trim(), day: seen.has(String(d.id)) ? Math.round(seen.get(String(d.id)) * 1000) / 1000 : null, step_status: d.data.status || ''});
      });
    }
    return rows;
  },
});

dash.calc('flow_steps', {
  title: 'Flow emails, step by step',
  description: 'Every email of each live flow (and any flow that sent in the period), in send order, with its subject and stats. Open rate = unique opens ÷ delivered; click rate = unique clicks ÷ delivered; click-to-open = clicks ÷ opens; still in flow = delivered ÷ delivered of the flow’s first email.',
  inputs: ['flow_defs', 'flow_messages'],
  fn: (defs, stats) => {
    const clean = (n) => (/^Welcome Flow - /.test(n) ? 'Welcome Flow (legacy)' : /^discount$/i.test(n) ? 'Discount (legacy)' : n.split(' · ').filter((s, i) => !(i < 2 && /^(RYSN|[A-Z])$/.test(s)) && !/PENDING/i.test(s))[0] || n);
    const st = new Map(stats.map((s) => [s.message_id, s]));
    const flows = new Map();
    defs.forEach((d) => { const s = st.get(d.message_id); if (d.flow_status !== 'live' && !(s && s.delivered)) return; if (!flows.has(d.flow_id)) flows.set(d.flow_id, []); flows.get(d.flow_id).push(Object.assign({}, d, {s})); });
    const rows = [];
    flows.forEach((list, fid) => {
      list.sort((x, y) => (x.day ?? 999) - (y.day ?? 999) || String(x.message_name).localeCompare(String(y.message_name)));
      const firstDelivered = (list.find((x) => x.s && x.s.delivered) || {}).s;
      list.forEach((d, i) => {
        const s = d.s || {};
        const del = s.delivered || 0;
        rows.push({
          key: d.message_id, flow_id: fid, flow: clean(d.flow_name), flow_status: d.flow_status, step: i + 1, code: String(d.message_name).split(' · ')[0], name: d.message_name,
          subject: d.subject, preview: d.preview, day: d.day, delivered: del, opens: s.opens || 0, clicks: s.clicks || 0,
          open_rate: del ? (s.opens || 0) / del : null, click_rate: del ? (s.clicks || 0) / del : null, ctor: s.opens ? (s.clicks || 0) / s.opens : null,
          conversions: s.conversions || 0, revenue: s.revenue || 0, unsubscribes: s.unsubscribes || 0, unsub_rate: del ? (s.unsubscribes || 0) / del : null,
          bounced: s.bounced || 0, still_in_flow: firstDelivered && firstDelivered.delivered ? del / firstDelivered.delivered : null,
        });
      });
    });
    return rows;
  },
});

/* ---------- Learnings: concepts, changes, reviews, subscriptions ---------- */

dash.loader('reviews', {
  description: 'One row per active product with its Judge.me review count and average (kind product), and one row per review Judge.me keeps on it (kind review), dated in Pacific time.',
  fn: ({answer, items}) => {
    const pick = (x) => {
      if (x && typeof x === 'object') return x;
      if (typeof x === 'string' && x.includes('{')) { try { return JSON.parse(x.slice(x.indexOf('{'), x.lastIndexOf('}') + 1)); } catch (e) { return null; } }
      return null;
    };
    let body = null;
    for (const it of [answer, ...(items || [])]) { const p = pick(it); if (p && p.data && p.data.products) { body = p; break; } if (p && p.errors) throw new Error(JSON.stringify(p.errors).slice(0, 300)); }
    if (!body) throw new Error('Shopify did not return products.');
    const pt = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit'});
    const rows = [];
    body.data.products.nodes.forEach((p) => {
      const count = p.count ? Number(p.count.value) : 0;
      let avg = null; try { avg = p.rating ? Number(JSON.parse(p.rating.value).value) : null; } catch (e) { avg = null; }
      let w = null; try { w = p.widget ? JSON.parse(p.widget.value) : null; } catch (e) { w = null; }
      rows.push({kind: 'product', id: 'product-' + p.handle, product: p.title, count, avg, date: null, rating: null, verified: '', text: ''});
      ((w && w.reviews) || []).forEach((r) => rows.push({kind: 'review', id: String(r.uuid), product: p.title, count: null, avg: null, date: pt.format(new Date(r.created_at)), rating: Number(r.rating), verified: r.verified_buyer ? 'Yes' : 'No', text: String(r.body || '').slice(0, 280)}));
    });
    return rows;
  },
});
dash.loader('meta_ads_launch', metaLoader('Reads one row per Meta ad since Nov 1; amounts become numbers, empty counts become 0.'));
dash.loader('chatgpt_launch', windsorLoader);

dash.calc('chatgpt_launch_all', {
  title: 'ChatGPT since launch (live + saved history)',
  description: 'Windsor rows for the last 28 days; older days since launch come from the saved history.',
  inputs: ['chatgpt_launch', 'chatgpt_history'],
  fn: (live, history) => {
    const liveDays = new Set(live.map((r) => r.date));
    const old = history.filter((h) => !liveDays.has(h.date)).map((h) => ({date: h.date, ad: h.ad, spend: Number(h.spend), impressions: Number(h.impressions), clicks: Number(h.clicks), conversions: Number(h.conversions || 0)}));
    return live.concat(old);
  },
});

dash.calc('concept_perf', {
  title: 'Each creative concept on Meta and ChatGPT',
  description: 'An ad belongs to a concept when its name contains one of the concept\'s match words. l_ = since launch (Meta from Nov 1, ChatGPT from its first day); p_ = the dates picked at the top. CTR = clicks ÷ impressions (Meta: link clicks); CPC = spend ÷ clicks. Signal compares the concept\'s CTR with its own channel\'s CTR over the same dates (20% above or below); under 1,000 impressions it reads Too early.',
  inputs: ['concepts', 'meta_ads_launch', 'chatgpt_launch_all', 'meta_ads', 'chatgpt_all'],
  fn: (concepts, metaLaunch, gptLaunch, metaPeriod, gptPeriod) => {
    const words = (c) => String(c.match || c.name || '').toLowerCase().split(',').map((s) => s.trim()).filter(Boolean);
    const hit = (c, name) => { const n = String(name || '').toLowerCase(); return words(c).some((w) => n.includes(w)); };
    const agg = (rows) => { const s = {spend: d3.sum(rows, (r) => r.spend), imp: d3.sum(rows, (r) => r.impressions), clicks: d3.sum(rows, (r) => r.clicks), lpv: d3.sum(rows, (r) => r.lpv || 0), atc: d3.sum(rows, (r) => r.atc || 0), purch: d3.sum(rows, (r) => r.purchases || 0)}; s.ctr = s.imp ? s.clicks / s.imp : null; s.cpc = s.clicks ? s.spend / s.clicks : null; return s; };
    const meta = (rows) => rows.map((r) => ({name: r.name, spend: r.spend, impressions: r.impressions, clicks: r.link_clicks, lpv: r.lpv, atc: r.atc, purchases: r.purchases}));
    const gpt = (rows) => rows.map((r) => ({name: r.ad, spend: r.spend, impressions: r.impressions, clicks: r.clicks}));
    const sets = {l_meta: meta(metaLaunch), l_gpt: gpt(gptLaunch), p_meta: meta(metaPeriod), p_gpt: gpt(gptPeriod)};
    const avg = {}; Object.entries(sets).forEach(([k, rows]) => { avg[k] = agg(rows).ctr; });
    const signal = (s, a) => (!s.imp ? 'Not running' : s.imp < 1000 ? 'Too early' : a == null || s.ctr == null ? 'In line' : s.ctr >= a * 1.2 ? 'Above channel' : s.ctr <= a * 0.8 ? 'Below channel' : 'In line');
    return [...concepts].sort((a, b) => (Number(a.order) || 99) - (Number(b.order) || 99)).map((c) => {
      const row = {id: c.id, name: c.name, angle: c.angle || '', decision: c.decision || 'Open'};
      Object.entries(sets).forEach(([k, rows]) => {
        const s = agg(rows.filter((r) => hit(c, r.name)));
        row[k + '_spend'] = Math.round(s.spend * 100) / 100; row[k + '_imp'] = s.imp; row[k + '_clicks'] = s.clicks; row[k + '_ctr'] = s.ctr; row[k + '_cpc'] = s.cpc;
        row[k + '_lpv'] = s.lpv; row[k + '_atc'] = s.atc; row[k + '_purch'] = s.purch; row[k + '_avg_ctr'] = avg[k]; row[k + '_signal'] = signal(s, avg[k]);
      });
      return row;
    });
  },
});

dash.calc('angle_compare', {
  title: 'Click rate by angle, since launch',
  description: 'Impressions and clicks of every concept since launch, grouped by its angle (User problem, Product, Aspiration…), per channel. CTR = clicks ÷ impressions (Meta: link clicks). Under 1,000 impressions an angle reads Too early.',
  inputs: ['concept_perf'],
  fn: (perf) => {
    const out = [];
    [['l_meta', 'Meta'], ['l_gpt', 'ChatGPT']].forEach(([k, ch]) => {
      d3.rollups(perf, (v) => ({imp: d3.sum(v, (r) => r[k + '_imp']), clicks: d3.sum(v, (r) => r[k + '_clicks']), concepts: v.filter((r) => r[k + '_imp'] > 0).map((r) => r.name).join(', ')}), (r) => r.angle || 'No angle')
        .forEach(([angle, s]) => { if (s.imp > 0) out.push({key: ch + '|' + angle, channel: ch, angle, impressions: s.imp, clicks: s.clicks, ctr: s.clicks / s.imp, concepts: s.concepts, readable: s.imp >= 1000 ? 'Yes' : 'Too early'}); });
    });
    return out;
  },
});

dash.calc('changes_view', {
  title: 'Changes and reviews by day',
  description: 'Every logged change, plus each Judge.me review, by Pacific date. They mark the daily chart.',
  inputs: ['changes', 'reviews'],
  fn: (changes, reviews) => changes.map((c) => ({id: c.id, date: String(c.date || '').slice(0, 10), channel: c.channel || '', type: c.type || '', title: c.title || '', detail: c.detail || ''}))
    .concat(reviews.filter((r) => r.kind === 'review' && r.date).map((r) => ({id: 'review-' + r.id, date: r.date, channel: 'Reviews', type: 'Review', title: 'New ' + r.rating + '-star review', detail: r.text})))
    .filter((c) => c.date).sort((a, b) => a.date.localeCompare(b.date)),
});

dash.calc('trust', {
  title: 'Reviews, subscriptions and repeat orders',
  description: 'Reviews: Judge.me count and average across active products; new = reviews dated in the picked period. In the period: Shopify orders without Test/internal; a subscription order has a selling plan; a repeat order is the customer\'s second order or later. Since launch: every Shopify order not marked test.',
  inputs: ['reviews', 'orders', 'orders_view'],
  fn: (reviews, orders, inPeriod) => {
    const p = dash.params();
    const prods = reviews.filter((r) => r.kind === 'product');
    const total = d3.sum(prods, (r) => r.count);
    const avg = total ? d3.sum(prods, (r) => (r.avg || 0) * r.count) / total : null;
    const real = inPeriod.filter((o) => o.class !== 'Test/internal');
    const all = orders.filter((o) => !o.test);
    return [{
      reviews_total: total, reviews_avg: avg == null ? null : Math.round(avg * 100) / 100,
      reviews_new: reviews.filter((r) => r.kind === 'review' && r.date >= p.since && r.date <= p.until).length,
      subs_period: real.filter((o) => o.subscription === 'Yes').length, subs_total: all.filter((o) => o.subscription).length,
      repeat_period: real.filter((o) => o.repeat).length, repeat_total: all.filter((o) => (o.order_index || 1) > 1).length,
    }];
  },
});

/* ---------- Budget, proof and next briefs ---------- */

dash.calc('budget', {
  title: 'Ad budget for the period',
  description: 'Daily budgets saved in Manual data, by channel and start date. A budget applies from its date until the next one saved for that channel. A channel can be marked paused and keep its budget. Period budget = the sum of every day picked.',
  inputs: ['budgets'],
  fn: (rows) => {
    const p = dash.params();
    const at = (ch, day) => { const l = rows.filter((r) => r.channel === ch && String(r.from) <= day).sort((a, b) => String(a.from).localeCompare(String(b.from))).pop(); return l ? Number(l.per_day) || 0 : 0; };
    const latest = (ch) => at(ch, '9999-12-31');
    const lastOn = (ch) => { const l = rows.filter((r) => r.channel === ch && Number(r.per_day) > 0).sort((a, b) => String(a.from).localeCompare(String(b.from))).pop(); return l ? Number(l.per_day) : null; };
    const paused = (ch) => { const l = rows.filter((r) => r.channel === ch).sort((a, b) => String(a.from).localeCompare(String(b.from))).pop(); return l && l.paused ? 1 : 0; };
    let meta = 0, gpt = 0;
    for (let d = p.since; d <= p.until; d = new Date(Date.parse(d + 'T00:00:00Z') + 864e5).toISOString().slice(0, 10)) { meta += at('Meta', d); gpt += at('ChatGPT', d); }
    return [{has: rows.length ? 1 : 0, period: meta + gpt, meta, chatgpt: gpt, meta_now: latest('Meta'), chatgpt_now: latest('ChatGPT'), week_now: 7 * (latest('Meta') + latest('ChatGPT')), meta_last_on: lastOn('Meta'), meta_paused: paused('Meta'), chatgpt_paused: paused('ChatGPT')}];
  },
});

dash.calc('proof', {
  title: 'What we can prove so far',
  description: 'Since launch (Nov 18), whatever dates are picked at the top. Orders without Test/internal. Cost per new customer = Meta + ChatGPT spend ÷ orders classified New. A source = a UTM that reached Shopify with the order.',
  inputs: ['orders', 'classifications', 'meta_ads_launch', 'chatgpt_launch_all', 'angle_compare'],
  fn: (orders, classifications, meta, gpt, angles) => {
    const LAUNCH = '2026-11-18';
    const cls = new Map(classifications.map((c) => [c.order, c.class]));
    const real = orders.filter((o) => o.date >= LAUNCH && !o.test && cls.get(o.order) !== 'Test/internal');
    const fresh = real.filter((o) => cls.get(o.order) === 'New');
    const spend = d3.sum(meta, (r) => r.spend) + d3.sum(gpt, (r) => r.spend);
    const second = real.filter((o) => (o.order_index || 1) > 1);
    const firstNew = fresh.map((o) => o.date).sort()[0] || null;
    let reorder = null;
    if (firstNew) { const d = new Date(firstNew + 'T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() + 2); reorder = d.toISOString().slice(0, 10); }
    const g = (a) => angles.find((r) => r.channel === 'ChatGPT' && r.angle === a && r.readable === 'Yes');
    const prob = g('User problem'), prod = g('Product');
    return [{
      orders: real.length, new_customers: fresh.length, to_review: real.filter((o) => !cls.get(o.order) || cls.get(o.order) === 'To review').length,
      spend, cost_new: fresh.length ? spend / fresh.length : null, first_order: fresh.length ? d3.sum(fresh, (o) => o.total) / fresh.length : null,
      second_orders: second.length, second_new: second.filter((o) => cls.get(o.order) === 'New').length, subs: real.filter((o) => o.subscription).length, reorder,
      sourced: real.filter((o) => o.utm_source).length, prob_ctr: prob ? prob.ctr : null, prod_ctr: prod ? prod.ctr : null,
    }];
  },
});

dash.calc('angle_map', {
  title: 'What each angle has told us',
  description: 'Every angle a concept can take, with its spend, impressions and CTR since launch on Meta and ChatGPT. Never run = no concept with that angle has delivered there. Under 1,000 impressions reads Too early.',
  inputs: ['concept_perf'],
  fn: (perf) => ['User problem', 'Product', 'Science', 'Proof', 'Aspiration', 'Founder story', 'Offer'].map((angle) => {
    const list = perf.filter((r) => r.angle === angle);
    const side = (k) => { const imp = d3.sum(list, (r) => r[k + '_imp']), clk = d3.sum(list, (r) => r[k + '_clicks']), sp = d3.sum(list, (r) => r[k + '_spend']); return {imp, ctr: imp ? clk / imp : null, spend: sp, read: !imp ? 'Never run' : imp < 1000 ? 'Too early' : 'Readable'}; };
    const m = side('l_meta'), g = side('l_gpt');
    return {angle, concepts: list.map((r) => r.name).join(', '), meta_imp: m.imp, meta_ctr: m.ctr, meta_spend: m.spend, meta_read: m.read, gpt_imp: g.imp, gpt_ctr: g.ctr, gpt_spend: g.spend, gpt_read: g.read};
  }),
});

dash.calc('brief_math', {
  title: 'How many Meta concepts the budget can read',
  description: 'Cost per 1,000 impressions on Meta since launch, and the days one concept needs to reach 1,000 impressions at the current Meta budget (or the last one that was on, when Meta is paused).',
  inputs: ['meta_ads_launch', 'budget'],
  fn: (meta, budget) => {
    const imp = d3.sum(meta, (r) => r.impressions), sp = d3.sum(meta, (r) => r.spend), b = budget[0] || {};
    const cpm = imp ? sp / imp * 1000 : null, day = b.meta_now || b.meta_last_on;
    return [{cpm, per_day: day, paused: b.has && (b.meta_paused || !b.meta_now) ? 1 : 0, days_one: cpm && day ? cpm / day : null}];
  },
});
