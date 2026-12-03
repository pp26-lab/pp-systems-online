'use client';
import { useEffect, useState } from 'react';
import { Card, Pill, Button, Modal, Field, inputCls, CopyCode, EmptyState, Toast } from '../../../components/admin/kit';

// Platform chat settings: the shared webhook URL + domain, the Facebook ("web") apps (each
// with its own App Secret and Verify Token), and the back-office login.

const ERR = {
  name_invalid: 'ใส่ชื่อแอป (1–100 ตัว)',
  app_secret_invalid: 'App Secret ไม่ถูกต้อง (ชุดตัวอักษร a-f และตัวเลข 16–64 ตัว)',
  verify_token_invalid: 'Verify Token ต้องยาว 6 ตัวขึ้นไป และห้ามมีช่องว่าง',
  app_id_invalid: 'App ID ต้องเป็นตัวเลข',
  url_invalid: 'URL ต้องขึ้นต้นด้วย https:// เช่น https://ppsystems-shop.com',
  missing_encryption_key: 'เซิร์ฟเวอร์ยังไม่ได้ตั้ง CHANNEL_ENC_KEY',
  failed: 'บันทึกไม่สำเร็จ ลองใหม่',
  wrong_current: 'รหัสผ่านปัจจุบันไม่ถูกต้อง',
  username_invalid: 'ชื่อผู้ใช้ต้องยาว 3–32 ตัว และห้ามมีช่องว่าง',
  password_invalid: 'รหัสผ่านใหม่ต้องยาวอย่างน้อย 8 ตัว',
  mismatch: 'รหัสผ่านใหม่ทั้งสองช่องไม่ตรงกัน',
};
const SUBS = 'messages, messaging_postbacks, message_deliveries, message_reads, message_echoes';

function suggestToken() {
  const a = new Uint8Array(16);
  crypto.getRandomValues(a);
  return 'pp-' + Array.from(a, b => b.toString(16).padStart(2, '0')).join('');
}

