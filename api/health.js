// GET /api/health: says which settings Vercel has (yes/no only, never the values)
// and whether Supabase answers. No password needed; it shows no data.
import {hasDb} from '../lib/db.js';
import {send} from '../lib/auth.js';
import {dataMeta} from '../lib/daily.js';

export default async function handler(req, res) {
  const has = (k) => !!process.env[k];
  const out = {settings: {SUPABASE_URL: has('SUPABASE_URL'), SUPABASE_SERVICE_KEY: has('SUPABASE_SERVICE_KEY'), EDIT_KEY: has('EDIT_KEY'), VIEW_KEY: has('VIEW_KEY')}, dataThrough: dataMeta().asOf || 'none yet', lastRun: dataMeta().lastRun || null, keyType: (process.env.SUPABASE_SERVICE_KEY || '').trim().startsWith('eyJ') ? 'jwt' : (process.env.SUPABASE_SERVICE_KEY || '').trim().split('_').slice(0, 2).join('_') || 'none'};
  if (hasDb()) {
    try {
      const url = process.env.SUPABASE_URL.trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
      const key = process.env.SUPABASE_SERVICE_KEY.trim();
      const r = await fetch(url + '/rest/v1/store?select=coll&limit=1', {headers: Object.assign({apikey: key}, key.startsWith('eyJ') ? {Authorization: 'Bearer ' + key} : {})});
      out.supabase = r.ok ? 'ok' : 'error ' + r.status + ': ' + (await r.text()).slice(0, 200);
    } catch (e) { out.supabase = 'error: ' + String(e.message || e).slice(0, 200); }
  } else out.supabase = 'missing settings';
  return send(res, 200, out);
}
