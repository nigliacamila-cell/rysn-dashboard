import {DATASETS, fill, varsOf} from '../lib/datasets.js';
import {run, TTL} from '../lib/sources.js';
import {hasDb, cacheGet, cachePut} from '../lib/db.js';
import {canView, send} from '../lib/auth.js';
import crypto from 'node:crypto';

// GET /api/ds            -> list of datasets and the filters each one uses
// GET /api/ds?id=x&p={}  -> the platform's answer for dataset x with those filters
export default async function handler(req, res) {
  if (!canView(req)) return send(res, 401, {error: 'locked'});
  const id = req.query.id;
  if (!id) return send(res, 200, Object.fromEntries(Object.entries(DATASETS).map(([k, d]) => [k, {kind: d.kind, path: d.path, vars: varsOf(d)}])));
  const def = DATASETS[id];
  if (!def || def.kind !== 'call') return send(res, 404, {error: 'Unknown dataset'});
  let params = {};
  try { params = JSON.parse(req.query.p || '{}'); } catch (e) { return send(res, 400, {error: 'Bad filters'}); }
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
      return send(res, 200, {answer, at: new Date().toISOString(), args});
    } catch (err) {
      if (cached) return send(res, 200, {answer: cached.body, at: cached.at, args, stale: String(err.message || err)});
      throw err;
    }
  } catch (err) {
    return send(res, err.status || 500, {error: String(err.message || err)});
  }
}
