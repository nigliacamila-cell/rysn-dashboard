// Step 1 of the daily update. Writes snapshot/tmp/todo.json: the list of connector calls
// to make, with their exact arguments and the file where each answer goes.
// Usage: node scripts/plan.mjs [asOf YYYY-MM-DD] [modes, default "month"]
import fs from 'node:fs';
import path from 'node:path';
import {DATASETS, fill} from '../lib/datasets.js';
import {DIR, snapKey, paramsFor} from '../lib/snapshot.js';

const ptToday = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Los_Angeles'}).format(new Date());
const yesterday = new Date(Date.parse(ptToday + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10);
const asOf = /^\d{4}-\d{2}-\d{2}$/.test(process.argv[2] || '') ? process.argv[2] : yesterday;
const modes = (process.argv[3] || 'month').split(',');
const CONNECTOR = {meta: 'Meta (Facebook MCP)', windsor: 'Windsor.ai', shopify: 'Shopify', klaviyo: 'Klaviyo'};

const todo = [], seen = new Set();
for (const mode of modes) {
  const params = paramsFor(mode, asOf);
  for (const [id, def] of Object.entries(DATASETS)) {
    if (def.kind !== 'call') continue;
    const key = snapKey(id, def, params);
    if (seen.has(key)) continue;
    seen.add(key);
    todo.push({n: todo.length + 1, id, connector: CONNECTOR[def.connector], tool: def.tool, args: fill(def, params), out: `snapshot/tmp/${key}.json`, key});
  }
}
fs.rmSync(path.join(DIR, 'tmp'), {recursive: true, force: true});
fs.mkdirSync(path.join(DIR, 'tmp'), {recursive: true});
fs.writeFileSync(path.join(DIR, 'tmp', 'todo.json'), JSON.stringify({asOf, modes, todo}, null, 1));
console.log(`asOf ${asOf}, ${todo.length} calls. List in snapshot/tmp/todo.json`);
for (const t of todo) console.log(`${t.n}. ${t.id} -> ${t.connector} ${t.tool} ${JSON.stringify(t.args)} => ${t.out}`);
