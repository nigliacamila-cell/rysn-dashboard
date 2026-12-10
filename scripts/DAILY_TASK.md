# Daily update (Claude scheduled task, 1:05 AM Pacific)

Reads Meta, Shopify, Klaviyo and Windsor with Camila's Claude connectors and saves the answers
in `snapshot/`. Pushing to `main` makes Vercel publish the new data. Data covers the last
finished Pacific day. The Month view of each month is saved; other views show "Not in the daily update".

1. `git checkout main && git pull origin main`
2. `node scripts/plan.mjs` prints each call: dataset, connector, tool, exact arguments, and the file for its answer.
3. For each call, use that connector tool with exactly those arguments, then write the tool's answer,
   unchanged and complete, as JSON into the file shown (Write tool). Do not summarize or reformat rows.
   - Windsor `get_data`: if the answer has a `status` other than `done`, call again with the same arguments until it is `done`.
   - Meta `ads_get_ig_media`: if the answer has `next_cursor`, fetch the next pages (same arguments plus `cursor`)
     and save one answer with all `ig_media` items together and no `next_cursor`.
   - If a call fails, skip it and go on.
4. `node scripts/save.mjs`
5. `git add snapshot && git commit -m "Daily data <asOf>" && git push origin main`
6. Reply with one line: how many were saved and which failed.
