'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Card, Button, inputCls, CopyCode, EmptyState } from '../../../components/admin/kit';

export default function AdminShops() {
  const [shops, setShops] = useState(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetch('/api/admin/shops').then(r => r.json()).then(d => setShops(Array.isArray(d) ? d : [])).catch(() => setShops([]));
  }, []);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (shops || []).filter(s => !q || [s.shop_name, s.license_key].some(v => v && String(v).toLowerCase().includes(q)));
  }, [shops, search]);

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-extrabold text-ink">ร้านค้า</h1>
        <p className="text-slate-500">ร้านที่เปิดใช้งานด้วย License ของคุณ</p>
      </header>

      <input value={search} onChange={e => setSearch(e.target.value)} placeholder="ค้นหาชื่อร้านหรือรหัส License" className={`${inputCls} sm:max-w-sm`} />

      <Card pad={false}>
        {shops === null ? (
          <div className="p-5 space-y-2">{[0, 1, 2, 3].map(i => <div key={i} className="h-14 rounded-xl bg-canvas animate-pulse" />)}</div>
        ) : visible.length === 0 ? (
          <EmptyState title={search ? 'ไม่พบร้านค้า' : 'ยังไม่มีร้านค้า'} text={search ? 'ลองคำค้นอื่น' : 'ร้านจะปรากฏที่นี่เมื่อลูกค้าเปิดใช้งานด้วย License'} />
        ) : (
          <>
            <table className="hidden md:table w-full text-sm">
              <thead>
                <tr className="text-left text-slate-500 border-b border-line">
                  <th className="px-5 py-3 font-semibold">ร้าน</th>
                  <th className="px-3 py-3 font-semibold text-center">สินค้า</th>
                  <th className="px-3 py-3 font-semibold text-center">ออเดอร์</th>
                  <th className="px-3 py-3 font-semibold text-center">API</th>
                  <th className="px-3 py-3 font-semibold">เปิดเมื่อ</th>
                  <th className="px-5 py-3 font-semibold text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {visible.map(s => (
                  <tr key={s.id} className="hover:bg-canvas/60">
                    <td className="px-5 py-3">
                      <p className="font-semibold text-ink">{s.shop_name}</p>
                      <CopyCode value={s.license_key} className="mt-0.5" />
                    </td>
                    <td className="px-3 py-3 text-center num">{s.product_count}</td>
                    <td className="px-3 py-3 text-center num">{s.order_count}</td>
                    <td className="px-3 py-3 text-center num">{s.key_count}</td>
                    <td className="px-3 py-3 num text-slate-600">{new Date(s.created_at).toLocaleDateString('th-TH')}</td>
                    <td className="px-5 py-3 text-right">
                      <Link href={`/admin/shops/${s.id}`} className="text-sm font-semibold text-primary hover:underline">จัดการร้าน</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <ul className="md:hidden divide-y divide-line">
              {visible.map(s => (
                <li key={s.id}>
                  <Link href={`/admin/shops/${s.id}`} className="block px-4 py-3 hover:bg-canvas/60">
                    <p className="font-semibold text-ink">{s.shop_name}</p>
                    <CopyCode value={s.license_key} className="mt-0.5" />
                    <div className="mt-1.5 flex gap-4 text-xs text-slate-500 num">
                      <span>สินค้า {s.product_count}</span><span>ออเดอร์ {s.order_count}</span><span>API {s.key_count}</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>
    </div>
  );
}
