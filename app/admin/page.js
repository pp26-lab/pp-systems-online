'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Card, Pill, licenseHealth, machinesFull, daysLeft } from '../../components/admin/kit';

export default function AdminDashboard() {
  const [licenses, setLicenses] = useState(null);
  const [shops, setShops] = useState([]);
  const [keys, setKeys] = useState([]);

  useEffect(() => {
    fetch('/api/admin/licenses').then(r => r.json()).then(d => setLicenses(Array.isArray(d) ? d : [])).catch(() => setLicenses([]));
    fetch('/api/admin/shops').then(r => r.json()).then(d => setShops(Array.isArray(d) ? d : [])).catch(() => {});
    fetch('/api/admin/keys').then(r => r.json()).then(d => setKeys(Array.isArray(d) ? d : [])).catch(() => {});
  }, []);

  const list = licenses || [];
  const by = k => list.filter(l => licenseHealth(l).key === k).length;
  const counts = {
    active: by('active'),
    soon: by('soon'),
    expired: by('expired') + by('revoked') + by('suspended'),
    full: list.filter(machinesFull).length,
  };
  // What the owner should act on: expiring soon or expired, then over-device-limit.
  const needs = list
    .map(l => ({ l, h: licenseHealth(l), full: machinesFull(l) }))
    .filter(x => x.h.key === 'soon' || x.h.key === 'expired' || x.full)
    .sort((a, b) => (daysLeft(a.l.expires_at) ?? 1e9) - (daysLeft(b.l.expires_at) ?? 1e9))
    .slice(0, 8);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-extrabold text-ink">ภาพรวม</h1>
        <p className="text-slate-500">สรุปสถานะ License และร้านค้าทั้งหมด</p>
      </header>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label="ใช้งานได้" value={counts.active} tone="success" to="/admin/licenses" />
        <Stat label="ใกล้หมดอายุ" value={counts.soon} tone="warning" to="/admin/licenses?f=soon" />
        <Stat label="หมดอายุ / ระงับ" value={counts.expired} tone="danger" to="/admin/licenses?f=expired" />
        <Stat label="เครื่องเต็ม" value={counts.full} tone="slate" to="/admin/licenses?f=full" />
      </div>

      <Card title="ต้องจัดการ" note="License ที่ใกล้หมดอายุ หมดอายุ หรือเครื่องเต็ม" pad={false}>
        {licenses === null ? (
          <div className="p-5 space-y-2">{[0, 1, 2].map(i => <div key={i} className="h-12 rounded-xl bg-canvas animate-pulse" />)}</div>
        ) : needs.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-slate-500">ทุก License ปกติดี ไม่มีอะไรต้องจัดการ</div>
        ) : (
          <ul className="divide-y divide-line">
            {needs.map(({ l, h, full }) => (
              <li key={l.id}>
                <Link href={`/admin/licenses?open=${l.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-canvas/60">
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-ink truncate">{l.customer_name || l.license_key}</p>
                    <p className="text-xs text-slate-500 font-mono truncate">{l.license_key}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {full && <Pill tone="slate">เครื่องเต็ม {l.active_machines}/{l.max_machines}</Pill>}
                    <Pill tone={h.tone}>{h.label}</Pill>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="grid sm:grid-cols-2 gap-3">
        <Stat label="ร้านค้าที่ใช้งาน" value={shops.length} tone="plain" to="/admin/shops" big />
        <Stat label="API Key ทั้งหมด" value={keys.length} tone="plain" to="/admin/keys" big />
      </div>
    </div>
  );
}

function Stat({ label, value, tone = 'plain', to, big }) {
  const color = { success: 'text-success', warning: 'text-warning', danger: 'text-danger', slate: 'text-slate-600', plain: 'text-ink' }[tone];
  const dot = { success: 'bg-success', warning: 'bg-warning', danger: 'bg-danger', slate: 'bg-slate-400', plain: 'bg-primary' }[tone];
  const body = (
    <div className="rounded-2xl bg-white border border-line p-5 h-full hover:border-primary/40 transition-colors">
      <div className="flex items-center gap-2">
        <span className={`w-2 h-2 rounded-full ${dot}`} />
        <p className="text-sm text-slate-500">{label}</p>
      </div>
      <p className={`mt-1 ${big ? 'text-2xl' : 'text-3xl'} font-extrabold num ${color}`}>{value}</p>
    </div>
  );
  return to ? <Link href={to}>{body}</Link> : body;
}
