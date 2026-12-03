import { NextResponse } from 'next/server';
import { verifyAdminSession } from '../../../../lib/admin-auth';
import { hasEncryptionKey } from '../../../../lib/secret-box';
import { waGateway, gatewayConfigured } from '../../../../lib/chat/waweb';
import { configStatus } from '../../../../lib/platform-config';
import { allAppSecrets, allVerifyTokens } from '../../../../lib/chat/meta-apps';

export const dynamic = 'force-dynamic';

// Tells the back office whether the server is ready for chat (secrets present), without revealing them.
export async function GET(request) {
  if (!(await verifyAdminSession())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const cfg = await configStatus();
  // The webhook lives on the shops' site, never on the back-office host.
  const reqOrigin = new URL(request.url).origin;
  const onAdminHost = process.env.ADMIN_HOST && new URL(request.url).hostname === process.env.ADMIN_HOST.toLowerCase();
  const origin = (cfg.public_base_url || (onAdminHost ? 'https://ppsystems-shop.com' : reqOrigin)).replace(/\/$/, '');

  // Is the WhatsApp-by-scan gateway (pm2 pp-wa) configured and running?
  let gateway = gatewayConfigured() ? 'down' : 'not_configured';
  if (gateway === 'down') {
    try { await waGateway.health(); gateway = 'up'; } catch { /* stays down */ }
  }
  // Ready when ANY web app (or the old single config / env) supplies a secret and a token.
  // allAppSecrets/allVerifyTokens already fold in the legacy config and the server env.
  const [secrets, tokens] = await Promise.all([allAppSecrets(), allVerifyTokens()]);

  return NextResponse.json({
    webhook_url: `${origin}/api/channels/meta/webhook`,
    public_base_url: cfg.public_base_url,
    // true when at least one web app (or the old single config / server env) has it.
    app_secret: secrets.length > 0,
    verify_token: tokens.length > 0,
    app_secret_source: cfg.app_secret,   // 'saved' | 'env' | 'missing'
    verify_token_source: cfg.verify_token,
    encryption_key: hasEncryptionKey(),
    graph_version: cfg.graph_version,
    wa_gateway: gateway,
  });
}
