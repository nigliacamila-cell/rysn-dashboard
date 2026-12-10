# Claude's scheduled tasks and the dashboard's saved rows

Claude's cloud sessions can't reach Supabase, so the scheduled tasks (weekly summary, monthly organic
read) go through the repo. GitHub Actions (`.github/workflows/store-sync.yml`) does the Supabase part.

- **Read**: `store/snapshot/<collection>.json` is a copy of every row saved on the site
  (concepts, changes, classifications, costs, manual_metrics, weekly, organic_posts...). Refreshed every 3 hours.
- **Write**: put a document in `store/write/<collection>/<id>.json` (plain JSON object, no `id` field),
  commit and push to `main`. The action saves it in Supabase as `data/rysn/<collection>/<id>`
  (same as `op: set` on the site) and the page shows it on the next load. No redeploy needed.
- Needs the GitHub repository secret `SUPABASE_SERVICE_KEY`.
- Changes only under `store/` or `.github/` don't redeploy Vercel (`ignoreCommand` in vercel.json).
