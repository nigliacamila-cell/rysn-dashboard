import {DATASETS, fill, varsOf} from '../lib/datasets.js';
import {run, TTL} from '../lib/sources.js';
import {hasDb, cacheGet, cachePut, putRow} from '../lib/db.js';
import {canView, send} from '../lib/auth.js';
import crypto from 'node:crypto';
import {answerFor, dataMeta} from '../lib/daily.js';

// DATA_SOURCE=live calls the platforms with tokens. Otherwise (the default) the page reads
// the daily data that the Claude scheduled task saves in data/.
const LIVE = process.env.DATA_SOURCE === 'live';

// GET /api/ds            -> list of datasets and the filters each one uses
// GET /api/ds?id=x&p={}  -> the platform's answer for dataset x with those filters
export default async function handler(req, res) {
  if (!canView(req)) return send(res, 401, {error: 'locked'});
  const id = req.query.id;
  if (!id) {
    const list = Object.fromEntries(Object.entries(DATASETS).map(([k, d]) => [k, {kind: d.kind, path: d.path, vars: varsOf(d)}]));
    if (!LIVE) list.__snapshot = {kind: 'meta', asOf: dataMeta().asOf || null, at: dataMeta().at || null};
    return send(res, 200, list);
  }
  const def = DATASETS[id];
  if (!def || def.kind !== 'call') return send(res, 404, {error: 'Unknown dataset'});
  let params = {};
  try { params = JSON.parse(req.query.p || '{}'); } catch (e) { return send(res, 400, {error: 'Bad filters'}); }
  if (!LIVE) {
    try {
      const args = fill(def, params);
      const answer = answerFor(id, params);
      if (!answer) return send(res, 404, {error: 'Not in the daily data'});
      return send(res, 200, {answer, at: dataMeta().at || null, args});
    } catch (err) { return send(res, err.status || 500, {error: String(err.message || err)}); }
  }
  const fresh = req.query.fresh === '1';
  try {
    const args = fill(def, params);
    const key = id + ':' + crypto.createHash('sha1').update(JSON.stringify(args)).digest('hex');
    const ttl = (TTL[def.connector] || 15) * 60e3;
    let cached = null;
    if (hasDb()) { try { cached = await cacheGet(key); } catch (e) { cached = null; } }
    if (cached && !fresh && Date.now() - Date.parse(cached.at) < ttl) return send(res, 200, {answer: cached.body, at: cached.at, args});
    try {
      const answer = await run(def, args);
      if (hasDb()) { try { await cachePut(key, answer); } catch (e) { /* cache is optional */ } }
      if (hasDb() && /^chatgpt(_launch)?$/.test(id)) { try { await keepGptHistory(answer); } catch (e) { /* history is best effort */ } }
      return send(res, 200, {answer, at: new Date().toISOString(), args});
    } catch (err) {
      if (cached) return send(res, 200, {answer: cached.body, at: cached.at, args, stale: String(err.message || err)});
      throw err;
    }
  } catch (err) {
    return send(res, err.status || 500, {error: String(err.message || err)});
  }
}

// Windsor's free plan only reaches 30 days back, so every finished day is kept in Supabase
// (data/rysn/chatgpt_daily), the same history the Claude routine used to keep.
const SHORT = {'RYSN Body Renewal Duo': 'duo', 'Midlife skin needs more than moisture': 'moisture', 'The sleeveless top can come back': 'sleeveless'};
async function keepGptHistory(answer) {
  const today = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Los_Angeles'}).format(new Date());
  const saved = new Date().toISOString().slice(0, 10);
  for (const r of (answer && answer.data) || []) {
    if (!r.date || !r.ad || r.date >= today) continue;
    const slug = SHORT[r.ad] || String(r.ad).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
    await putRow('data/rysn/chatgpt_daily', r.date + '_' + slug, {ad: r.ad, date: r.date, spend: Number(r.spend || 0), impressions: Number(r.impressions || 0), clicks: Number(r.clicks || 0), conversions: Number(r.conversions || 0), saved_at: saved});
  }
}
