import { query, queryOne } from '../db';
import { seal, open } from '../secret-box';
import { metaConfig } from '../platform-config';

// Several Facebook ("web") apps can be set up. The webhook accepts a signature or verify-token
// from ANY of them, plus the old single-app settings and the server env, so existing setups
// keep working. Secrets are stored encrypted (app_secret_enc, verify_token_enc) and never
// returned to the browser.

let cache = null;
let cacheAt = 0;
const TTL = 30 * 1000; // the webhook verifies every event; don't hit the DB each time

export function clearMetaAppsCache() { cache = null; cacheAt = 0; }

async function loadDecrypted() {
  if (cache && Date.now() - cacheAt < TTL) return cache;
  let rows = [];
  try { rows = await query('SELECT id, app_secret_enc, verify_token_enc FROM meta_apps'); } catch { rows = []; }
  const apps = rows.map(r => ({
    id: r.id,
    secret: safeOpen(r.app_secret_enc),
    token: safeOpen(r.verify_token_enc),
  }));
  cache = apps;
  cacheAt = Date.now();
  return apps;
}

function safeOpen(enc) {
  if (!enc) return '';
  try { return open(enc); } catch { return ''; }
}

// All app secrets to check a webhook signature against (apps + old single config + env), deduped.
export async function allAppSecrets() {
  const apps = await loadDecrypted();
  const cfg = await metaConfig();
  return [...new Set([...apps.map(a => a.secret), cfg.appSecret].filter(Boolean))];
}

// All verify tokens the webhook setup GET may present, deduped.
export async function allVerifyTokens() {
  const apps = await loadDecrypted();
  const cfg = await metaConfig();
  return [...new Set([...apps.map(a => a.token), cfg.verifyToken].filter(Boolean))];
}

// For the back office: the apps without their secrets.
export async function listApps() {
  let rows = [];
  try { rows = await query('SELECT id, name, app_id, app_secret_enc, verify_token_enc, created_at FROM meta_apps ORDER BY id'); } catch { rows = []; }
  return rows.map(r => ({
    id: r.id, name: r.name, app_id: r.app_id, created_at: r.created_at,
    has_secret: !!r.app_secret_enc, has_token: !!r.verify_token_enc,
  }));
}

export async function createApp({ name, app_id, app_secret, verify_token }) {
  const r = await query(
    'INSERT INTO meta_apps (name, app_id, app_secret_enc, verify_token_enc) VALUES (?, ?, ?, ?)',
    [String(name || '').trim().slice(0, 100), String(app_id || '').trim().slice(0, 64),
      app_secret ? seal(String(app_secret)) : null, verify_token ? seal(String(verify_token)) : null]
  );
  clearMetaAppsCache();
  return r.insertId;
}

// Only fields present in `fields` change. A secret/token of '' is left unchanged (so the UI can
// show "set already" and only overwrite when a new value is typed); null clears it.
export async function updateApp(id, fields) {
  const app = await queryOne('SELECT id FROM meta_apps WHERE id = ?', [id]);
  if (!app) return false;
  const sets = [], vals = [];
  if (fields.name !== undefined) { sets.push('name = ?'); vals.push(String(fields.name || '').trim().slice(0, 100)); }
  if (fields.app_id !== undefined) { sets.push('app_id = ?'); vals.push(String(fields.app_id || '').trim().slice(0, 64)); }
  if (fields.app_secret !== undefined && fields.app_secret !== '') { sets.push('app_secret_enc = ?'); vals.push(fields.app_secret === null ? null : seal(String(fields.app_secret))); }
  if (fields.verify_token !== undefined && fields.verify_token !== '') { sets.push('verify_token_enc = ?'); vals.push(fields.verify_token === null ? null : seal(String(fields.verify_token))); }
  if (!sets.length) return true;
  vals.push(id);
  await query(`UPDATE meta_apps SET ${sets.join(', ')} WHERE id = ?`, vals);
  clearMetaAppsCache();
  return true;
}

export async function deleteApp(id) {
  await query('DELETE FROM meta_apps WHERE id = ?', [id]);
  clearMetaAppsCache();
}
