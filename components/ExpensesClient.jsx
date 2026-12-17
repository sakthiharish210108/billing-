'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Upload,
  Eye,
  Trash2,
  X,
  Wallet,
  TrendingUp,
  FileImage,
  PieChart as PieChartIcon,
  BarChart3,
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import AppShell from '@/components/AppShell';
import { useToast } from '@/components/ToastContext';
import { formatDateIN, formatINR } from '@/lib/gst';

const POWER_BI_COLORS = [
  '#0f766e',
  '#4f46e5',
  '#f59e0b',
  '#e11d48',
  '#0284c7',
  '#7c3aed',
  '#059669',
];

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

        {/* Power BI-Style Expense Analytics (Donut + Bar Graph) */}
        <ExpenseAnalyticsSection expenses={expenses} loading={loading} />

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

function ExpenseAnalyticsSection({ expenses, loading }) {
  const { categoryData, totalAmount } = useMemo(() => {
    const map = {};
    let sum = 0;
    for (const exp of expenses || []) {
      const cat = exp.category || 'General';
      const amt = Number(exp.amount || 0);
      map[cat] = (map[cat] || 0) + amt;
      sum += amt;
    }
    const list = Object.entries(map)
      .map(([category, amount]) => ({
        category,
        amount: Number(amount.toFixed(2)),
        pct: sum > 0 ? Number(((amount / sum) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);
    return { categoryData: list, totalAmount: sum };
  }, [expenses]);

  const topCategory = categoryData[0] || null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
              <PieChartIcon className="h-4 w-4 text-teal-600" />
              Expense Distribution (Round Chart)
            </h3>
            <p className="text-xs text-slate-500">
              Power BI style share across spend categories
            </p>
          </div>
          {topCategory && (
            <span className="rounded-full bg-teal-50 border border-teal-200 px-2.5 py-0.5 text-[11px] font-bold text-teal-800">
              Top: {topCategory.category}
            </span>
          )}
        </div>

        {loading ? (
          <div className="h-64 rounded-xl bg-slate-100 animate-pulse" />
        ) : categoryData.length === 0 ? (
          <div className="h-52 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center text-xs text-slate-500">
            No expenses to visualize yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div className="h-56 w-full relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryData}
                    dataKey="amount"
                    nameKey="category"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={82}
                    paddingAngle={3}
                  >
                    {categoryData.map((entry, idx) => (
                      <Cell
                        key={entry.category}
                        fill={POWER_BI_COLORS[idx % POWER_BI_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => formatINR(val)} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[10px] font-semibold uppercase text-slate-400">
                  Total Spend
                </span>
                <span className="text-sm font-extrabold text-slate-900">
                  {formatINR(totalAmount, { compact: true })}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              {categoryData.map((item, idx) => (
                <div
                  key={item.category}
                  className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-100 px-3 py-2 text-xs"
                >
                  <span className="flex items-center gap-2 font-semibold text-slate-800 truncate">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{
                        backgroundColor:
                          POWER_BI_COLORS[idx % POWER_BI_COLORS.length],
                      }}
                    />
                    {item.category}
                  </span>
                  <span className="text-right shrink-0">
                    <strong className="text-slate-900">
                      {formatINR(item.amount, { compact: true })}
                    </strong>
                    <span className="text-slate-400 ml-1">({item.pct}%)</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
              <BarChart3 className="h-4 w-4 text-indigo-600" />
              Category-wise Expense Graph
            </h3>
            <p className="text-xs text-slate-500">
              Comparing exact outlay per expense bucket
            </p>
          </div>
        </div>

        {loading ? (
          <div className="h-64 rounded-xl bg-slate-100 animate-pulse" />
        ) : categoryData.length === 0 ? (
          <div className="h-52 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center text-xs text-slate-500">
            Log expenses to generate the comparison bar graph.
          </div>
        ) : (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryData} layout="vertical" margin={{ left: 16, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                />
                <YAxis
                  dataKey="category"
                  type="category"
                  width={96}
                  tick={{ fontSize: 11 }}
                />
                <Tooltip formatter={(val) => formatINR(val)} />
                <Bar dataKey="amount" name="Spent" radius={[0, 6, 6, 0]}>
                  {categoryData.map((entry, idx) => (
                    <Cell
                      key={entry.category}
                      fill={POWER_BI_COLORS[idx % POWER_BI_COLORS.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
