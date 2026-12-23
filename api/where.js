import content from '../lib/where.js';
import {canView, send} from '../lib/auth.js';

// GET /api/where -> the text of "Where we're at" (needs the view password when there is one)
export default async function handler(req, res) {
  if (req.method !== 'GET') return send(res, 405, {error: 'Method'});
  if (!canView(req)) return send(res, 401, {error: 'locked'});
  return send(res, 200, content);
}
