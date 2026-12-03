import { NextResponse } from 'next/server';
import { verifyAdminSession, adminAudit } from '../../../../lib/admin-auth';
import { hasEncryptionKey } from '../../../../lib/secret-box';
import { listApps, createApp } from '../../../../lib/chat/meta-apps';

export const dynamic = 'force-dynamic';

function validate(b, { requireSecret }) {
  const name = String(b.name || '').trim();
  if (name.length < 1 || name.length > 100) return 'name_invalid';
  const secret = String(b.app_secret || '').trim();
  if (secret && !/^[a-f0-9]{16,64}$/i.test(secret)) return 'app_secret_invalid';
  if (requireSecret && !secret) return 'app_secret_invalid';
  const token = String(b.verify_token || '').trim();
  if (token && (token.length < 6 || token.length > 200 || /\s/.test(token))) return 'verify_token_invalid';
  const appId = String(b.app_id || '').trim();
  if (appId && !/^\d{5,32}$/.test(appId)) return 'app_id_invalid';
  return null;
}

export async function GET() {
  if (!(await verifyAdminSession())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  return NextResponse.json(await listApps());
}

export async function POST(request) {
  if (!(await verifyAdminSession())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!hasEncryptionKey()) return NextResponse.json({ error: 'missing_encryption_key' }, { status: 500 });
  const b = await request.json().catch(() => ({}));
  const err = validate(b, { requireSecret: true });
  if (err) return NextResponse.json({ error: err }, { status: 400 });
  const id = await createApp({ name: b.name, app_id: b.app_id, app_secret: b.app_secret, verify_token: b.verify_token });
  await adminAudit(request, 'meta_app.created', null, { id, name: b.name });
  return NextResponse.json({ id }, { status: 201 });
}
