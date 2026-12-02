import crypto from 'crypto';
import { cookies } from 'next/headers';
import { query, queryOne } from './db';
import { safeEqual } from './secret-box';

const ADMIN_COOKIE = 'pp_admin';

// Back-office login: a username and password the owner sets in the back office, stored in the
// database (the password as a one-way scrypt hash, never in plain text). Until they set one,
// the ADMIN_PASSWORD from the server environment still works as a bootstrap so no one is locked
// out. Once a password is saved here, the environment one no longer works.

function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(String(password), salt, 32);
  return `scrypt:${salt.toString('hex')}:${key.toString('hex')}`;
}

function verifyPasswordHash(password, stored) {
  try {
    const [algo, saltHex, hashHex] = String(stored).split(':');
    if (algo !== 'scrypt' || !saltHex || !hashHex) return false;
    const want = Buffer.from(hashHex, 'hex');
    const got = crypto.scryptSync(String(password), Buffer.from(saltHex, 'hex'), want.length);
    return got.length === want.length && crypto.timingSafeEqual(got, want);
  } catch {
    return false;
  }
}

// The saved username and password hash, read straight from the table (not cached, so a change
// takes effect at once).
async function adminCreds() {
  let rows = [];
  try {
    rows = await query("SELECT name, value_enc FROM platform_settings WHERE name IN ('admin_username', 'admin_password_hash')");
  } catch { rows = []; }
  const m = {};
  for (const r of rows) m[r.name] = r.value_enc || '';
  return { username: m.admin_username || '', hash: m.admin_password_hash || '' };
}

// Check a login. With saved credentials, both the username and the password must match. Before
// any are saved, the environment password alone is accepted (the username is ignored).
export async function verifyAdminLogin(username, password) {
  const { username: savedUser, hash } = await adminCreds();
  if (hash) {
    const u = String(username || '').trim().toLowerCase();
    const want = String(savedUser || '').trim().toLowerCase();
    const nameOk = u.length === want.length && safeEqual(u, want);
    const passOk = verifyPasswordHash(password, hash);
    return nameOk && passOk;
  }
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return false;
  return safeEqual(String(password || ''), expected);
}

// Check only the current password (for confirming before a change).
export async function verifyCurrentPassword(password) {
  const { hash } = await adminCreds();
  if (hash) return verifyPasswordHash(password, hash);
  const expected = process.env.ADMIN_PASSWORD;
  return !!expected && safeEqual(String(password || ''), expected);
}

// The current username and whether login is still on the environment bootstrap password.
export async function adminLoginStatus() {
  const { username, hash } = await adminCreds();
  return { username, usingBootstrap: !hash };
}

// Save a new username and password (password stored as a hash).
export async function setAdminCredentials(username, password) {
  const u = String(username || '').trim();
  const hash = hashPassword(password);
  await query(
    "INSERT INTO platform_settings (name, value_enc) VALUES ('admin_username', ?) ON DUPLICATE KEY UPDATE value_enc = VALUES(value_enc)",
    [u]
  );
  await query(
    "INSERT INTO platform_settings (name, value_enc) VALUES ('admin_password_hash', ?) ON DUPLICATE KEY UPDATE value_enc = VALUES(value_enc)",
    [hash]
  );
}

// Record a back-office action for later review.
export async function adminAudit(request, action, shopId = null, detail = '') {
  const ip = request?.headers?.get('x-forwarded-for')?.split(',')[0]?.trim() || '';
  await query('INSERT INTO admin_audit_log (shop_id, action, detail, ip) VALUES (?, ?, ?, ?)',
    [shopId, action, typeof detail === 'string' ? detail : JSON.stringify(detail), ip]).catch(() => {});
}

export async function createAdminSession() {
  const sessionId = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await query(
    'INSERT INTO admin_sessions (id, expires_at) VALUES (?, ?)',
    [sessionId, expiresAt]
  );
  return sessionId;
}

export async function verifyAdminSession() {
  const cookieStore = cookies();
  const sessionId = cookieStore.get(ADMIN_COOKIE)?.value;
  if (!sessionId) return false;
  const row = await queryOne(
    'SELECT id FROM admin_sessions WHERE id = ? AND expires_at > NOW()',
    [sessionId]
  );
  return !!row;
}

export function adminCookie(sessionId) {
  return {
    name: ADMIN_COOKIE,
    value: sessionId,
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60,
  };
}

export function clearAdminCookie() {
  return { name: ADMIN_COOKIE, value: '', maxAge: 0, path: '/' };
}

export async function deleteAdminSession(sessionId) {
  await query('DELETE FROM admin_sessions WHERE id = ?', [sessionId]);
}
