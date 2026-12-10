// Builds supabase/seed.sql from the data copied out of the Claude artifact.
import fs from 'node:fs';
import {part1} from './part1.mjs'; import {part2} from './part2.mjs'; import {part3} from './part3.mjs'; import {part4} from './part4.mjs';
const all = Object.assign({}, part1, part2, part3, part4);
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
let sql = '-- Data copied from the Claude artifact. Paste in Supabase SQL Editor after schema.sql.\n';
for (const [coll, rows] of Object.entries(all)) for (const [id, data] of Object.entries(rows))
  sql += `insert into store (coll, id, data) values (${q('data/rysn/' + coll)}, ${q(id)}, ${q(JSON.stringify(data))}::jsonb) on conflict (coll, id) do update set data = excluded.data;\n`;
fs.writeFileSync(new URL('../seed.sql', import.meta.url), sql);
console.log(Object.entries(all).map(([k, v]) => k + ':' + Object.keys(v).length).join(' '));
