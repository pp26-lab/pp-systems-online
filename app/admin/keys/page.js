'use client';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Card, Button, Modal, Field, inputCls, CopyCode, EmptyState, Toast } from '../../../components/admin/kit';

function KeysInner() {
  const searchParams = useSearchParams();
  const filterShopId = searchParams.get('shop_id');
  const [keys, setKeys] = useState(null);
  const [shops, setShops] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ shop_id: filterShopId || '', name: '' });
  const [created, setCreated] = useState(null);
  const [confirmId, setConfirmId] = useState(null);
  const [toast, setToast] = useState(null);

  async function load() {
    const q = filterShopId ? `?shop_id=${filterShopId}` : '';
    const [k, s] = await Promise.all([
      fetch('/api/admin/keys' + q).then(r => r.json()).catch(() => []),
      fetch('/api/admin/shops').then(r => r.json()).catch(() => []),
    ]);
    setKeys(Array.isArray(k) ? k : []);
    setShops(Array.isArray(s) ? s : []);
  }
  useEffect(() => { load(); }, [filterShopId]);

  async function createKey(e) {
    e.preventDefault();
    const res = await fetch('/api/admin/keys', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    if (res.ok) {
      const data = await res.json();
      setCreated(data); setForm({ shop_id: filterShopId || '', name: '' }); setShowForm(false); load();
    }
  }

  async function deleteKey(id) {
    await fetch(`/api/admin/keys?id=${id}`, { method: 'DELETE' });
    setConfirmId(null); load();
    setToast({ text: 'ลบ API key แล้ว' }); setTimeout(() => setToast(null), 2500);
  }

  const filteredShop = filterShopId && shops.find(s => String(s.id) === String(filterShopId));

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink">API Key</h1>
          <p className="text-slate-500">{filteredShop ? `เฉพาะร้าน ${filteredShop.shop_name}` : 'รหัสให้บอทหรือระบบภายนอกเชื่อมกับร้าน'}</p>
        </div>
        <Button onClick={() => setShowForm(true)}>＋ สร้าง API Key</Button>
      </header>

      <Card pad={false}>
        {keys === null ? (
          <div className="p-5 space-y-2">{[0, 1, 2].map(i => <div key={i} className="h-14 rounded-xl bg-canvas animate-pulse" />)}</div>
        ) : keys.length === 0 ? (
          <EmptyState title="ยังไม่มี API Key" text="สร้างได้เมื่อต้องการให้บอทหรือระบบอื่นเชื่อมกับร้าน" action={<Button onClick={() => setShowForm(true)}>＋ สร้าง API Key</Button>} />
        ) : (
          <>
            <table className="hidden md:table w-full text-sm">
              <thead>
                <tr className="text-left text-slate-500 border-b border-line">
                  <th className="px-5 py-3 font-semibold">ร้าน</th>
                  <th className="px-3 py-3 font-semibold">ชื่อ</th>
                  <th className="px-3 py-3 font-semibold">รหัส (ย่อ)</th>
                  <th className="px-3 py-3 font-semibold">ใช้ล่าสุด</th>
                  <th className="px-5 py-3 font-semibold text-right"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {keys.map(k => (
                  <tr key={k.id} className="hover:bg-canvas/60">
                    <td className="px-5 py-3 font-semibold text-ink">{k.shop_name}</td>
                    <td className="px-3 py-3 text-slate-600">{k.name || '—'}</td>
                    <td className="px-3 py-3 font-mono text-xs text-slate-500">{k.key_preview}</td>
                    <td className="px-3 py-3 num text-slate-500">{k.last_used_at ? new Date(k.last_used_at).toLocaleDateString('th-TH') : 'ยังไม่เคยใช้'}</td>
                    <td className="px-5 py-3 text-right">
                      {confirmId === k.id
                        ? <span className="inline-flex gap-1.5"><Button size="sm" tone="dangerSolid" onClick={() => deleteKey(k.id)}>ลบ</Button><Button size="sm" tone="ghost" onClick={() => setConfirmId(null)}>ไม่</Button></span>
                        : <button onClick={() => setConfirmId(k.id)} className="text-sm font-semibold text-danger hover:underline">ลบ</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <ul className="md:hidden divide-y divide-line">
              {keys.map(k => (
                <li key={k.id} className="px-4 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-ink">{k.shop_name}</p>
                    {confirmId === k.id
                      ? <span className="inline-flex gap-1.5"><Button size="sm" tone="dangerSolid" onClick={() => deleteKey(k.id)}>ลบ</Button><Button size="sm" tone="ghost" onClick={() => setConfirmId(null)}>ไม่</Button></span>
                      : <button onClick={() => setConfirmId(k.id)} className="text-sm font-semibold text-danger">ลบ</button>}
                  </div>
                  <p className="text-sm text-slate-600">{k.name || '—'}</p>
                  <p className="font-mono text-xs text-slate-500 mt-0.5">{k.key_preview}</p>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <Modal open={showForm} onClose={() => setShowForm(false)} size="sm" title="สร้าง API Key"
        footer={<><Button tone="outline" onClick={() => setShowForm(false)}>ยกเลิก</Button><Button onClick={createKey} disabled={!form.shop_id}>สร้าง</Button></>}>
        <div className="space-y-4">
          <Field label="ร้าน">
            <select value={form.shop_id} onChange={e => setForm({ ...form, shop_id: e.target.value })} className={inputCls}>
              <option value="">— เลือกร้าน —</option>
              {shops.map(s => <option key={s.id} value={s.id}>{s.shop_name}</option>)}
            </select>
          </Field>
          <Field label="ชื่อ (ไม่บังคับ)" hint="เช่น Line Bot, ระบบสต็อก"><input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className={inputCls} /></Field>
        </div>
      </Modal>

      <Modal open={!!created} onClose={() => setCreated(null)} size="sm" title="สร้าง API Key สำเร็จ"
        note="เก็บรหัสนี้ไว้ จะไม่แสดงอีก" footer={<Button onClick={() => setCreated(null)}>เสร็จ</Button>}>
        <div className="rounded-xl bg-[#FDF0DC] border border-[#E9C74A] p-4">
          <CopyCode value={created?.key || ''} className="!text-sm break-all" />
        </div>
        <p className="mt-2 text-xs text-slate-500">แตะที่รหัสเพื่อคัดลอก</p>
      </Modal>

      <Toast msg={toast} />
    </div>
  );
}

export default function AdminKeys() {
  return <Suspense fallback={<div className="text-slate-500">กำลังโหลด…</div>}><KeysInner /></Suspense>;
}
