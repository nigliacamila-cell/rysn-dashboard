// Supabase through its REST API: rows saved on the page, and a cache of platform answers.
const base = () => process.env.SUPABASE_URL.trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '') + '/rest/v1';
// New Supabase keys (sb_secret_...) go only in apikey; old JWT keys (eyJ...) also go as Bearer.
const key = () => process.env.SUPABASE_SERVICE_KEY.trim();
const headers = (extra) => Object.assign({apikey: key(), 'Content-Type': 'application/json'}, key().startsWith('eyJ') ? {Authorization: 'Bearer ' + key()} : {}, extra || {});
export const hasDb = () => !!(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_KEY);

async function req(path, init) {
  const r = await fetch(base() + path, init);
  if (!r.ok) throw Object.assign(new Error('Supabase: ' + (await r.text()).slice(0, 200)), {status: 502});
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}
const q = encodeURIComponent;

export async function listRows(coll) {
  const rows = await req(`/store?coll=eq.${q(coll)}&select=id,data&order=id`, {headers: headers()});
  return rows.map((r) => Object.assign({}, r.data, {id: r.id}));
}
export async function getRow(coll, id) {
  const rows = await req(`/store?coll=eq.${q(coll)}&id=eq.${q(id)}&select=data`, {headers: headers()});
  return rows[0] ? rows[0].data : null;
}
export async function putRow(coll, id, data) {
  await req('/store?on_conflict=coll,id', {method: 'POST', headers: headers({Prefer: 'resolution=merge-duplicates'}), body: JSON.stringify([{coll, id, data, updated_at: new Date().toISOString()}])});
}
export async function deleteRow(coll, id) {
  await req(`/store?coll=eq.${q(coll)}&id=eq.${q(id)}`, {method: 'DELETE', headers: headers()});
}

export async function cacheGet(key) {
  const rows = await req(`/cache?key=eq.${q(key)}&select=body,at`, {headers: headers()});
  return rows[0] || null;
}
export async function cachePut(key, body) {
  await req('/cache?on_conflict=key', {method: 'POST', headers: headers({Prefer: 'resolution=merge-duplicates'}), body: JSON.stringify([{key, body, at: new Date().toISOString()}])});
}
