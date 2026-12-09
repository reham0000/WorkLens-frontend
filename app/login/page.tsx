'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { api, errMsg, setToken } from '@/lib/api';
import { IconMonitor } from '@/components/Icons';

export default function LoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const { token } = await api<{ token: string }>('/auth/login', { method: 'POST', body: { password } });
      setToken(token);
      router.replace('/');
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen animate-gradient place-items-center bg-gradient-to-br from-indigo-950 via-blue-600 to-violet-700 bg-[length:400%_400%] p-4">
      <div className="w-full max-w-[400px] animate-fade-up rounded-[22px] bg-white/95 p-[34px] shadow-2xl shadow-black/35">
        <span className="mb-[18px] grid size-[50px] place-items-center rounded-[14px] bg-brand-grad text-white shadow-lg shadow-indigo-500/40">
          <IconMonitor size={24} />
        </span>
        <h1 className="text-[26px] font-extrabold tracking-tight">Welcome back 👋</h1>
        <p className="mt-1 text-ink-2">Sign in to Office Monitor</p>
        <form onSubmit={submit} className="mt-[22px] grid gap-3">
          <label>
            <span className="mb-1.5 block text-xs font-semibold text-ink-2">Admin password</span>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus className="w-full" />
          </label>
          <button className="btn btn-primary justify-center py-[11px]" disabled={loading || !password}>
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
          {error && <div className="animate-fade-up rounded-xl border border-[#f6caca] bg-[#fdecec] px-3.5 py-3 text-bad-text">{error}</div>}
        </form>
      </div>
    </div>
  );
}
