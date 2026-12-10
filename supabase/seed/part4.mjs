const K = (label, value, delta, good, target = '', progress = 0) => ({delta, good, label, progress, target, value});
export const part4 = {weekly: {'2026-11-30': {
  email_text: `Week 3 since launch: we're still building our baseline.

What we tested
Meta: Mirror, Moisture and Approach in the launch ad set at $15/day, no budget change.
ChatGPT: Moisture, Duo and Sleeveless. Duo took 61% of ChatGPT spend ($102 of $168).
Tracking: pixel events were verified on Dec 2, and purchases now reach Meta end to end (Dec 4).

What we learned
Duo's click rate on ChatGPT is now level with the channel: 1.69% vs 1.70% on 1,245 impressions. Moisture still leads since launch (2.44% vs 1.86%), but its lead is narrowing week by week.
Meta is buying less reach for the same money: 1,944 impressions in week 1, 558 in week 2 and 372 this week, at about $105 a week. Every Meta concept is under 1,000 impressions, so it's too early to call any of them. Mirror brought the one attributed purchase on $4.87.
Our first returning customer came back on a subscription (every 2 months), and a new 5-star review says the serum and oil "absorb beautifully", so she uses them day or night.

What happened
2 orders, $250: 1 new customer, 1 returning customer (second order, on subscription), 0 tests.
1 subscription order, 1 second purchase, 1 new review (2 total, both 5 stars).
Ad spend $277 (Meta $109, ChatGPT $168). Cost per new customer $277. Total return 0.90x.
Site page views (Meta pixel): 123.

How it compares
Last week: 2 orders, $243, 1 new customer, $282 spend, 0.86x return, 117 page views. Week 1: 0 orders on $232 spend. Order counts are still too small to call a trend; what's new this week is the first repeat purchase and the first subscription.

What we're doing next
1. Bring total ad spend back to $230 a week (we ran $277) before giving Meta more budget.
2. Change "firmness" to "sagging" in the Approach and Sleeveless ads.
3. Ask our new customers for reviews.

Tracking: ChatGPT reports 0 conversions until "Sales" is linked, and orders don't carry UTMs yet.`,
  headline: 'First repeat order came as a subscription; Meta reach keeps shrinking at same spend.',
  kpis: [K('Orders', '2', '+0', null), K('Revenue', '$250', '+$7', null), K('New customers', '1', '+0', null), K('Subscription orders', '1', '+1', true), K('New reviews', '1', '+1', true), K('Cost per new customer', '$277', '-$6', null), K('Ad spend', '$277', '-$6', null, '$230 a week', 1.2), K('Total return', '0.90x', '+0.04x', null)],
  learned: ["Duo's ChatGPT click rate now matches the channel: 1.69% vs 1.70%.", 'Moisture still leads ChatGPT since launch: 2.44% vs 1.86%, gap narrowing.', 'Meta impressions fell 1,944 to 558 to 372 at ~$105 a week.'],
  next: ['Bring total spend back to $230 a week before raising Meta.', "Change 'firmness' to 'sagging' in Approach and Sleeveless.", 'Ask our 2 new customers for a review; we have 2.'],
  orders: 2, revenue: 250.22, stage: 'Launch · week 3',
  tested: ['Moisture, Duo and Sleeveless on ChatGPT; Duo took 61% of spend.', 'Mirror, Moisture and Approach on Meta at $15/day, no budget change.', 'Pixel events verified Dec 2; purchases reach Meta since Dec 4.'],
  tracking: "ChatGPT reports 0 conversions until 'Sales' is linked; orders don't carry UTMs yet.",
  watch: ['Ad spend ran $277 this week vs our $230 weekly budget.', 'Meta cost per 1,000 impressions hit $292, up from $53.', 'ChatGPT barely delivered Dec 4-5: $0.18 spent in two days.'],
  week_end: '2026-12-06', week_start: '2026-11-30',
  wins: ['First subscription and first repeat order: delivery every 2 months.', "New 5-star review: serum and oil 'absorb beautifully'. 2 reviews total.", "Mirror brought Meta's first attributed purchase on $4.87 spend."],
  written_at: '2026-12-07T15:00:00Z',
}}};
