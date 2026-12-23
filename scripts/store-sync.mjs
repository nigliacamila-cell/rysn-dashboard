// Bridge between the repo and Supabase for Claude's scheduled tasks (their sessions can't reach Supabase).
//   node scripts/store-sync.mjs export          -> store/snapshot/<coll>.json (rows the tasks read)
//   node scripts/store-sync.mjs import <files>  -> upsert store/write/<coll>/<id>.json into Supabase
// Runs in GitHub Actions with SUPABASE_URL and SUPABASE_SERVICE_KEY.
import fs from 'node:fs';
import path from 'node:path';

const base = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '') + '/rest/v1';
const key = (process.env.SUPABASE_SERVICE_KEY || '').trim();
if (!key || !process.env.SUPABASE_URL) { console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_KEY'); process.exit(1); }
const headers = (extra) => Object.assign({apikey: key, 'Content-Type': 'application/json'}, key.startsWith('eyJ') ? {Authorization: 'Bearer ' + key} : {}, extra || {});
const okColl = (c) => /^[a-z_]+$/.test(c);
const okId = (i) => /^[A-Za-z0-9_.~:@+-]{1,120}$/.test(i);

async function req(p, init) {
  const r = await fetch(base + p, init);
  if (!r.ok) throw new Error('Supabase ' + r.status + ': ' + (await r.text()).slice(0, 300));
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}

async function exportAll() {
  const rows = await req('/store?select=coll,id,data&coll=like.data%2Frysn%2F*&order=coll,id&limit=10000', {headers: headers()});
  const by = {};
  // Feedback answers stay in Supabase: they are private and git history is forever.
  rows.filter((r) => r.coll !== 'data/rysn/feedback').forEach((r) => { const c = r.coll.split('/')[2]; (by[c] = by[c] || []).push(Object.assign({}, r.data, {id: r.id})); });
  const dir = 'store/snapshot';
  fs.mkdirSync(dir, {recursive: true});
  fs.readdirSync(dir).filter((f) => f.endsWith('.json')).forEach((f) => { if (!by[f.slice(0, -5)]) fs.unlinkSync(path.join(dir, f)); });
  Object.entries(by).forEach(([c, list]) => fs.writeFileSync(path.join(dir, c + '.json'), JSON.stringify(list, null, 1) + '\n'));
  console.log('Exported', rows.length, 'rows in', Object.keys(by).length, 'collections');
}

async function importFiles(files) {
  let n = 0;
  for (const f of files) {
    const m = f.replace(/\\/g, '/').match(/^store\/write\/([^/]+)\/([^/]+)\.json$/);
    if (!m || !fs.existsSync(f)) continue;
    const [, coll, id] = m;
    if (!okColl(coll) || !okId(id)) { console.error('Skipped bad name', f); continue; }
    const data = JSON.parse(fs.readFileSync(f, 'utf8'));
    delete data.id;
    await req('/store?on_conflict=coll,id', {method: 'POST', headers: headers({Prefer: 'resolution=merge-duplicates'}), body: JSON.stringify([{coll: 'data/rysn/' + coll, id, data, updated_at: new Date().toISOString()}])});
    console.log('Saved', coll + '/' + id); n++;
  }
  console.log('Imported', n, 'documents');
}

const [cmd, ...rest] = process.argv.slice(2);
if (cmd === 'export') await exportAll();
else if (cmd === 'import') await importFiles(rest);
else { console.error('Use: export | import <files>'); process.exit(1); }
