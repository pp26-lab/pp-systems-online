'use client';
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';

const NAV = [
  { href: '/admin', label: 'ภาพรวม', exact: true, icon: 'M4 13h7V4H4zM13 20h7v-9h-7zM13 4v5h7V4zM4 15h7v5H4z' },
  { href: '/admin/licenses', label: 'License', icon: 'M15 7a4 4 0 1 0-3.9 5H14l1.5 1.5L17 12l1.5 1.5L21 11l-2-2a4 4 0 0 0-4-2z' },
  { href: '/admin/shops', label: 'ร้านค้า', icon: 'M4 9h16l-1-5H5zM5 9v10a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9' },
  { href: '/admin/keys', label: 'API', icon: 'M7 14a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm3-2 5 5m-2-2 2-2m-2 2-1.5-1.5' },
  { href: '/admin/settings', label: 'ตั้งค่า', icon: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12a7 7 0 0 0-.1-1l2-1.5-2-3.4-2.3 1a7 7 0 0 0-1.7-1L14.5 2h-5l-.4 2.6a7 7 0 0 0-1.7 1l-2.3-1-2 3.4L3 11a7 7 0 0 0 0 2l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 1.7 1l.4 2.6h5l.4-2.6a7 7 0 0 0 1.7-1l2.3 1 2-3.4L19 13z' },
];

function Icon({ d }) {
  return <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
}

export default function AdminLayout({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [authed, setAuthed] = useState(false);
  const [drawer, setDrawer] = useState(false);

  useEffect(() => {
    if (pathname === '/admin/login') { setLoading(false); return; }
    fetch('/api/admin/me').then(r => {
      if (r.ok) { setAuthed(true); setLoading(false); }
      else router.push('/admin/login');
    });
  }, [pathname]);

  useEffect(() => { setDrawer(false); }, [pathname]);

  async function logout() {
    await fetch('/api/admin/logout', { method: 'POST' });
    router.push('/admin/login');
  }

  if (pathname === '/admin/login') return <>{children}</>;
  if (loading) return <div className="min-h-screen grid place-items-center text-slate-500">กำลังโหลด…</div>;
  if (!authed) return null;

  const isActive = l => (l.exact ? pathname === l.href : pathname === l.href || pathname.startsWith(l.href + '/'));

  const railLinks = (
    <nav className="flex-1 px-3 space-y-1">
      {NAV.map(l => (
        <Link key={l.href} href={l.href}
          className={`flex items-center gap-3 px-3 min-h-11 rounded-xl text-sm font-semibold transition-colors ${isActive(l) ? 'bg-white/10 text-white' : 'text-slate-300 hover:text-white hover:bg-white/5'}`}>
          <Icon d={l.icon} />{l.label}
        </Link>
      ))}
    </nav>
  );

  const brand = (
    <div className="flex items-center gap-2.5 px-4 h-16 shrink-0">
      <img src="/brand/pp-systems-icon-192.png" alt="" className="w-9 h-9 rounded-lg" />
      <div className="leading-tight">
        <p className="font-extrabold text-white">PP Systems</p>
        <p className="text-xs text-slate-400">หลังบ้านเจ้าของระบบ</p>
      </div>
    </div>
  );

  const logoutBtn = (
    <button onClick={logout} className="m-3 flex items-center gap-3 px-3 min-h-11 rounded-xl text-sm font-semibold text-slate-300 hover:text-white hover:bg-white/5">
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M16 17l5-5-5-5M21 12H9M12 19H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h6" /></svg>
      ออกจากระบบ
    </button>
  );

  return (
    <div className="min-h-screen bg-canvas lg:flex">
      {/* Desktop rail */}
      <aside className="hidden lg:flex lg:flex-col w-60 shrink-0 bg-ink min-h-screen sticky top-0 self-start">
        {brand}
        {railLinks}
        {logoutBtn}
      </aside>

      {/* Mobile top bar */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between h-14 px-3 bg-ink text-white">
        <button onClick={() => setDrawer(true)} aria-label="เมนู" className="w-10 h-10 flex items-center justify-center rounded-lg hover:bg-white/10">
          <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
        </button>
        <span className="font-bold">{NAV.find(isActive)?.label || 'หลังบ้าน'}</span>
        <img src="/brand/pp-systems-icon-192.png" alt="" className="w-8 h-8 rounded-lg" />
      </header>
      {drawer && (
        <div className="lg:hidden fixed inset-0 z-40 bg-ink/50" onClick={() => setDrawer(false)}>
          <div className="w-64 h-full bg-ink flex flex-col" onClick={e => e.stopPropagation()}>
            {brand}
            {railLinks}
            {logoutBtn}
          </div>
        </div>
      )}

      <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-6xl w-full mx-auto">{children}</main>
    </div>
  );
}
