# Daily data update (Claude scheduled task, 1:05 AM Pacific)

The dashboard reads `data/*.json`: one row per day for every platform. This task adds the last
finished days with Camila's Claude connectors (Meta, Windsor.ai, Klaviyo, Shopify) and pushes to
`main`; Vercel then publishes it. The site rebuilds any period (Day, Week, Month, Year, Custom,
comparisons, breakdowns) from these daily rows. Nothing here needs platform tokens.

1. `git fetch origin main && git checkout main && git pull origin main`
2. `node scripts/plan.mjs` (daily) — or, only when asked for the one-time history,
   `node scripts/plan.mjs backfill 2026-09-01`.
3. For every call listed, use that connector tool with exactly those arguments (Meta calls may add
   the required client fields such as client_conversation_id). Then save the answer, unchanged and
   complete, as JSON in the file shown:
   - If the tool says the result was too large and was saved to a file, copy that file:
     `cp "<that path>" <file shown>` (do not read or retype it).
   - Otherwise write the answer as it came (Write tool).
   - Meta `pagination.next_cursor` (or `next_cursor` on ig media): fetch the next page with the same
     arguments plus `cursor`, and save it next to the first as `tmp/N-family.p2.json`, `.p3.json`, ...
   - Windsor: if `status` is not `done`, call again with the same arguments until it is.
   - If a call fails, skip it and go on.
4. `node scripts/ingest.mjs` (it says how many were saved and which failed)
5. `git add data && git commit -m "Daily data" && git push origin main` (retry up to 4 times on network errors)
6. Finish with one line in Spanish: how many were saved and which failed.
