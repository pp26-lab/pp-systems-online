'use client';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Card, Pill, Button, Modal, Field, inputCls, CopyCode, EmptyState, Toast, licenseHealth, machinesFull, daysLeft } from '../../../components/admin/kit';

const PLANS = [
  { value: 'starter', label: 'Starter', machines: 1 },
  { value: 'business', label: 'Business', machines: 3 },
  { value: 'enterprise', label: 'Enterprise', machines: 99 },
];
const FILTERS = [
  { key: '', label: 'ทั้งหมด' },
  { key: 'active', label: 'ใช้งานได้' },
  { key: 'soon', label: 'ใกล้หมดอายุ' },
  { key: 'expired', label: 'หมดอายุ / ระงับ' },
  { key: 'full', label: 'เครื่องเต็ม' },
];
const EMPTY = { customer_name: '', customer_email: '', customer_phone: '', plan: 'starter', max_machines: '', expires_at: '', notes: '' };

function fmtDate(v) { return v ? new Date(v).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' }) : 'ไม่มีกำหนด'; }
function isoDate(v) { return v ? new Date(v).toISOString().slice(0, 10) : ''; }
// Add whole months to a date, keeping it on/after today.
function addMonths(base, months) {
  const d = new Date(base && new Date(base) > new Date() ? base : Date.now());
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}

function LicensesInner() {
  const params = useSearchParams();
  const [licenses, setLicenses] = useState(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState(params.get('f') || '');
  const [edit, setEdit] = useState(null); // license being edited, or 'new'
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [created, setCreated] = useState(null); // newly created license (to copy the key)
  const [confirmDel, setConfirmDel] = useState(false);
  const [toast, setToast] = useState(null);

  async function load() {
    try {
      const d = await fetch('/api/admin/licenses').then(r => r.json());
      setLicenses(Array.isArray(d) ? d : []);
      return Array.isArray(d) ? d : [];
    } catch { setLicenses([]); return []; }
  }
  useEffect(() => { load(); }, []);

  // Deep link from the dashboard: ?open=<id> opens that license.
  useEffect(() => {
    const id = params.get('open');
    if (id && licenses) {
      const l = licenses.find(x => String(x.id) === String(id));
      if (l) openEdit(l);
    }
  }, [licenses]); // eslint-disable-line

  function flash(text, ok = true) { setToast({ text, ok }); setTimeout(() => setToast(null), 2500); }

  function openNew() { setEdit('new'); setForm(EMPTY); setErr(''); setConfirmDel(false); }
  function openEdit(l) {
    setEdit(l);
    setForm({
      customer_name: l.customer_name || '', customer_email: l.customer_email || '', customer_phone: l.customer_phone || '',
      plan: l.plan || 'starter', max_machines: l.max_machines ?? '', expires_at: isoDate(l.expires_at), notes: l.notes || '',
      status: l.status || 'active',
    });
    setErr(''); setConfirmDel(false);
  }
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  async function save() {
    setBusy(true); setErr('');
    try {
      if (edit === 'new') {
        const body = { ...form };
        if (!body.max_machines) delete body.max_machines;
        if (!body.expires_at) delete body.expires_at;
        const res = await fetch('/api/admin/licenses', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const d = await res.json();
        if (!res.ok) { setErr(d.error || 'สร้างไม่สำเร็จ'); return; }
        setCreated(d); setEdit(null); load();
      } else {
        const body = {
          id: edit.id, customer_name: form.customer_name.trim(), customer_email: form.customer_email.trim(),
          customer_phone: form.customer_phone.trim(), plan: form.plan, notes: form.notes,
          max_machines: form.max_machines === '' ? null : parseInt(form.max_machines), status: form.status,
          expires_at: form.expires_at || null,
        };
        const res = await fetch('/api/admin/licenses', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const d = await res.json().catch(() => ({}));
        if (!res.ok) { setErr(d.error || 'บันทึกไม่สำเร็จ'); return; }
        setEdit(null); await load(); flash('บันทึกแล้ว');
      }
    } catch { setErr('ติดต่อเซิร์ฟเวอร์ไม่ได้'); } finally { setBusy(false); }
  }

  async function removeLicense() {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/licenses?id=${edit.id}`, { method: 'DELETE' });
      if (!res.ok) { setErr('ลบไม่สำเร็จ'); return; }
      setEdit(null); await load(); flash('ลบ License แล้ว');
    } finally { setBusy(false); setConfirmDel(false); }
  }

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (licenses || []).filter(l => {
      if (filter) {
        const h = licenseHealth(l).key;
        if (filter === 'expired') { if (!['expired', 'revoked', 'suspended'].includes(h)) return false; }
        else if (filter === 'full') { if (!machinesFull(l)) return false; }
        else if (h !== filter) return false;
      }
      if (!q) return true;
      return [l.customer_name, l.license_key, l.customer_phone, l.customer_email].some(v => v && String(v).toLowerCase().includes(q));
    });
  }, [licenses, search, filter]);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink">License</h1>
          <p className="text-slate-500">ออก ต่ออายุ และจัดการ License ของลูกค้า</p>
        </div>
        <Button onClick={openNew}>＋ ออก License ใหม่</Button>
      </header>

      <div className="flex flex-col sm:flex-row gap-3">
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="ค้นหาชื่อลูกค้า, รหัส License หรือเบอร์โทร" className={`${inputCls} sm:max-w-sm`} />
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-1 px-1">
          {FILTERS.map(f => (
            <button key={f.key} onClick={() => setFilter(f.key)}
              className={`shrink-0 px-3 min-h-9 rounded-full text-sm font-semibold border transition-colors ${filter === f.key ? 'border-primary bg-gold-soft text-primary-dark' : 'border-line text-slate-600 hover:border-primary/40'}`}>
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <Card pad={false}>
        {licenses === null ? (
          <div className="p-5 space-y-2">{[0, 1, 2, 3].map(i => <div key={i} className="h-14 rounded-xl bg-canvas animate-pulse" />)}</div>
        ) : visible.length === 0 ? (
          <EmptyState title={search || filter ? 'ไม่พบ License' : 'ยังไม่มี License'} text={search || filter ? 'ลองคำค้นหรือตัวกรองอื่น' : 'กด “ออก License ใหม่” เพื่อสร้างอันแรก'}
            action={!search && !filter && <Button onClick={openNew}>＋ ออก License ใหม่</Button>} />
        ) : (
          <>
            {/* Desktop table */}
            <table className="hidden md:table w-full text-sm">
              <thead>
                <tr className="text-left text-slate-500 border-b border-line">
                  <th className="px-5 py-3 font-semibold">ลูกค้า</th>
                  <th className="px-3 py-3 font-semibold">แผน</th>
                  <th className="px-3 py-3 font-semibold text-center">เครื่อง</th>
                  <th className="px-3 py-3 font-semibold">วันหมดอายุ</th>
                  <th className="px-5 py-3 font-semibold text-right">สถานะ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {visible.map(l => {
                  const h = licenseHealth(l); const full = machinesFull(l);
                  return (
                    <tr key={l.id} onClick={() => openEdit(l)} className="cursor-pointer hover:bg-canvas/60">
                      <td className="px-5 py-3">
                        <p className="font-semibold text-ink">{l.customer_name || '—'}</p>
                        <CopyCode value={l.license_key} className="mt-0.5" />
                      </td>
                      <td className="px-3 py-3"><Pill tone="navy">{l.plan}</Pill></td>
                      <td className="px-3 py-3 text-center num">
                        <span className={full ? 'font-bold text-warning' : 'text-ink'}>{l.active_machines || 0}</span>
                        <span className="text-slate-400"> / {l.max_machines}</span>
                      </td>
                      <td className="px-3 py-3 num text-slate-600">{fmtDate(l.expires_at)}</td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-2">
                          {full && <Pill tone="slate">เครื่องเต็ม</Pill>}
                          <Pill tone={h.tone}>{h.label}</Pill>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Mobile cards */}
            <ul className="md:hidden divide-y divide-line">
              {visible.map(l => {
                const h = licenseHealth(l); const full = machinesFull(l);
                return (
                  <li key={l.id}>
                    <button onClick={() => openEdit(l)} className="w-full text-left px-4 py-3 hover:bg-canvas/60">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold text-ink">{l.customer_name || '—'}</p>
                        <Pill tone={h.tone}>{h.label}</Pill>
                      </div>
                      <CopyCode value={l.license_key} className="mt-0.5" />
                      <div className="mt-1.5 flex items-center gap-3 text-xs text-slate-500">
                        <Pill tone="navy">{l.plan}</Pill>
                        <span className={`num ${full ? 'text-warning font-semibold' : ''}`}>เครื่อง {l.active_machines || 0}/{l.max_machines}</span>
                        <span className="num">{fmtDate(l.expires_at)}</span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Card>

      {/* Edit / new modal */}
      <Modal open={!!edit} onClose={() => setEdit(null)} size="lg"
        title={edit === 'new' ? 'ออก License ใหม่' : 'แก้ไข License'}
        note={edit && edit !== 'new' ? edit.license_key : undefined}
        footer={edit && (
          <div className="flex w-full items-center justify-between gap-2">
            {edit !== 'new'
              ? (confirmDel
                ? <span className="flex items-center gap-2 text-sm text-danger">
                    ลบถาวร? <Button size="sm" tone="dangerSolid" onClick={removeLicense} disabled={busy}>ยืนยันลบ</Button>
                    <Button size="sm" tone="ghost" onClick={() => setConfirmDel(false)}>ไม่</Button>
                  </span>
                : <button onClick={() => setConfirmDel(true)} className="text-sm font-semibold text-danger hover:underline">ลบ License</button>)
              : <span />}
            <div className="flex gap-2">
              <Button tone="outline" onClick={() => setEdit(null)}>ยกเลิก</Button>
              <Button onClick={save} disabled={busy || !form.customer_name.trim()}>{busy ? 'กำลังบันทึก…' : edit === 'new' ? 'สร้าง License' : 'บันทึก'}</Button>
            </div>
          </div>
        )}>
        {edit && (
          <div className="space-y-4">
            {edit !== 'new' && (
              <div className="flex flex-wrap items-center gap-2">
                <Pill tone={licenseHealth(edit).tone}>{licenseHealth(edit).label}</Pill>
                <span className="text-sm text-slate-500 num">เครื่องที่ล็อกอิน {edit.active_machines || 0} / {form.max_machines || edit.max_machines}</span>
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="ชื่อลูกค้า"><input value={form.customer_name} onChange={set('customer_name')} className={inputCls} /></Field>
              <Field label="เบอร์โทร"><input value={form.customer_phone} onChange={set('customer_phone')} inputMode="tel" className={inputCls} /></Field>
            </div>
            <Field label="อีเมล (ไม่บังคับ)"><input value={form.customer_email} onChange={set('customer_email')} className={inputCls} /></Field>

            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="แผน">
                <select value={form.plan} onChange={e => {
                  const p = PLANS.find(x => x.value === e.target.value);
                  setForm(f => ({ ...f, plan: e.target.value, max_machines: f.max_machines === '' ? '' : f.max_machines }));
                  // suggest the plan's machine count only when the field is empty
                  if (form.max_machines === '' && p) setForm(f => ({ ...f, plan: e.target.value, max_machines: p.machines }));
                }} className={inputCls}>
                  {PLANS.map(p => <option key={p.value} value={p.value}>{p.label} ({p.machines} เครื่อง)</option>)}
                </select>
              </Field>
              <Field label="จำนวนเครื่องที่ล็อกอินได้" hint="เพิ่มตัวเลขนี้เพื่อให้ลูกค้าเพิ่มเครื่องได้">
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setForm(f => ({ ...f, max_machines: Math.max(1, (parseInt(f.max_machines) || 1) - 1) }))} className="w-11 h-11 rounded-xl border border-line text-lg font-bold hover:bg-canvas">−</button>
                  <input type="number" min="1" value={form.max_machines} onChange={set('max_machines')} placeholder="เช่น 3" className={`${inputCls} text-center font-bold num`} />
                  <button type="button" onClick={() => setForm(f => ({ ...f, max_machines: (parseInt(f.max_machines) || 0) + 1 }))} className="w-11 h-11 rounded-xl border border-line text-lg font-bold hover:bg-canvas">＋</button>
                </div>
              </Field>
            </div>

            <Field label="วันหมดอายุ" hint="เว้นว่าง = ไม่มีวันหมดอายุ">
              <input type="date" value={form.expires_at} onChange={set('expires_at')} className={inputCls} />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[['+1 เดือน', 1], ['+3 เดือน', 3], ['+6 เดือน', 6], ['+1 ปี', 12]].map(([lbl, m]) => (
                  <button key={m} type="button" onClick={() => setForm(f => ({ ...f, expires_at: addMonths(edit !== 'new' ? edit.expires_at : f.expires_at, m) }))}
                    className="px-3 min-h-9 rounded-lg border border-line text-sm font-semibold text-primary hover:border-primary/50 hover:bg-gold-soft">
                    {lbl}
                  </button>
                ))}
                <button type="button" onClick={() => setForm(f => ({ ...f, expires_at: '' }))} className="px-3 min-h-9 rounded-lg text-sm font-semibold text-slate-500 hover:text-ink">ไม่มีกำหนด</button>
              </div>
            </Field>

            {edit !== 'new' && (
              <Field label="สถานะ">
                <div className="flex gap-2">
                  {[['active', 'ใช้งานได้', 'success'], ['suspended', 'ระงับชั่วคราว', 'slate'], ['revoked', 'ยกเลิก', 'danger']].map(([v, lbl, tone]) => (
                    <button key={v} type="button" onClick={() => setForm(f => ({ ...f, status: v }))}
                      className={`flex-1 min-h-11 rounded-xl text-sm font-semibold border transition-colors ${form.status === v ? (tone === 'danger' ? 'border-danger bg-[#FBE4E4] text-[#A12626]' : tone === 'slate' ? 'border-slate-400 bg-slate-100 text-slate-700' : 'border-success bg-[#E4F3EC] text-[#0B6B49]') : 'border-line text-slate-500 hover:border-slate-300'}`}>
                      {lbl}
                    </button>
                  ))}
                </div>
              </Field>
            )}

            <Field label="โน้ต (ลูกค้าไม่เห็น)"><textarea rows={2} value={form.notes} onChange={set('notes')} className={inputCls} /></Field>

            {err && <p role="alert" className="text-sm font-semibold text-danger">{err}</p>}
          </div>
        )}
      </Modal>

      {/* Created key */}
      <Modal open={!!created} onClose={() => setCreated(null)} size="sm" title="ออก License สำเร็จ"
        footer={<Button onClick={() => setCreated(null)}>เสร็จ</Button>}>
        <p className="text-sm text-slate-600 mb-2">ส่งรหัสนี้ให้ลูกค้าเพื่อเข้าใช้งาน:</p>
        <div className="rounded-xl bg-canvas border border-line p-4 text-center">
          <CopyCode value={created?.license_key || ''} className="!text-base font-bold justify-center" />
        </div>
        <p className="mt-2 text-xs text-slate-500">แตะที่รหัสเพื่อคัดลอก</p>
      </Modal>

      <Toast msg={toast} />
    </div>
  );
}

export default function AdminLicenses() {
  return <Suspense fallback={<div className="text-slate-500">กำลังโหลด…</div>}><LicensesInner /></Suspense>;
}
