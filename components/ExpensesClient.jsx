'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Upload,
  Eye,
  Trash2,
  X,
  Wallet,
  TrendingUp,
  FileImage,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useToast } from '@/components/ToastContext';
import { formatDateIN, formatINR } from '@/lib/gst';

const DEFAULT_EXPENSE_CATS = [
  'Rent & Utilities',
  'Printing & Staff',
  'Electricity & Internet',
  'Book Purchase',
  'General Shop Expense',
];

export default function ExpensesClient({ user, initialCategory = 'all' }) {
  const { showToast } = useToast();
  const isAdmin = user?.role === 'admin';

  const [expenses, setExpenses] = useState([]);
  const [monthlyCollection, setMonthlyCollection] = useState(0);
  const [monthlyExpenses, setMonthlyExpenses] = useState(0);
  const [monthlyNetProfit, setMonthlyNetProfit] = useState(0);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [previewReceipt, setPreviewReceipt] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    title: '',
    category: initialCategory !== 'all' ? initialCategory : 'Rent & Utilities',
    amount: '',
    date: new Date().toISOString().slice(0, 10),
    notes: '',
    receiptUrl: '',
    cloudinaryPublicId: '',
  });

  const loadExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const [expRes, dashRes] = await Promise.all([
        fetch('/api/expenses'),
        fetch('/api/dashboard'),
      ]);
      const [expJson, dashJson] = await Promise.all([
        expRes.json(),
        dashRes.json(),
      ]);

      if (expRes.ok) setExpenses(expJson.expenses || []);
      if (dashRes.ok && dashJson.kpis) {
        setMonthlyCollection(dashJson.kpis.monthlyCollection || 0);
        setMonthlyExpenses(dashJson.kpis.monthlyExpenses || 0);
        setMonthlyNetProfit(dashJson.kpis.monthlyNetProfit || 0);
      }
    } catch {
      showToast({ type: 'error', message: 'Failed to load expenses.' });
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  async function handleReceiptUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', 'glory-bibbls/receipts');
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const json = await res.json();
      if (!res.ok) {
        showToast({ type: 'error', message: json.error || 'Receipt upload failed.' });
        return;
      }
      setForm((prev) => ({
        ...prev,
        receiptUrl: json.url,
        cloudinaryPublicId: json.publicId,
      }));
      showToast({ type: 'success', message: 'Receipt uploaded to Cloudinary!' });
    } catch {
      showToast({ type: 'error', message: 'Failed to upload receipt.' });
    } finally {
      setUploading(false);
    }
  }

  async function handleSaveExpense(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          amount: Number(form.amount),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast({ type: 'error', message: json.error || 'Save failed.' });
        return;
      }
      showToast({ type: 'success', message: 'Expense logged successfully.' });
      setModalOpen(false);
      setForm({
        title: '',
        category: 'Rent & Utilities',
        amount: '',
        date: new Date().toISOString().slice(0, 10),
        notes: '',
        receiptUrl: '',
        cloudinaryPublicId: '',
      });
      await loadExpenses();
    } catch {
      showToast({ type: 'error', message: 'Failed to log expense.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id, title) {
    if (!confirm(`Delete expense "${title}"?`)) return;
    const res = await fetch(`/api/expenses/${id}`, { method: 'DELETE' });
    if (res.ok) {
      showToast({ type: 'success', message: 'Expense removed.' });
      await loadExpenses();
    } else {
      const json = await res.json();
      showToast({ type: 'error', message: json.error || 'Delete failed.' });
    }
  }

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">
              Expenses & Profit Tracking
            </h2>
            <p className="text-sm text-slate-500">
              Log shop expenses with Cloudinary receipt uploads and live monthly net profit
            </p>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-xs sm:text-sm font-semibold shadow-sm"
            >
              <Plus className="h-4 w-4" />
              Log Expense
            </button>
          )}
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
            <p className="text-xs font-semibold text-slate-500">
              Monthly Collections
            </p>
            <p className="text-2xl font-extrabold text-indigo-700 mt-2">
              {formatINR(monthlyCollection)}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">
                Monthly Total Expenses
              </p>
              <p className="text-2xl font-extrabold text-rose-600 mt-2">
                {formatINR(monthlyExpenses)}
              </p>
            </div>
            <div className="rounded-xl bg-rose-50 text-rose-600 p-2">
              <Wallet className="h-5 w-5" />
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">
                Monthly Net Profit
              </p>
              <p
                className={`text-2xl font-extrabold mt-2 ${
                  monthlyNetProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {formatINR(monthlyNetProfit)}
              </p>
            </div>
            <div className="rounded-xl bg-emerald-50 text-emerald-600 p-2">
              <TrendingUp className="h-5 w-5" />
            </div>
          </div>
        </div>

        {/* Expenses Table */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-left">Date</th>
                  <th className="px-4 py-3 text-left">Title</th>
                  <th className="px-4 py-3 text-left">Category</th>
                  <th className="px-4 py-3 text-left">Notes</th>
                  <th className="px-4 py-3 text-center">Receipt</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  {isAdmin && <th className="px-4 py-3 text-center">Delete</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td
                      colSpan={isAdmin ? 7 : 6}
                      className="px-4 py-8 text-center text-slate-400"
                    >
                      Loading expenses...
                    </td>
                  </tr>
                ) : (
                  expenses.map((exp) => (
                    <tr key={exp._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {formatDateIN(exp.date)}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {exp.title}
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                          {exp.category}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 max-w-xs truncate">
                        {exp.notes || '—'}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {exp.receiptUrl ? (
                          <button
                            type="button"
                            onClick={() => setPreviewReceipt(exp)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View Receipt
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">None</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-slate-900">
                        {formatINR(exp.amount)}
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-3 text-center">
                          <button
                            type="button"
                            onClick={() => handleDelete(exp._id, exp.title)}
                            className="rounded-lg border border-slate-200 p-1.5 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
                {!loading && expenses.length === 0 && (
                  <tr>
                    <td
                      colSpan={isAdmin ? 7 : 6}
                      className="px-4 py-8 text-center text-slate-500"
                    >
                      No expenses logged yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Log Expense Modal */}
      {modalOpen && isAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900">
                Log Shop Expense
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveExpense} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Expense Title
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g., Shop Rent - December"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none"
                  >
                    {DEFAULT_EXPENSE_CATS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Amount (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    value={form.amount}
                    onChange={(e) =>
                      setForm({ ...form, amount: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Date
                </label>
                <input
                  type="date"
                  required
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Notes
                </label>
                <input
                  type="text"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Optional voucher or vendor notes"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Upload Receipt / Bill Image (Cloudinary - Optional)
                </label>
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-2 rounded-xl border border-dashed border-indigo-300 bg-indigo-50/50 hover:bg-indigo-50 px-4 py-2 text-xs font-semibold text-indigo-700 cursor-pointer">
                    <Upload className="h-4 w-4" />
                    {uploading ? 'Uploading...' : 'Upload Receipt'}
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      onChange={handleReceiptUpload}
                      className="hidden"
                    />
                  </label>
                  {form.receiptUrl && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                      <FileImage className="h-4 w-4" />
                      Uploaded
                    </span>
                  )}
                </div>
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
                  disabled={saving || uploading}
                  className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-xs font-semibold disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Expense'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Receipt Preview Modal */}
      {previewReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-xl w-full overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {previewReceipt.title}
                </h3>
                <p className="text-xs text-slate-500">
                  {formatDateIN(previewReceipt.date)} ·{' '}
                  {formatINR(previewReceipt.amount)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewReceipt(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 bg-slate-100 flex items-center justify-center max-h-[70vh] overflow-auto">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewReceipt.receiptUrl}
                alt={previewReceipt.title}
                className="max-w-full max-h-[62vh] rounded-xl object-contain shadow"
              />
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
