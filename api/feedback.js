import {listRows, putRow, deleteRow, hasDb} from '../lib/db.js';
import {canView, canEdit, send} from '../lib/auth.js';
import crypto from 'node:crypto';

// Answers to the Feedback form.
// POST   /api/feedback {answers}  -> anyone who can open the dashboard can send answers
// GET    /api/feedback            -> only with the edit password
// DELETE /api/feedback?id=...     -> only with the edit password
const COLL = 'data/rysn/feedback';
const MAX_TEXT = 4000;

function clean(answers) {
  if (!answers || typeof answers !== 'object' || Array.isArray(answers)) return null;
  const out = {};
  for (const [k, v] of Object.entries(answers).slice(0, 60)) {
    if (!/^[a-z][a-z0-9_]{0,40}$/.test(k)) return null;
    const list = (Array.isArray(v) ? v.slice(0, 20) : [v]);
    if (!list.every((x) => typeof x === 'string')) return null;
    const vals = list.map((x) => x.trim().slice(0, MAX_TEXT)).filter(Boolean);
    if (vals.length) out[k] = Array.isArray(v) ? vals : vals[0];
  }
  return Object.keys(out).some((k) => k !== 'name') ? out : null;
}

export default async function handler(req, res) {
  if (!hasDb()) return send(res, 500, {error: 'Supabase is not set up yet'});
  try {
    if (req.method === 'POST') {
      if (!canView(req)) return send(res, 401, {error: 'locked'});
      const answers = clean((req.body || {}).answers);
      if (!answers) return send(res, 400, {error: 'No answers to save'});
      const now = new Date().toISOString();
      const id = now.slice(0, 10) + '-' + crypto.randomUUID().slice(0, 8);
      await putRow(COLL, id, {answers, sent_at: now});
      return send(res, 200, {id});
    }
    if (!canEdit(req)) return send(res, 403, {error: 'Only editors can read the answers'});
    if (req.method === 'GET') return send(res, 200, {rows: await listRows(COLL)});
    if (req.method === 'DELETE') {
      const id = String(req.query.id || '');
      if (!/^[0-9a-f-]{10,40}$/.test(id)) return send(res, 400, {error: 'Bad id'});
      await deleteRow(COLL, id);
      return send(res, 200, {id});
    }
    return send(res, 405, {error: 'Method'});
  } catch (err) {
    return send(res, err.status || 500, {error: String(err.message || err)});
  }
}
