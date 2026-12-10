// The daily snapshot: every morning a Claude scheduled task reads the platforms with
// Camila's Claude connectors and saves each answer in snapshot/data. The page then reads
// those files, so Vercel needs no platform tokens.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {varsOf} from './datasets.js';

export const DIR = path.join(process.cwd(), 'snapshot');

// The pixel's filter holds the current second, so it is matched by the period's days instead.
const SWAP = {pixel_start: 'since', pixel_end: 'until'};
export function snapKey(id, def, params) {
  const vals = varsOf(def).map((v) => [SWAP[v] || v, params[SWAP[v] || v] ?? null]);
  return id + '-' + crypto.createHash('sha1').update(JSON.stringify(vals)).digest('hex').slice(0, 12);
}
const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };
export const readSnap = (key) => readJson(path.join(DIR, 'data', key + '.json'));
export const snapMeta = () => readJson(path.join(DIR, 'meta.json')) || {};
export const gptHistory = () => readJson(path.join(DIR, 'chatgpt_daily.json')) || [];

/* The same period math as the page (public/page/app.js), for the views the task saves. */
const ptOffsetH = (s) => (/PDT/.test(new Date(s + 'T20:00:00Z').toLocaleString('en-US', {timeZone: 'America/Los_Angeles', timeZoneName: 'short'})) ? 7 : 8);
const ptMidnightUnix = (s) => Math.floor(Date.parse(s + 'T00:00:00Z') / 1000) + ptOffsetH(s) * 3600;
export const addDays = (s, n) => new Date(Date.parse(s + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const diffDays = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
function range(mode, a) {
  const y = +a.slice(0, 4), m = +a.slice(5, 7);
  if (mode === 'day') return [a, a];
  if (mode === 'week') { const dow = (new Date(a + 'T00:00:00Z').getUTCDay() + 6) % 7; const s = addDays(a, -dow); return [s, addDays(s, 6)]; }
  if (mode === 'month') return [a.slice(0, 8) + '01', new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10)];
  return [y + '-01-01', y + '-12-31'];
}
function prevAnchor(mode, a) {
  if (mode === 'day') return addDays(a, -1);
  if (mode === 'week') return addDays(a, -7);
  if (mode === 'month') { const y = +a.slice(0, 4), m = +a.slice(5, 7); return new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 10); }
  return (+a.slice(0, 4) - 1) + '-01-01';
}
// asOf is the last finished day (Pacific). The page uses it as "today".
export function paramsFor(mode, asOf) {
  let [s, e] = range(mode, asOf);
  if (e > asOf) e = asOf;
  const [s0] = range(mode, prevAnchor(mode, asOf));
  const ps = s0, pe = addDays(s0, diffDays(s, e));
  const floor = addDays(asOf, -28);
  const clamp = (a, b) => { const f = a < floor ? floor : a; return [f, b < f ? f : b]; };
  const [gf, gt] = clamp(s, e), [gpf, gpt] = clamp(ps, pe);
  const end = ptMidnightUnix(addDays(e, 1)) - 1;
  return {since: s, until: e, prev_since: ps, prev_until: pe,
    pixel_start: String(Math.max(ptMidnightUnix(s), end - Math.floor(27.9 * 86400))), pixel_end: String(end),
    gpt_from: gf, gpt_to: gt, gpt_prev_from: gpf, gpt_prev_to: gpt,
    ig_since: String(ptMidnightUnix(s)), ig_until: String(end), l_until: asOf,
    gpt_l_from: floor > '2026-11-18' ? floor : '2026-11-18', gpt_l_to: asOf};
}
