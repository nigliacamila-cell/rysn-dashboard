import {listRows, getRow, putRow, deleteRow, hasDb} from '../lib/db.js';
import {canView, canEdit, send} from '../lib/auth.js';
import crypto from 'node:crypto';
import {gptHistory} from '../lib/snapshot.js';

// Rows people save on the page (classifications, costs, concepts, changes...).
// GET  /api/store?path=data/rysn/costs          -> rows
// POST /api/store {op: set|update|delete|add, path, data}   (needs the edit password)
const ok = (p) => /^data\/rysn\/[a-z_]+(\/[A-Za-z0-9_.~:@+-]{1,120})?$/.test(p || '');
const split = (p) => { const parts = p.split('/'); return parts.length === 4 ? [parts.slice(0, 3).join('/'), parts[3]] : [p, null]; };
const merge = (a, b) => {
  const out = Object.assign({}, a);
  Object.entries(b || {}).forEach(([k, v]) => {
    if (v && typeof v === 'object' && v.__delete__) delete out[k];
    else if (v && typeof v === 'object' && !Array.isArray(v) && out[k] && typeof out[k] === 'object' && !Array.isArray(out[k])) out[k] = merge(out[k], v);
    else out[k] = v;
  });
  return out;
};

export default async function handler(req, res) {
  if (!hasDb()) return send(res, 500, {error: 'Supabase is not set up yet'});
  try {
    if (req.method === 'GET') {
      if (!canView(req)) return send(res, 401, {error: 'locked'});
      const [coll] = split(req.query.path || '');
      if (!ok(coll)) return send(res, 400, {error: 'Bad path'});
      let rows = await listRows(coll);
      // ChatGPT days saved by the daily update are added to the ones already in Supabase.
      if (coll === 'data/rysn/chatgpt_daily') {
        const have = new Set(rows.map((r) => r.date + '|' + r.ad));
        rows = rows.concat(gptHistory().filter((r) => !have.has(r.date + '|' + r.ad)).map((r) => Object.assign({id: r.date + '_' + r.ad}, r)));
      }
      return send(res, 200, {rows});
    }
    if (req.method !== 'POST') return send(res, 405, {error: 'Method'});
    if (!canEdit(req)) return send(res, 403, {error: 'Only editors can save'});
    const {op, path, data} = req.body || {};
    if (!ok(path)) return send(res, 400, {error: 'Bad path'});
    let [coll, id] = split(path);
    if (op === 'add') { if (id) return send(res, 400, {error: 'add takes a collection'}); id = crypto.randomUUID().slice(0, 20); await putRow(coll, id, data || {}); return send(res, 200, {id}); }
    if (!id) return send(res, 400, {error: 'Needs a document'});
    if (op === 'set') await putRow(coll, id, data || {});
    else if (op === 'update') await putRow(coll, id, merge((await getRow(coll, id)) || {}, data));
    else if (op === 'delete') await deleteRow(coll, id);
    else return send(res, 400, {error: 'Bad op'});
    return send(res, 200, {id});
  } catch (err) {
    return send(res, err.status || 500, {error: String(err.message || err)});
  }
}
