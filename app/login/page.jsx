'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, Mail, Eye, EyeOff, ArrowRight } from 'lucide-react';
import { useToast } from '@/components/ToastContext';
import BrandLogo from '@/components/BrandLogo';

export default function LoginPage() {
  const router = useRouter();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
        showToast({ type: 'error', message: data.error || 'Setup failed.' });
        return;
      }
      showToast({
        type: 'success',
        message: data.message || 'Workspace initialized.',
      });
    } catch {
      showToast({ type: 'error', message: 'Failed to initialize workspace.' });
    } finally {
      setSeeding(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl bg-white rounded-3xl shadow-xl border border-slate-200/80 overflow-hidden grid grid-cols-1 md:grid-cols-12">
        {/* Left Brand Panel — Minimal & Executive */}
        <div className="md:col-span-5 bg-slate-950 text-white p-8 sm:p-10 flex flex-col justify-between relative overflow-hidden">
          <div className="pointer-events-none absolute -top-24 -left-24 h-60 w-60 rounded-full bg-amber-400/10 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -right-24 h-60 w-60 rounded-full bg-indigo-500/10 blur-3xl" />

          <div className="relative flex items-center gap-3.5">
            <BrandLogo size="md" />
            <div>
              <h1 className="text-lg font-bold tracking-tight text-white">
                GLORY BIBLE
              </h1>
              <p className="text-[11px] font-medium text-amber-300/90">
                Walk in Faith, Shop with Purpose
              </p>
            </div>
          </div>

          <div className="relative my-10 space-y-3">
            <p className="text-xl font-semibold leading-snug text-white">
              Store Operations &amp; Enterprise Portal
            </p>
            <p className="text-xs leading-relaxed text-slate-400">
              Bibles, Christian literature, and curated giftware management
              system for authorized store staff.
            </p>
          </div>

          <div className="relative flex items-center justify-between text-[11px] text-slate-500 border-t border-white/10 pt-4">
            <span>GLORY BIBLE</span>
            <span>Authorized Access</span>
          </div>
        </div>

        {/* Right Sign-In Form */}
        <div className="md:col-span-7 p-8 sm:p-11 flex flex-col justify-center">
          <div className="mb-7">
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
              Sign in
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Enter your workspace email and password to continue.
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
                  placeholder="name@glorybible.com"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50/50 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-200 outline-none transition"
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
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50/50 pl-10 pr-10 py-2.5 text-sm text-slate-900 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-200 outline-none transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white py-2.5 text-sm font-semibold shadow-sm transition disabled:opacity-60 mt-2"
            >
              {loading ? 'Signing in...' : 'Sign In'}
              {!loading && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          <div className="mt-7 pt-5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
            <span>Protected workspace</span>
            <button
              type="button"
              onClick={handleSeedDemo}
              disabled={seeding}
              className="font-medium text-slate-500 hover:text-slate-800 underline underline-offset-2 transition disabled:opacity-60"
            >
              {seeding ? 'Initializing...' : 'First-time setup'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
