'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronDown,
  ShieldCheck,
  Eye,
  Mail,
  Phone,
  MapPin,
  Building2,
  Briefcase,
  FileBadge2,
  LogOut,
  Pencil,
  Upload,
  Trash2,
  X,
  CalendarDays,
  Copy,
  Check,
  Sparkles,
  KeyRound,
  Palette,
  Image as ImageIcon,
} from 'lucide-react';
import { useToast } from '@/components/ToastContext';
import { useDomainTheme } from '@/components/ThemeContext';
import ThemeStudioModal from '@/components/ThemeStudioModal';
import { formatDateIN } from '@/lib/gst';

export default function ProfileMenu({ user, onSignOut }) {
  const { showToast } = useToast();
  const { theme } = useDomainTheme();
  const isAdmin = user?.role === 'admin';
  const menuRef = useRef(null);

  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const [themeInitialTab, setThemeInitialTab] = useState('colors');
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [profile, setProfile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: user?.name || '',
    phone: '',
    designation: '',
    address: '',
    shopName: 'GLORY BIBLE',
    gstin: '',
    avatarUrl: '',
    cloudinaryPublicId: '',
    currentPassword: '',
    newPassword: '',
  });

  const loadProfile = useCallback(async () => {
    try {
      const res = await fetch('/api/profile');
      if (!res.ok) return;
      const data = await res.json();
      if (data.profile) {
        setProfile(data.profile);
        setForm((prev) => ({
          ...prev,
          name: data.profile.name || '',
          phone: data.profile.phone || '',
          designation: data.profile.designation || '',
          address: data.profile.address || '',
          shopName: data.profile.shopName || 'GLORY BIBLE',
          gstin: data.profile.gstin || '',
          avatarUrl: data.profile.avatarUrl || '',
          cloudinaryPublicId: data.profile.cloudinaryPublicId || '',
        }));
      }
    } catch {
      // Fall back to JWT session fields cleanly
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    function handleOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const displayName = profile?.name || user?.name || 'User';
  const displayEmail = profile?.email || user?.email || '';
  const displayRole = profile?.role || user?.role || 'auditor';
  const staffCode = isAdmin ? 'GB-ADMIN-01' : 'GB-AUDIT-01';
  const initials = displayName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  function handleCopyEmail() {
    if (!displayEmail) return;
    navigator.clipboard?.writeText(displayEmail);
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 1800);
  }

  async function handleAvatarUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', 'glory-bibbls/avatars');
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const json = await res.json();
      if (!res.ok) {
        showToast({ type: 'error', message: json.error || 'Avatar upload failed.' });
        return;
      }
      setForm((prev) => ({
        ...prev,
        avatarUrl: json.url,
        cloudinaryPublicId: json.publicId,
      }));
      // Immediately persist avatar for non-admins or preview cleanly for admin
      const saveRes = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          avatarUrl: json.url,
          cloudinaryPublicId: json.publicId,
        }),
      });
      if (saveRes.ok) {
        const savedJson = await saveRes.json();
        setProfile(savedJson.profile);
      }
      showToast({ type: 'success', message: 'Profile photo updated!' });
    } catch {
      showToast({ type: 'error', message: 'Failed to upload photo.' });
    } finally {
      setUploading(false);
    }
  }

  async function handleRemoveAvatar() {
    setUploading(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          avatarUrl: '',
          cloudinaryPublicId: '',
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast({ type: 'error', message: json.error || 'Could not remove photo.' });
        return;
      }
      setForm((prev) => ({
        ...prev,
        avatarUrl: '',
        cloudinaryPublicId: '',
      }));
      if (json.profile) {
        setProfile(json.profile);
      }
      showToast({ type: 'success', message: 'Profile photo removed.' });
    } catch {
      showToast({ type: 'error', message: 'Failed to remove photo.' });
    } finally {
      setUploading(false);
    }
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        phone: form.phone,
        designation: form.designation,
        address: form.address,
        shopName: form.shopName,
        gstin: form.gstin,
        avatarUrl: form.avatarUrl,
        cloudinaryPublicId: form.cloudinaryPublicId,
      };
      if (form.newPassword.trim()) {
        payload.currentPassword = form.currentPassword;
        payload.newPassword = form.newPassword;
      }

      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast({ type: 'error', message: json.error || 'Could not update profile.' });
        return;
      }
      setProfile(json.profile);
      setForm((prev) => ({ ...prev, currentPassword: '', newPassword: '' }));
      setEditOpen(false);
      showToast({ type: 'success', message: 'Profile updated successfully.' });
    } catch {
      showToast({ type: 'error', message: 'Network error updating profile.' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="relative flex items-center" ref={menuRef}>
        {/* Unique Top-Right Profile Trigger Pill */}
        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          className="group inline-flex items-center gap-2.5 rounded-2xl border border-indigo-200/80 bg-gradient-to-r from-indigo-50/80 via-white to-teal-50/70 hover:from-indigo-100/70 hover:to-teal-100/70 pl-1.5 pr-3 py-1.5 shadow-sm transition-all"
        >
          <div className="relative">
            {profile?.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={profile.avatarUrl}
                alt={displayName}
                className="h-8 w-8 rounded-xl object-cover ring-2 ring-indigo-500/30"
              />
            ) : (
              <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-teal-500 text-white text-xs font-extrabold flex items-center justify-center shadow-inner">
                {initials || 'GB'}
              </div>
            )}
            <span
              className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white"
              title="Active Session"
            />
          </div>

          <div className="hidden sm:block text-left leading-tight">
            <div className="flex items-center gap-1.5">
              <p className="text-xs font-extrabold text-slate-900">
                {displayName}
              </p>
              <span className="rounded-md bg-indigo-950 text-teal-300 px-1.5 py-0.5 text-[9px] font-mono font-bold">
                {displayRole.toUpperCase()}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 truncate max-w-[160px]">
              {displayEmail}
            </p>
          </div>

          <ChevronDown
            className={`h-4 w-4 text-slate-400 transition-transform ${
              menuOpen ? 'rotate-180 text-indigo-600' : ''
            }`}
          />
        </button>

        {/* Unique Digital Staff ID Popover Card */}
        {menuOpen && (
          <div className="absolute right-0 top-full mt-2.5 w-80 sm:w-96 rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden z-50">
            {/* Executive ID Header */}
            <div className="relative gb-secondary-surface px-5 pt-4 pb-5 overflow-hidden">
              <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-teal-400/15 blur-xl" />
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-teal-200 mb-3">
                <span className="inline-flex items-center gap-1">
                  <Sparkles className="h-3 w-3" />
                  GLORY BIBLE PASS
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 px-2 py-0.5 text-emerald-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Online
                </span>
              </div>

              <div className="flex items-center gap-3.5">
                {profile?.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={profile.avatarUrl}
                    alt={displayName}
                    className="h-14 w-14 rounded-2xl object-cover ring-2 ring-teal-400/60 shadow-lg shrink-0"
                  />
                ) : (
                  <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-teal-400 to-indigo-500 text-slate-950 text-lg font-black flex items-center justify-center shadow-lg shrink-0">
                    {initials || 'GB'}
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <p className="text-base font-extrabold truncate">
                    {displayName}
                  </p>
                  <p className="text-xs text-indigo-200 truncate">
                    {profile?.designation ||
                      (displayRole === 'admin'
                        ? 'Founder & Shop Administrator'
                        : displayRole === 'auditor'
                          ? 'Chartered GST Auditor'
                          : 'Customer & Billing Desk User')}
                  </p>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <span className="rounded-md bg-white/15 px-2 py-0.5 font-mono text-[10px] font-bold text-teal-200">
                      {profile?.referenceId || staffCode}
                    </span>
                    <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-semibold uppercase">
                      {displayRole}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Access Scope Strip */}
            <div className="grid grid-cols-2 gap-2 px-4 pt-3.5 pb-1">
              <div className="rounded-xl bg-indigo-50/70 border border-indigo-100 px-3 py-2">
                <p className="text-[10px] font-bold uppercase text-indigo-400">
                  Permissions
                </p>
                <p className="text-xs font-bold text-indigo-950 flex items-center gap-1 mt-0.5">
                  {displayRole === 'auditor' ? (
                    <Eye className="h-3.5 w-3.5 text-teal-600" />
                  ) : (
                    <ShieldCheck className="h-3.5 w-3.5 text-indigo-600" />
                  )}
                  {displayRole === 'admin'
                    ? 'Full CRUD'
                    : displayRole === 'user'
                      ? 'Customers & Billing'
                      : 'Read-Only'}
                </p>
              </div>
              <div className="rounded-xl bg-teal-50/70 border border-teal-100 px-3 py-2">
                <p className="text-[10px] font-bold uppercase text-teal-600">
                  Security
                </p>
                <p className="text-xs font-bold text-teal-950 flex items-center gap-1 mt-0.5">
                  <KeyRound className="h-3.5 w-3.5 text-teal-600" />
                  JWT Cookie
                </p>
              </div>
            </div>

            {/* Account & Business Details */}
            <div className="p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-100 px-3 py-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Mail className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
                  <span className="font-semibold text-slate-800 truncate">
                    {displayEmail || '—'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-200 px-2 py-1 text-[10px] font-semibold text-slate-600 hover:text-indigo-700 shrink-0"
                  title="Copy email"
                >
                  {copiedEmail ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Copy
                    </>
                  )}
                </button>
              </div>

              <DetailRow icon={Phone} label="Phone" value={profile?.phone || 'Not set'} />
              <DetailRow
                icon={Building2}
                label="Shop Name"
                value={profile?.shopName || 'GLORY BIBLE'}
              />
              <DetailRow
                icon={Briefcase}
                label="Role"
                value={
                  displayRole === 'admin'
                    ? 'Administrator'
                    : displayRole === 'auditor'
                      ? 'GST Auditor'
                      : 'Desk User'
                }
              />
              <DetailRow
                icon={FileBadge2}
                label="GSTIN"
                value={profile?.gstin || '33AABCG4829K1Z7'}
              />
              <DetailRow
                icon={KeyRound}
                label="Reference ID"
                value={profile?.referenceId || staffCode}
              />
              <DetailRow
                icon={KeyRound}
                label="UPI ID"
                value={profile?.upiId || 'glorybible@okaxis'}
              />
              {profile?.dob && (
                <DetailRow icon={CalendarDays} label="DOB" value={profile.dob} />
              )}
              <DetailRow
                icon={MapPin}
                label="Address"
                value={profile?.address || 'Not set'}
              />
              {profile?.createdAt && (
                <DetailRow
                  icon={CalendarDays}
                  label="Joined"
                  value={formatDateIN(profile.createdAt)}
                />
              )}

              {/* Web Page Logo (Accessible to Everyone) + Admin-Only 60-30-10 Theme */}
              <div className="space-y-2 mt-2">
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setThemeInitialTab('colors');
                      setThemeOpen(true);
                    }}
                    className="w-full rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50/80 to-teal-50/80 hover:from-indigo-100 hover:to-teal-100 p-3 flex items-center justify-between gap-2 transition"
                  >
                    <div className="flex items-center gap-2.5 text-left">
                      <div className="h-8 w-8 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0">
                        <Palette className="h-4 w-4 text-indigo-600" />
                      </div>
                      <div>
                        <p className="text-xs font-extrabold text-slate-900">
                          Domain Theme (60-30-10)
                        </p>
                        <p className="text-[10px] text-slate-500 truncate max-w-[165px]">
                          {theme.presetName}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <span
                        className="h-4 w-5 rounded border border-slate-300"
                        style={{ backgroundColor: theme.primary60 }}
                        title="Main 60%"
                      />
                      <span
                        className="h-4 w-4 rounded border border-slate-300"
                        style={{ backgroundColor: theme.secondary30 }}
                        title="Second 30%"
                      />
                      <span
                        className="h-4 w-3 rounded border border-slate-300"
                        style={{ backgroundColor: theme.accent10 }}
                        title="Accent 10%"
                      />
                    </div>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setThemeInitialTab('logo');
                    setThemeOpen(true);
                  }}
                  className="w-full rounded-2xl border border-amber-200 bg-amber-50/70 hover:bg-amber-100/70 p-3 flex items-center justify-between gap-2 transition"
                >
                  <div className="flex items-center gap-2.5 text-left">
                    <div className="h-8 w-8 rounded-xl bg-white border border-amber-200 flex items-center justify-center shrink-0">
                      <ImageIcon className="h-4 w-4 text-amber-600" />
                    </div>
                    <div>
                      <p className="text-xs font-extrabold text-slate-900">
                        Change Web Page Logo
                      </p>
                      <p className="text-[10px] text-slate-500">
                        Anyone can customize · {(theme.logoShape || 'circle').toUpperCase()}
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold text-amber-800 bg-white border border-amber-200 px-2 py-0.5 rounded-lg shrink-0">
                    Change
                  </span>
                </button>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setEditOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2 text-xs font-semibold shadow-sm transition"
              >
                <Pencil className="h-3.5 w-3.5" />
                {isAdmin ? 'Edit Profile' : 'Edit Photo'}
              </button>

              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 px-3.5 py-2 text-xs font-semibold transition"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Edit Profile / Profile Photo Modal — portaled above all stacking contexts */}
      {editOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="no-print fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4 overflow-y-auto">
            <div className="bg-white text-slate-900 rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 my-auto">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {isAdmin ? 'User & Shop Profile Settings' : 'Edit Profile Photo'}
                </h3>
                <p className="text-xs text-slate-500">{displayEmail}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!isAdmin ? (
              <div className="space-y-5">
                <div className="flex items-center gap-4 rounded-2xl bg-slate-50 border border-slate-200 p-4">
                  {form.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={form.avatarUrl}
                      alt="Avatar"
                      className="h-16 w-16 rounded-2xl object-cover border border-slate-200"
                    />
                  ) : (
                    <div className="h-16 w-16 rounded-2xl bg-indigo-100 text-indigo-700 text-lg font-bold flex items-center justify-center">
                      {initials || 'GB'}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2 text-xs font-semibold cursor-pointer">
                      <Upload className="h-3.5 w-3.5" />
                      {uploading
                        ? 'Uploading...'
                        : form.avatarUrl
                          ? 'Change Photo'
                          : 'Upload Photo'}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleAvatarUpload}
                        className="hidden"
                      />
                    </label>
                    {form.avatarUrl && (
                      <button
                        type="button"
                        disabled={uploading}
                        onClick={handleRemoveAvatar}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 px-3.5 py-2 text-xs font-semibold text-rose-700 disabled:opacity-60"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove Photo
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setEditOpen(false)}
                    className="rounded-xl bg-slate-900 text-white px-4 py-2 text-xs font-semibold"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                {form.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={form.avatarUrl}
                    alt="Avatar"
                    className="h-14 w-14 rounded-2xl object-cover border border-slate-200"
                  />
                ) : (
                  <div className="h-14 w-14 rounded-2xl bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center">
                    {initials || 'GB'}
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-2 rounded-xl border border-dashed border-indigo-300 bg-indigo-50/50 hover:bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 cursor-pointer">
                    <Upload className="h-3.5 w-3.5" />
                    {uploading
                      ? 'Uploading...'
                      : form.avatarUrl
                        ? 'Change Photo'
                        : 'Upload Profile Photo'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarUpload}
                      className="hidden"
                    />
                  </label>
                  {form.avatarUrl && (
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={handleRemoveAvatar}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 px-3 py-2 text-xs font-semibold text-rose-700 transition disabled:opacity-60"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove Photo
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Phone Number
                  </label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+91 98..."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Designation
                  </label>
                  <input
                    type="text"
                    value={form.designation}
                    onChange={(e) =>
                      setForm({ ...form, designation: e.target.value })
                    }
                    placeholder="Administrator"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Organization / Shop Name
                  </label>
                  <input
                    type="text"
                    value={form.shopName}
                    onChange={(e) =>
                      setForm({ ...form, shopName: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    GSTIN (Optional)
                  </label>
                  <input
                    type="text"
                    value={form.gstin}
                    onChange={(e) => setForm({ ...form, gstin: e.target.value })}
                    placeholder="33AABCG1234A1Z5"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Address
                  </label>
                  <input
                    type="text"
                    value={form.address}
                    onChange={(e) =>
                      setForm({ ...form, address: e.target.value })
                    }
                    placeholder="Chennai, Tamil Nadu"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Current Password (to change)
                  </label>
                  <input
                    type="password"
                    value={form.currentPassword}
                    onChange={(e) =>
                      setForm({ ...form, currentPassword: e.target.value })
                    }
                    placeholder="Leave blank to keep"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    New Password
                  </label>
                  <input
                    type="password"
                    value={form.newPassword}
                    onChange={(e) =>
                      setForm({ ...form, newPassword: e.target.value })
                    }
                    placeholder="Min 6 characters"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploading}
                  className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-xs font-semibold disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>
            )}
          </div>
        </div>,
          document.body
        )}
      <ThemeStudioModal
        open={themeOpen}
        canEditColors={isAdmin}
        initialTab={isAdmin ? themeInitialTab : 'logo'}
        onClose={() => setThemeOpen(false)}
      />
    </>
  );
}

function DetailRow({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-2.5 text-slate-700">
      <Icon className="h-3.5 w-3.5 text-indigo-500 mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1 flex justify-between gap-2">
        <span className="text-slate-400 font-medium shrink-0">{label}:</span>
        <span className="font-semibold text-slate-800 text-right truncate">
          {value}
        </span>
      </div>
    </div>
  );
}