export default function AdminSettings() {
  const [setup, setSetup] = useState(null);
  const [apps, setApps] = useState(null);
  const [baseUrl, setBaseUrl] = useState('');
  const [baseBusy, setBaseBusy] = useState(false);
  const [toast, setToast] = useState(null);

  // app add/edit modal
  const [edit, setEdit] = useState(null); // 'new' | app object
  const [aform, setAform] = useState({ name: '', app_id: '', app_secret: '', verify_token: '' });
  const [aErr, setAErr] = useState('');
  const [aBusy, setABusy] = useState(false);
  const [delId, setDelId] = useState(null);

  // back-office login
  const [cred, setCred] = useState(null);
  const [curPw, setCurPw] = useState(''); const [newUser, setNewUser] = useState('');
  const [newPw, setNewPw] = useState(''); const [newPw2, setNewPw2] = useState('');
  const [credBusy, setCredBusy] = useState(false); const [credMsg, setCredMsg] = useState(null);

  const loadSetup = () => fetch('/api/admin/chat-setup').then(r => r.json()).then(d => { setSetup(d); setBaseUrl(d.public_base_url || ''); }).catch(() => {});
  const loadApps = () => fetch('/api/admin/meta-apps').then(r => r.json()).then(d => setApps(Array.isArray(d) ? d : [])).catch(() => setApps([]));
  const loadCred = () => fetch('/api/admin/credentials').then(r => r.json()).then(d => { setCred(d); if (d.username) setNewUser(d.username); }).catch(() => {});
  useEffect(() => { loadSetup(); loadApps(); loadCred(); }, []);

  function flash(text, ok = true) { setToast({ text, ok }); setTimeout(() => setToast(null), 2500); }

  async function saveBase() {
    setBaseBusy(true);
    try {
      const res = await fetch('/api/admin/meta-config', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ public_base_url: baseUrl }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) flash(ERR[d.error] || ERR.failed, false); else { flash('บันทึกโดเมนแล้ว'); loadSetup(); }
    } finally { setBaseBusy(false); }
  }

  function openNew() { setEdit('new'); setAform({ name: '', app_id: '', app_secret: '', verify_token: '' }); setAErr(''); setDelId(null); }
  function openEdit(a) { setEdit(a); setAform({ name: a.name || '', app_id: a.app_id || '', app_secret: '', verify_token: '' }); setAErr(''); setDelId(null); }

  async function saveApp() {
    setABusy(true); setAErr('');
    try {
      const isNew = edit === 'new';
      const body = { name: aform.name.trim(), app_id: aform.app_id.trim() };
      if (aform.app_secret.trim()) body.app_secret = aform.app_secret.trim();
      if (aform.verify_token.trim()) body.verify_token = aform.verify_token.trim();
      const res = await fetch(isNew ? '/api/admin/meta-apps' : `/api/admin/meta-apps/${edit.id}`, {
        method: isNew ? 'POST' : 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { setAErr(ERR[d.error] || ERR.failed); return; }
      setEdit(null); loadApps(); flash(isNew ? 'เพิ่มเว็บแอพแล้ว' : 'บันทึกแล้ว');
    } catch { setAErr(ERR.failed); } finally { setABusy(false); }
  }

  async function removeApp() {
    const res = await fetch(`/api/admin/meta-apps/${edit.id}`, { method: 'DELETE' });
    if (res.ok) { setEdit(null); loadApps(); flash('ลบเว็บแอพแล้ว'); } else flash(ERR.failed, false);
  }

  async function saveCred() {
    setCredMsg(null);
    if (newPw !== newPw2) { setCredMsg({ ok: false, text: ERR.mismatch }); return; }
    setCredBusy(true);
    try {
      const res = await fetch('/api/admin/credentials', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ current_password: curPw, username: newUser.trim(), new_password: newPw }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { setCredMsg({ ok: false, text: ERR[d.error] || ERR.failed }); return; }
      setCredMsg({ ok: true, text: 'เปลี่ยนเรียบร้อย ครั้งต่อไปเข้าด้วยยูสเซอร์และรหัสใหม่' });
      setCurPw(''); setNewPw(''); setNewPw2(''); loadCred();
    } catch { setCredMsg({ ok: false, text: ERR.failed }); } finally { setCredBusy(false); }
  }

  if (!setup) return <p className="text-slate-500">กำลังโหลด…</p>;
  const appsReady = (apps || []).some(a => a.has_secret && a.has_token);

  return (
    <div className="space-y-6 max-w-3xl">
      <header>
        <h1 className="text-2xl font-extrabold text-ink">ตั้งค่า</h1>
        <p className="text-slate-500">เว็บแอพ Facebook, โดเมน และรหัสเข้าหลังบ้าน</p>
      </header>

      {/* readiness */}
      <Card title="ความพร้อมระบบ">
        <ul className="space-y-2 text-sm">
          <Ready ok={setup.encryption_key} label="กุญแจเข้ารหัส (CHANNEL_ENC_KEY)" good="พร้อม" bad="ยังไม่ได้ตั้งที่เซิร์ฟเวอร์" />
          <Ready ok={appsReady} label="เว็บแอพ Facebook" good={`พร้อม ${apps?.length} แอป`} bad="ยังไม่มีแอปที่ตั้งครบ" />
        </ul>
        <div className="mt-4 pt-4 border-t border-line">
          <p className="text-sm font-semibold text-ink mb-1.5">Callback URL (ใช้ร่วมกันทุกแอป)</p>
          <div className="flex items-center gap-2 rounded-xl bg-canvas border border-line px-3 py-2.5">
            <code className="flex-1 text-xs break-all select-all">{setup.webhook_url}</code>
            <button onClick={() => { navigator.clipboard?.writeText(setup.webhook_url); flash('คัดลอกแล้ว'); }} className="text-sm font-semibold text-primary hover:underline shrink-0">คัดลอก</button>
          </div>
          <p className="mt-2 text-xs text-slate-500">ใส่ค่านี้ในทุกแอปที่ Messenger → Webhooks และติ๊ก Subscription Fields: <span className="font-mono">{SUBS}</span></p>
        </div>
        <div className="mt-4">
          <Field label="โดเมนหลักของร้าน (Public Base URL)" hint="ใช้สร้าง Callback URL ด้านบน ปกติคือ https://ppsystems-shop.com">
            <div className="flex gap-2">
              <input value={baseUrl} onChange={e => setBaseUrl(e.target.value)} placeholder="https://ppsystems-shop.com" className={`${inputCls} font-mono text-sm`} />
              <Button tone="outline" onClick={saveBase} disabled={baseBusy}>บันทึก</Button>
            </div>
          </Field>
        </div>
      </Card>

      {/* web apps */}
      <Card title="เว็บแอพ Facebook" note="เพิ่มได้หลายแอป แล้วเลือกตอนเชื่อมเพจว่าเพจไหนใช้แอปไหน" pad={false}
        action={<div className="pr-5 pt-1"><Button size="sm" onClick={openNew}>＋ เพิ่มเว็บแอพ</Button></div>}>
        {apps === null ? (
          <div className="p-5 space-y-2">{[0, 1].map(i => <div key={i} className="h-14 rounded-xl bg-canvas animate-pulse" />)}</div>
        ) : apps.length === 0 ? (
          <EmptyState title="ยังไม่มีเว็บแอพ" text="เพิ่มแอป Facebook อันแรกเพื่อเริ่มเชื่อมเพจ Messenger" action={<Button onClick={openNew}>＋ เพิ่มเว็บแอพ</Button>} />
        ) : (
          <ul className="divide-y divide-line">
            {apps.map(a => (
              <li key={a.id}>
                <button onClick={() => openEdit(a)} className="w-full text-left flex items-center gap-3 px-5 py-3.5 hover:bg-canvas/60">
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-ink">{a.name || 'ไม่มีชื่อ'}</p>
                    <p className="text-xs text-slate-500">{a.app_id ? `App ID ${a.app_id}` : 'ยังไม่ได้ใส่ App ID'}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Pill tone={a.has_secret ? 'success' : 'danger'}>{a.has_secret ? 'มี App Secret' : 'ไม่มี Secret'}</Pill>
                    <Pill tone={a.has_token ? 'success' : 'warning'}>{a.has_token ? 'มี Verify Token' : 'ไม่มี Token'}</Pill>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* back-office login */}
      <Card title="ยูสเซอร์และรหัสผ่านเข้าหลังบ้าน"
        note={cred?.usingBootstrap ? 'ตอนนี้ยังใช้รหัสจากเซิร์ฟเวอร์ (env) ตั้งใหม่ได้ที่นี่' : undefined}>
        {!cred?.usingBootstrap && <p className="-mt-2 mb-4 text-sm text-slate-500">ยูสเซอร์ปัจจุบัน: <b className="text-ink">{cred?.username || '—'}</b></p>}
        <div className="space-y-4 max-w-md">
          <Field label="รหัสผ่านปัจจุบัน (เพื่อยืนยัน)"><input type="password" value={curPw} onChange={e => setCurPw(e.target.value)} autoComplete="current-password" className={inputCls} /></Field>
          <Field label="ยูสเซอร์ใหม่"><input type="text" value={newUser} onChange={e => setNewUser(e.target.value)} autoComplete="off" placeholder="เช่น ppadmin" className={inputCls} /></Field>
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="รหัสผ่านใหม่"><input type="password" value={newPw} onChange={e => setNewPw(e.target.value)} autoComplete="new-password" placeholder="อย่างน้อย 8 ตัว" className={inputCls} /></Field>
            <Field label="ยืนยันรหัสผ่านใหม่"><input type="password" value={newPw2} onChange={e => setNewPw2(e.target.value)} autoComplete="new-password" className={inputCls} /></Field>
          </div>
          {credMsg && <p className={`text-sm font-semibold ${credMsg.ok ? 'text-success' : 'text-danger'}`}>{credMsg.text}</p>}
          <Button onClick={saveCred} disabled={credBusy || !curPw || !newUser.trim() || !newPw}>{credBusy ? 'กำลังเปลี่ยน…' : 'เปลี่ยนยูสเซอร์และรหัสผ่าน'}</Button>
        </div>
      </Card>

      {/* app modal */}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit === 'new' ? 'เพิ่มเว็บแอพ' : 'แก้ไขเว็บแอพ'}
        footer={edit && (
          <div className="flex w-full items-center justify-between gap-2">
            {edit !== 'new'
              ? (delId
                ? <span className="flex items-center gap-2 text-sm text-danger">ลบแอปนี้? <Button size="sm" tone="dangerSolid" onClick={removeApp}>ยืนยันลบ</Button><Button size="sm" tone="ghost" onClick={() => setDelId(null)}>ไม่</Button></span>
                : <button onClick={() => setDelId(edit.id)} className="text-sm font-semibold text-danger hover:underline">ลบเว็บแอพ</button>)
              : <span />}
            <div className="flex gap-2"><Button tone="outline" onClick={() => setEdit(null)}>ยกเลิก</Button><Button onClick={saveApp} disabled={aBusy || !aform.name.trim()}>{aBusy ? 'กำลังบันทึก…' : edit === 'new' ? 'เพิ่ม' : 'บันทึก'}</Button></div>
          </div>
        )}>
        {edit && (
          <div className="space-y-4">
            <Field label="ชื่อแอป (ให้คุณจำได้)"><input value={aform.name} onChange={e => setAform(f => ({ ...f, name: e.target.value }))} placeholder="เช่น แอปหลัก, แอปร้านเสื้อ" className={inputCls} /></Field>
            <Field label="App ID (ไม่บังคับ)" hint="ตัวเลขของแอป ดูใน Facebook App → Settings → Basic"><input value={aform.app_id} onChange={e => setAform(f => ({ ...f, app_id: e.target.value }))} inputMode="numeric" className={`${inputCls} font-mono`} /></Field>
            <Field label="App Secret" hint="Facebook App → Settings → Basic → App Secret (กด Show) เก็บแบบเข้ารหัส ไม่แสดงกลับ">
              <input value={aform.app_secret} onChange={e => setAform(f => ({ ...f, app_secret: e.target.value }))} autoComplete="off"
                placeholder={edit !== 'new' && edit.has_secret ? 'ตั้งไว้แล้ว — ใส่ค่าใหม่เพื่อเปลี่ยน' : 'วาง App Secret'} className={`${inputCls} font-mono text-sm`} />
            </Field>
            <Field label="Verify Token" hint="รหัสที่คุณตั้งเอง ต้องกรอกให้ตรงกันตอนตั้ง Webhook ของแอปนี้">
              <div className="flex gap-2">
                <input value={aform.verify_token} onChange={e => setAform(f => ({ ...f, verify_token: e.target.value }))} autoComplete="off"
                  placeholder={edit !== 'new' && edit.has_token ? 'ตั้งไว้แล้ว — ใส่ค่าใหม่เพื่อเปลี่ยน' : 'ตั้งเองหรือกดสุ่ม'} className={`${inputCls} font-mono text-sm`} />
                <Button tone="outline" onClick={() => setAform(f => ({ ...f, verify_token: suggestToken() }))}>สุ่มให้</Button>
              </div>
            </Field>
            <p className="text-xs text-slate-500">Callback URL ของทุกแอปใช้ค่าเดียวกัน: <span className="font-mono break-all">{setup.webhook_url}</span></p>
            {aErr && <p role="alert" className="text-sm font-semibold text-danger">{aErr}</p>}
          </div>
        )}
      </Modal>

      <Toast msg={toast} />
    </div>
  );
}

function Ready({ ok, label, good, bad }) {
  return (
    <li className="flex items-center gap-2">
      <span className={`w-2 h-2 rounded-full ${ok ? 'bg-success' : 'bg-danger'}`} />
      <span className="text-ink">{label}</span>
      <span className={`ml-auto text-xs font-semibold ${ok ? 'text-success' : 'text-danger'}`}>{ok ? good : bad}</span>
    </li>
  );
}
