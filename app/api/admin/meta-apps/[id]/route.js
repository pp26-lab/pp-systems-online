import { NextResponse } from 'next/server';
import { verifyAdminSession, adminAudit } from '../../../../../lib/admin-auth';
import { hasEncryptionKey } from '../../../../../lib/secret-box';
import { updateApp, deleteApp } from '../../../../../lib/chat/meta-apps';
import { query } from '../../../../../lib/db';

export const dynamic = 'force-dynamic';

export async function PUT(request, { params }) {
  if (!(await verifyAdminSession())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (!hasEncryptionKey()) return NextResponse.json({ error: 'missing_encryption_key' }, { status: 500 });
  const b = await request.json().catch(() => ({}));

  if (b.name !== undefined && (String(b.name).trim().length < 1 || String(b.name).length > 100)) return NextResponse.json({ error: 'name_invalid' }, { status: 400 });
  const secret = b.app_secret === undefined ? '' : String(b.app_secret).trim();
  if (secret && !/^[a-f0-9]{16,64}$/i.test(secret)) return NextResponse.json({ error: 'app_secret_invalid' }, { status: 400 });
  const token = b.verify_token === undefined ? '' : String(b.verify_token).trim();
  if (token && (token.length < 6 || token.length > 200 || /\s/.test(token))) return NextResponse.json({ error: 'verify_token_invalid' }, { status: 400 });
  if (b.app_id !== undefined && String(b.app_id).trim() && !/^\d{5,32}$/.test(String(b.app_id).trim())) return NextResponse.json({ error: 'app_id_invalid' }, { status: 400 });

  const ok = await updateApp(params.id, b);
  if (!ok) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  await adminAudit(request, 'meta_app.updated', null, { id: Number(params.id) });
  return NextResponse.json({ success: true });
}

export async function DELETE(request, { params }) {
  if (!(await verifyAdminSession())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  // Pages still linked to this app are left in place (the webhook accepts any app), but we
  // detach them so the owner can re-pick an app.
  await query('UPDATE chat_channels SET meta_app_id = NULL WHERE meta_app_id = ?', [params.id]);
  await deleteApp(params.id);
  await adminAudit(request, 'meta_app.deleted', null, { id: Number(params.id) });
  return NextResponse.json({ success: true });
}
