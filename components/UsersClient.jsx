'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  X,
  ShieldCheck,
  Eye,
  UserCheck,
  Phone,
  Mail,
  MapPin,
  FileBadge2,
  QrCode,
  Cake,
  KeyRound,
  Copy,
  Check,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import QrCodeBox from '@/components/QrCodeBox';
import { useToast } from '@/components/ToastContext';
import { formatDobDisplay } from '@/lib/birthday';

const EMPTY_USER = {
  name: '',
  email: '',
  password: '',
  role: 'user',
  phone: '',
  dob: '',
  designation: '',
  address: '',
  shopName: 'GLORY BIBLE',
  gstin: '33AABCG4829K1Z7',
  upiId: 'glorybible@okaxis',
  referenceId: '',
  emergencyContact: '',
  notes: '',
};

export default function UsersClient({ user }) {
  const { showToast } = useToast();
  const isAdmin = user?.role === 'admin';

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_USER);
  const [saving, setSaving] = useState(false);
  const [qrUser, setQrUser] = useState(null);
  const [copiedId, setCopiedId] = useState('');

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/users');
      const json = await res.json();
      if (res.ok) setUsers(json.users || []);
    } catch {
      showToast({ type: 'error', message: 'Failed to load users.' });
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const adminAccount = users.find((u) => u.role === 'admin') || users[0] || null;

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_USER);
    setModalOpen(true);
  }

  function openEdit(u) {
    setEditingId(u.id);
    setForm({
      name: u.name || '',
      email: u.email || '',
      password: '',
      role: u.role || 'user',
      phone: u.phone || '',
      dob: u.dob || '',
      designation: u.designation || '',
      address: u.address || '',
      shopName: u.shopName || 'GLORY BIBLE',
      gstin: u.gstin || '33AABCG4829K1Z7',
      upiId: u.upiId || 'glorybible@okaxis',
      referenceId: u.referenceId || '',
      emergencyContact: u.emergencyContact || '',
      notes: u.notes || '',
    });
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editingId ? `/api/users/${editingId}` : '/api/users';
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast({ type: 'error', message: json.error || 'Save failed.' });
        return;
      }
      showToast({
        type: 'success',
        message: editingId ? 'User updated.' : 'New user account created.',
      });
      setModalOpen(false);
      await loadUsers();
    } catch {
      showToast({ type: 'error', message: 'Failed to save user.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id, name) {
    if (!confirm(`Delete user "${name}"?`)) return;
    const res = await fetch(`/api/users/${id}`, { method: 'DELETE' });
    const json = await res.json();
    if (res.ok) {
      showToast({ type: 'success', message: 'User deleted.' });
      await loadUsers();
    } else {
      showToast({ type: 'error', message: json.error || 'Delete failed.' });
    }
  }

  function handleCopy(text, key) {
    if (!text) return;
    navigator.clipboard?.writeText(text);
    setCopiedId(key);
    setTimeout(() => setCopiedId(''), 1500);
  }

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">
              Users, Admin Profile &amp; QR Hub
            </h2>
            <p className="text-sm text-slate-500">
              Owner personal details, dummy GSTIN, payment QR, reference IDs, and role-based user accounts
            </p>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 rounded-xl gb-accent-btn px-4 py-2 text-xs sm:text-sm font-bold shadow-sm"
            >
              <Plus className="h-4 w-4" />
              Add User Account
            </button>
          )}
        </div>

        {/* Featured Admin / Business Owner Card + Live UPI & GSTIN QR */}
        {adminAccount && (
          <div className="rounded-3xl bg-white border border-slate-200 shadow-sm overflow-hidden">
            <div className="gb-secondary-surface px-6 py-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="h-5 w-5" />
                <div>
                  <h3 className="text-base font-extrabold">
                    Primary Admin &amp; Shop Identity ({adminAccount.shopName})
                  </h3>
                  <p className="text-xs opacity-80">
                    Official Owner Profile · Ref ID: {adminAccount.referenceId || 'GB-ADM-REF-001'}
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-white/15 border border-white/25 px-3 py-1 text-xs font-mono font-bold">
                GSTIN: {adminAccount.gstin || '33AABCG4829K1Z7'}
              </span>
            </div>

            <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <InfoTile icon={UserCheck} label="Owner Name" value={adminAccount.name} />
                <InfoTile icon={Mail} label="Email ID" value={adminAccount.email} />
                <InfoTile icon={Phone} label="Mobile Number" value={adminAccount.phone || '—'} />
                <InfoTile
                  icon={Cake}
                  label="Date of Birth"
                  value={formatDobDisplay(adminAccount.dob)}
                />
                <InfoTile
                  icon={FileBadge2}
                  label="Shop GSTIN"
                  value={adminAccount.gstin || '33AABCG4829K1Z7'}
                  copyable
                  copied={copiedId === 'gstin'}
                  onCopy={() =>
                    handleCopy(adminAccount.gstin || '33AABCG4829K1Z7', 'gstin')
                  }
                />
                <InfoTile
                  icon={KeyRound}
                  label="Reference ID"
                  value={adminAccount.referenceId || 'GB-ADM-REF-001'}
                  copyable
                  copied={copiedId === 'ref'}
                  onCopy={() =>
                    handleCopy(adminAccount.referenceId || 'GB-ADM-REF-001', 'ref')
                  }
                />
                <InfoTile
                  icon={Phone}
                  label="Emergency Contact"
                  value={adminAccount.emergencyContact || '—'}
                />
                <InfoTile
                  icon={QrCode}
                  label="Shop UPI ID"
                  value={adminAccount.upiId || 'glorybible@okaxis'}
                />
                <div className="sm:col-span-2">
                  <InfoTile
                    icon={MapPin}
                    label="Address"
                    value={adminAccount.address || '—'}
                  />
                </div>
              </div>

              <div className="lg:col-span-4 flex justify-center">
                <QrCodeBox
                  value={`upi://pay?pa=${encodeURIComponent(
                    adminAccount.upiId || 'glorybible@okaxis'
                  )}&pn=${encodeURIComponent(
                    adminAccount.shopName || 'GLORY BIBLE'
                  )}&tn=${encodeURIComponent(
                    `GSTIN:${adminAccount.gstin || '33AABCG4829K1Z7'}|REF:${
                      adminAccount.referenceId || 'GB-ADM-REF-001'
                    }`
                  )}&cu=INR`}
                  title={`${adminAccount.shopName || 'GLORY BIBLE'} Pay & GST QR`}
                  subtitle={adminAccount.upiId || 'glorybible@okaxis'}
                  size={150}
                  downloadName="glory-bible-shop-qr.png"
                />
              </div>
            </div>
          </div>
        )}

        {/* All Role Accounts Table (Admin / Auditor / User) */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                System Users &amp; Personal Details ({users.length})
              </h3>
              <p className="text-xs text-slate-500">
                Separate accounts for Admin, Auditor, and Counter/Customer User roles
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-left">User</th>
                  <th className="px-4 py-3 text-left">Role</th>
                  <th className="px-4 py-3 text-left">Phone &amp; DOB</th>
                  <th className="px-4 py-3 text-left">GSTIN &amp; Ref ID</th>
                  <th className="px-4 py-3 text-left">Address</th>
                  <th className="px-4 py-3 text-center">QR</th>
                  {isAdmin && <th className="px-4 py-3 text-center">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td
                      colSpan={isAdmin ? 7 : 6}
                      className="px-4 py-8 text-center text-slate-400"
                    >
                      Loading users...
                    </td>
                  </tr>
                ) : (
                  users.map((u) => {
                    const badgeStyle =
                      u.role === 'admin'
                        ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                        : u.role === 'auditor'
                          ? 'bg-teal-50 text-teal-700 border-teal-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200';
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <p className="font-bold text-slate-900">{u.name}</p>
                          <p className="text-xs text-slate-500">{u.email}</p>
                          {u.designation && (
                            <p className="text-[11px] text-indigo-600 font-medium">
                              {u.designation}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${badgeStyle}`}
                          >
                            {u.role === 'admin' ? (
                              <ShieldCheck className="h-3 w-3" />
                            ) : u.role === 'auditor' ? (
                              <Eye className="h-3 w-3" />
                            ) : (
                              <UserCheck className="h-3 w-3" />
                            )}
                            {u.role}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700">
                          <p className="font-semibold">{u.phone || '—'}</p>
                          <p className="text-slate-500">
                            DOB: {formatDobDisplay(u.dob)}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs font-mono">
                          <p className="text-slate-800 font-semibold">
                            {u.gstin || '33AABCG4829K1Z7'}
                          </p>
                          <p className="text-indigo-700">
                            {u.referenceId || '—'}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 max-w-xs truncate">
                          {u.address || '—'}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <button
                            type="button"
                            onClick={() => setQrUser(u)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
                          >
                            <QrCode className="h-3.5 w-3.5" />
                            QR
                          </button>
                        </td>
                        {isAdmin && (
                          <td className="px-4 py-3 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEdit(u)}
                                className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                                title="Edit User"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(u.id, u.name)}
                                className="rounded-lg border border-slate-200 p-1.5 text-rose-600 hover:bg-rose-50"
                                title="Delete User"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* User QR Modal */}
      {qrUser && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-sm w-full p-6 text-center space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Digital Identity &amp; GST QR
              </h3>
              <button
                type="button"
                onClick={() => setQrUser(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <QrCodeBox
              value={JSON.stringify({
                shop: qrUser.shopName || 'GLORY BIBLE',
                gstin: qrUser.gstin || '33AABCG4829K1Z7',
                name: qrUser.name,
                role: qrUser.role,
                email: qrUser.email,
                phone: qrUser.phone,
                referenceId: qrUser.referenceId,
                upiId: qrUser.upiId || 'glorybible@okaxis',
              })}
              title={`${qrUser.name} (${qrUser.role.toUpperCase()})`}
              subtitle={qrUser.referenceId || qrUser.email}
              size={180}
              downloadName={`${qrUser.role}-qr.png`}
            />
          </div>
        </div>
      )}

      {/* Create / Edit User Modal */}
      {modalOpen && isAdmin && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 my-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900">
                {editingId ? 'Edit User Account' : 'Create User Account'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3.5">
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
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    required
                    disabled={Boolean(editingId)}
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none disabled:bg-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {editingId ? 'New Password (optional)' : 'Password'}
                  </label>
                  <input
                    type="password"
                    required={!editingId}
                    value={form.password}
                    onChange={(e) =>
                      setForm({ ...form, password: e.target.value })
                    }
                    placeholder="Min 6 characters"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Role
                  </label>
                  <select
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none"
                  >
                    <option value="admin">Admin (Full Access)</option>
                    <option value="user">User (Customer &amp; Billing)</option>
                    <option value="auditor">Auditor (Read-Only)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Phone
                  </label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    DOB
                  </label>
                  <input
                    type="date"
                    value={form.dob}
                    onChange={(e) => setForm({ ...form, dob: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Reference ID
                  </label>
                  <input
                    type="text"
                    value={form.referenceId}
                    onChange={(e) =>
                      setForm({ ...form, referenceId: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    GSTIN
                  </label>
                  <input
                    type="text"
                    value={form.gstin}
                    onChange={(e) => setForm({ ...form, gstin: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Shop UPI ID
                  </label>
                  <input
                    type="text"
                    value={form.upiId}
                    onChange={(e) => setForm({ ...form, upiId: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Address
                </label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-xs font-semibold disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}

function InfoTile({ icon: Icon, label, value, copyable, copied, onCopy }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 flex items-center justify-between gap-2">
      <div className="flex items-start gap-2.5 min-w-0">
        <Icon className="h-4 w-4 text-indigo-600 mt-0.5 shrink-0" />
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase text-slate-400">
            {label}
          </p>
          <p className="text-xs font-bold text-slate-900 truncate">{value}</p>
        </div>
      </div>
      {copyable && (
        <button
          type="button"
          onClick={onCopy}
          className="rounded-lg bg-white border border-slate-200 px-2 py-1 text-[10px] font-semibold text-slate-600 hover:text-indigo-700 shrink-0"
        >
          {copied ? (
            <Check className="h-3 w-3 text-emerald-600" />
          ) : (
            <Copy className="h-3 w-3" />
          )}
        </button>
      )}
    </div>
  );
}
