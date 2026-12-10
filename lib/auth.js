// VIEW_KEY (optional): a password to open the dashboard. EDIT_KEY: a password to save changes.
export function canView(req) {
  const k = process.env.VIEW_KEY;
  const e = process.env.EDIT_KEY;
  return !k || req.headers['x-view-key'] === k || (!!e && req.headers['x-edit-key'] === e);
}
export function canEdit(req) {
  const k = process.env.EDIT_KEY;
  return !!k && req.headers['x-edit-key'] === k;
}
export function send(res, status, body) {
  res.status(status).setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}
