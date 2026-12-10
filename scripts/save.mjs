// Step 2 of the daily update. Moves each answer saved in snapshot/tmp into snapshot/data,
// keeps ChatGPT's finished days (Windsor only reaches 30 days back) and writes snapshot/meta.json.
import fs from 'node:fs';
import path from 'node:path';
import {DIR} from '../lib/snapshot.js';

const {asOf, modes, todo} = JSON.parse(fs.readFileSync(path.join(DIR, 'tmp', 'todo.json'), 'utf8'));
const at = new Date().toISOString();
const ok = [], missing = [];
fs.mkdirSync(path.join(DIR, 'data'), {recursive: true});
const histFile = path.join(DIR, 'chatgpt_daily.json');
const hist = new Map((fs.existsSync(histFile) ? JSON.parse(fs.readFileSync(histFile, 'utf8')) : []).map((r) => [r.date + '|' + r.ad, r]));

for (const t of todo) {
  let answer;
  try { answer = JSON.parse(fs.readFileSync(path.join(process.cwd(), t.out), 'utf8')); }
  catch (e) { missing.push(t.id + (fs.existsSync(t.out) ? ' (not valid JSON)' : '')); continue; }
  if (typeof answer === 'string') { try { answer = JSON.parse(answer); } catch (e) { /* keep text */ } }
  fs.writeFileSync(path.join(DIR, 'data', t.key + '.json'), JSON.stringify({id: t.id, asOf, at, args: t.args, answer}));
  ok.push(t.id);
  if (/^chatgpt(_launch)?$/.test(t.id)) {
    for (const r of (answer && answer.data) || []) {
      if (!r.date || !r.ad || r.date > asOf) continue;
      hist.set(r.date + '|' + r.ad, {ad: r.ad, date: r.date, spend: Number(r.spend || 0), impressions: Number(r.impressions || 0), clicks: Number(r.clicks || 0), conversions: Number(r.conversions || 0), saved_at: at.slice(0, 10)});
    }
  }
}
fs.writeFileSync(histFile, JSON.stringify([...hist.values()].sort((a, b) => (a.date + a.ad).localeCompare(b.date + b.ad))));
const prev = fs.existsSync(path.join(DIR, 'meta.json')) ? JSON.parse(fs.readFileSync(path.join(DIR, 'meta.json'), 'utf8')) : {};
fs.writeFileSync(path.join(DIR, 'meta.json'), JSON.stringify({asOf: ok.length ? asOf : prev.asOf, at: ok.length ? at : prev.at, modes, saved: ok.length, missing}, null, 1));
fs.rmSync(path.join(DIR, 'tmp'), {recursive: true, force: true});
console.log(`Saved ${ok.length} of ${todo.length}.` + (missing.length ? ' Missing: ' + missing.join(', ') : ''));
