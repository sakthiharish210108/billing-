'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, Mail, Sparkles, ShieldCheck, Eye } from 'lucide-react';
import { useToast } from '@/components/ToastContext';
import BrandLogo from '@/components/BrandLogo';

export default function LoginPage() {
  const router = useRouter();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [seeding, setSeeding] = useState(false);

  async function handleLogin(e) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast({ type: 'error', message: data.error || 'Login failed.' });
        return;
      }
      showToast({
        type: 'success',
        message: `Welcome back, ${data.user.name}!`,
      });
      router.push('/');
      router.refresh();
    } catch {
      showToast({ type: 'error', message: 'Unable to reach server.' });
    } finally {
      setLoading(false);
    }
  }

  async function handleSeedDemo() {
    setSeeding(true);
    try {
      const res = await fetch('/api/seed', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        showToast({ type: 'error', message: data.error || 'Seed failed.' });
        return;
      }
      showToast({
        type: 'success',
        message: data.message || 'Demo data & login accounts initialized!',
      });
      if (!email) {
        setEmail('admin@glorybible.com');
        setPassword('Admin@123');
      }
    } catch {
      showToast({ type: 'error', message: 'Failed to seed demo data.' });
    } finally {
      setSeeding(false);
    }
  }

  return (
    <div className="min-h-screen gb-secondary-surface flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white text-slate-900 rounded-3xl shadow-2xl border border-white/20 p-7 sm:p-8">
        <div className="flex flex-col items-center text-center mb-6">
          <BrandLogo size="lg" className="mb-3" />
          <p className="text-xs font-medium text-slate-500">
            Bible Shop &amp; Student Fee GST System
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@glorybible.com"
                className="w-full rounded-xl border border-slate-300 pl-10 pr-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-300 pl-10 pr-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white py-2.5 text-sm font-semibold shadow-md transition disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Sign In to Workspace'}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-200 space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 text-center">
            Quick Demo Credentials
          </p>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setEmail('admin@glorybible.com');
                setPassword('Admin@123');
              }}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 px-3 py-2 text-xs font-semibold transition"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Admin Demo
            </button>
            <button
              type="button"
              onClick={() => {
                setEmail('auditor@glorybible.com');
                setPassword('Auditor@123');
              }}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-800 px-3 py-2 text-xs font-semibold transition"
            >
              <Eye className="h-3.5 w-3.5" />
              Auditor Demo
            </button>
          </div>

          <button
            type="button"
            onClick={handleSeedDemo}
            disabled={seeding}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 py-2 text-xs font-semibold transition disabled:opacity-60"
          >
            <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
            {seeding ? 'Seeding Database...' : 'Initialize / Load Demo Data'}
          </button>
        </div>
      </div>
    </div>
  );
}
