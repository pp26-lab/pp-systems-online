'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function AdminLogin() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    if (res.ok) router.push('/admin');
    else {
      const data = await res.json();
      setError(data.error || 'Login failed');
    }
    setLoading(false);
  }

  return (
    <div className="min-h-screen bg-ink flex items-center justify-center p-4">
      <form onSubmit={submit} className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-sm border border-ink-line/30">
        <img src="/brand/pp-systems-logo.png" alt="PP Systems" className="w-36 h-auto mb-6" />
        <h1 className="text-xl font-extrabold text-ink mb-1">เข้าสู่หลังบ้าน</h1>
        <p className="text-sm text-slate-500 mb-6">สำหรับเจ้าของระบบ PP Systems เท่านั้น</p>
        <input type="text" value={username} onChange={e => setUsername(e.target.value)}
          placeholder="ชื่อผู้ใช้" autoFocus autoComplete="username"
          className="w-full min-h-12 px-4 border border-line rounded-xl mb-3 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50" />
        <input type="password" value={password} onChange={e => setPassword(e.target.value)}
          placeholder="รหัสผ่านหลังบ้าน" autoComplete="current-password"
          className="w-full min-h-12 px-4 border border-line rounded-xl mb-3 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary/50" />
        {error && <p className="text-danger text-sm mb-3 font-medium">{error}</p>}
        <button type="submit" disabled={loading || !password}
          className="w-full bg-primary text-white min-h-12 rounded-xl font-semibold hover:bg-primary-dark disabled:opacity-40">
          {loading ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบ'}
        </button>
      </form>
    </div>
  );
}
