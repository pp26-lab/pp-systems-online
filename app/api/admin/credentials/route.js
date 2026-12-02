import { NextResponse } from 'next/server';
import { verifyAdminSession, verifyCurrentPassword, adminLoginStatus, setAdminCredentials, adminAudit } from '../../../../lib/admin-auth';

export const dynamic = 'force-dynamic';

// The current back-office username (never the password), for the settings screen.
export async function GET() {
  if (!(await verifyAdminSession())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { username, usingBootstrap } = await adminLoginStatus();
  return NextResponse.json({ username, usingBootstrap });
}

// Change the username and/or password. The current password must be given to confirm, so a
// borrowed open session can't silently change the login.
export async function PUT(request) {
  if (!(await verifyAdminSession())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const b = await request.json().catch(() => ({}));
  const current = String(b.current_password || '');
  const username = String(b.username || '').trim();
  const newPassword = String(b.new_password || '');

  if (!(await verifyCurrentPassword(current))) {
    return NextResponse.json({ error: 'wrong_current' }, { status: 403 });
  }
  if (username.length < 3 || username.length > 32 || /\s/.test(username)) {
    return NextResponse.json({ error: 'username_invalid' }, { status: 400 });
  }
  if (newPassword.length < 8 || newPassword.length > 200) {
    return NextResponse.json({ error: 'password_invalid' }, { status: 400 });
  }

  await setAdminCredentials(username, newPassword);
  await adminAudit(request, 'admin.credentials_changed', null, { username });
  return NextResponse.json({ success: true });
}
