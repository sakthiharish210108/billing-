'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  IndianRupee,
  Landmark,
  Users,
  AlertTriangle,
  TrendingUp,
  Printer,
  Sparkles,
  ArrowRight,
  Cake,
  PieChart as PieChartIcon,
  MessageCircle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import AppShell from '@/components/AppShell';
import InvoicePrintModal from '@/components/InvoicePrintModal';
import BirthdayWishModal from '@/components/BirthdayWishModal';
import { useToast } from '@/components/ToastContext';
import { formatDateIN, formatINR } from '@/lib/gst';

export default function DashboardClient({ user }) {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [data, setData] = useState(null);
  const [activeInvoice, setActiveInvoice] = useState(null);
  const [wishCustomer, setWishCustomer] = useState(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/dashboard');
      const json = await res.json();
      if (!res.ok) {
        showToast({ type: 'error', message: json.error || 'Failed to load dashboard.' });
        return;
      }
      setData(json);
    } catch {
      showToast({ type: 'error', message: 'Network error loading dashboard.' });
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  async function handleLoadDemoData() {
    setSeeding(true);
    try {
      const res = await fetch('/api/seed', { method: 'POST' });
      const json = await res.json();
      if (!res.ok) {
        showToast({ type: 'error', message: json.error || 'Seed failed.' });
        return;
      }
      showToast({ type: 'success', message: json.message });
      await loadDashboard();
    } catch {
      showToast({ type: 'error', message: 'Unable to seed demo data.' });
    } finally {
      setSeeding(false);
    }
  }

  const kpis = data?.kpis || {};
  const isAdmin = user?.role === 'admin';
  const canBill = user?.role === 'admin' || user?.role === 'user';
  const birthdayAlerts = data?.birthdayAlerts || { today: [], upcoming: [] };
  const expenseBreakdown = data?.expenseBreakdown || [];
  const DONUT_COLORS = ['#4f46e5', '#0f766e', '#f59e0b', '#e11d48', '#0284c7', '#7c3aed'];

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">
              Operations Overview
            </h2>
            <p className="text-sm text-slate-500">
              Real-time Bible shop sales, customer billing, GST summary, and net profit
            </p>
          </div>
          {canBill && (
            <div className="flex items-center gap-2">
              <Link
                href="/billing"
                className="inline-flex items-center gap-1.5 rounded-xl gb-accent-btn px-4 py-2 text-xs sm:text-sm font-bold shadow-sm transition"
              >
                New GST Bill
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          )}
        </div>

        {/* Birthday Notification Alert */}
        {!loading &&
          (birthdayAlerts.today?.length > 0 || birthdayAlerts.upcoming?.length > 0) && (
            <div className="rounded-2xl border border-rose-200 bg-gradient-to-r from-rose-50 via-amber-50 to-teal-50 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Cake className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {birthdayAlerts.today?.length > 0
                      ? `Today's Customer Birthday Alert (${birthdayAlerts.today.length})`
                      : `Upcoming Customer Birthdays (${birthdayAlerts.upcoming.length})`}
                  </p>
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {(birthdayAlerts.today?.length > 0
                      ? birthdayAlerts.today
                      : birthdayAlerts.upcoming.slice(0, 3)
                    ).map((c) => (
                      <div
                        key={c._id}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-white/95 border border-rose-200 px-2.5 py-1 text-xs shadow-sm"
                      >
                        <Link
                          href={`/customers/${c._id}`}
                          className="font-semibold text-slate-800 hover:text-indigo-700"
                        >
                          {c.name} <span className="text-slate-400">({c.phone})</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() => setWishCustomer(c)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-2 py-0.5 text-[10px] font-bold transition"
                        >
                          <MessageCircle className="h-3 w-3" />
                          WhatsApp Offer
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <Link
                href="/customers?view=birthdays"
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-3.5 py-2 text-xs font-semibold shrink-0"
              >
                Birthday Details
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}

        {/* Empty State Demo Seeder */}
        {!loading && data?.needsSeed && (
          <div className="rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50 to-teal-50 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-indigo-950">
                Your GLORY BIBLE database is empty
              </h3>
              <p className="text-sm text-slate-600 mt-1">
                Load pre-seeded customers, Bible shop inventory, GST invoices, expenses, and categories with 1 click.
              </p>
            </div>
            <button
              type="button"
              onClick={handleLoadDemoData}
              disabled={seeding}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 text-sm font-semibold shadow-sm disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              {seeding ? 'Loading...' : 'Load Demo Data'}
            </button>
          </div>
        )}

        {/* KPI Cards */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="h-28 rounded-2xl bg-white border border-slate-200 animate-pulse p-5"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
            <KpiCard
              title="Today's Collection"
              value={formatINR(kpis.todaysCollection, { compact: true })}
              icon={IndianRupee}
              accent="indigo"
              subtitle="Gross receipts today"
            />
            <KpiCard
              title="Monthly GST Liability"
              value={formatINR(kpis.monthlyGstLiability, { compact: true })}
              icon={Landmark}
              accent="teal"
              subtitle="18% inclusive GST"
            />
            <KpiCard
              title="Active Customers"
              value={kpis.totalCustomers ?? 0}
              icon={Users}
              accent="amber"
              subtitle={`${kpis.todaysBirthdayCount || 0} birthday(s) today`}
            />
            <KpiCard
              title="Low-Stock Items"
              value={String(kpis.lowStockCount ?? 0)}
              icon={AlertTriangle}
              accent="rose"
              subtitle="Click to open shop stock"
              href="/stock?filter=low"
            />
            <KpiCard
              title="Monthly Net Profit"
              value={formatINR(kpis.monthlyNetProfit, { compact: true })}
              icon={TrendingUp}
              accent="emerald"
              subtitle={`Collections - Expenses`}
            />
          </div>
        )}

        {/* Chart + Low Stock Widget */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Monthly Income vs. Expenses
                </h3>
                <p className="text-xs text-slate-500">
                  Last 6 months collections compared with logged shop expenses
                </p>
              </div>
            </div>
            <div className="h-72 w-full">
              {loading ? (
                <div className="h-full w-full rounded-xl bg-slate-100 animate-pulse" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data?.chartData || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                    <YAxis
                      tick={{ fontSize: 12 }}
                      tickFormatter={(v) => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                    />
                    <Tooltip
                      formatter={(val) => formatINR(val)}
                      contentStyle={{
                        borderRadius: '12px',
                        borderColor: '#e2e8f0',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar
                      dataKey="income"
                      name="Income (Collections)"
                      fill="#4f46e5"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="expenses"
                      name="Expenses"
                      fill="#14b8a6"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
                  <PieChartIcon className="h-4 w-4 text-teal-600" />
                  Expense Mix (Power BI)
                </h3>
                <p className="text-xs text-slate-500">
                  Category spend share
                </p>
              </div>
              <Link
                href="/expenses"
                className="text-xs font-semibold text-indigo-600 hover:underline"
              >
                Analytics
              </Link>
            </div>

            {loading ? (
              <div className="h-56 rounded-xl bg-slate-100 animate-pulse" />
            ) : expenseBreakdown.length === 0 ? (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-500">
                No expenses logged yet.
              </div>
            ) : (
              <>
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={expenseBreakdown}
                        dataKey="amount"
                        nameKey="category"
                        cx="50%"
                        cy="50%"
                        innerRadius={44}
                        outerRadius={72}
                        paddingAngle={3}
                      >
                        {expenseBreakdown.map((entry, idx) => (
                          <Cell
                            key={entry.category}
                            fill={DONUT_COLORS[idx % DONUT_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip formatter={(val) => formatINR(val)} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-1.5 mt-2">
                  {expenseBreakdown.slice(0, 4).map((entry, idx) => (
                    <div
                      key={entry.category}
                      className="flex items-center justify-between text-xs"
                    >
                      <span className="flex items-center gap-2 text-slate-700 truncate">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{
                            backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length],
                          }}
                        />
                        {entry.category}
                      </span>
                      <span className="font-semibold text-slate-900">
                        {formatINR(entry.amount, { compact: true })}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Low Stock Alerts + Recent Invoices */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Low-Stock Alerts
                </h3>
                <p className="text-xs text-slate-500">
                  Items at or below threshold
                </p>
              </div>
              <Link
                href="/stock"
                className="text-xs font-semibold text-indigo-600 hover:underline"
              >
                Manage
              </Link>
            </div>

            <div className="flex-1 space-y-2.5 overflow-y-auto max-h-72">
              {loading ? (
                <div className="h-24 rounded-xl bg-slate-100 animate-pulse" />
              ) : (data?.lowStockItems || []).length === 0 ? (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-xs text-emerald-800 font-medium">
                  All Bible shop products have healthy stock levels.
                </div>
              ) : (
                data.lowStockItems.map((item) => (
                  <Link
                    key={item._id}
                    href={`/stock?filter=low&search=${encodeURIComponent(item.sku)}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100/80 hover:border-rose-300 px-3.5 py-2.5 transition"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {item.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        SKU: {item.sku} · Min: {item.lowStockThreshold} · Tap to restock
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-rose-600 text-white px-2.5 py-0.5 text-xs font-bold">
                      {item.stockQty} left
                    </span>
                  </Link>
                ))
              )}
            </div>
          </div>

        {/* Recent Invoices */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Recent GST Invoices
              </h3>
              <p className="text-xs text-slate-500">
                Click print icon on any bill to view A4 or 80mm thermal GST receipt
              </p>
            </div>
            <Link
              href="/auditor"
              className="text-xs font-semibold text-indigo-600 hover:underline"
            >
              View All in Auditor Hub
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-left">Invoice No</th>
                  <th className="px-4 py-3 text-left">Date</th>
                  <th className="px-4 py-3 text-left">Type</th>
                  <th className="px-4 py-3 text-left">Customer</th>
                  <th className="px-4 py-3 text-left">Mode</th>
                  <th className="px-4 py-3 text-right">Net</th>
                  <th className="px-4 py-3 text-right">GST (18%)</th>
                  <th className="px-4 py-3 text-right">Paid</th>
                  <th className="px-4 py-3 text-center">Print</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.recentInvoices || []).map((inv) => (
                  <tr key={inv._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-indigo-700">
                      {inv.invoiceNo}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {formatDateIN(inv.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                          inv.billType === 'student'
                            ? 'bg-indigo-50 text-indigo-700'
                            : 'bg-teal-50 text-teal-700'
                        }`}
                      >
                        {inv.billType}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {inv.customerName}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {inv.paymentMode}
                    </td>
                    <td className="px-4 py-3 text-right text-xs text-slate-700">
                      {formatINR(inv.netAmount)}
                    </td>
                    <td className="px-4 py-3 text-right text-xs text-slate-700">
                      {formatINR(inv.totalGst)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900">
                      {formatINR(inv.paidAmount)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => setActiveInvoice(inv)}
                        className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"
                        title="View / Print GST Invoice"
                      >
                        <Printer className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
                {!loading && (data?.recentInvoices || []).length === 0 && (
                  <tr>
                    <td
                      colSpan={9}
                      className="px-4 py-8 text-center text-sm text-slate-500"
                    >
                      No invoices recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
        </div>
      </div>

      <InvoicePrintModal
        invoice={activeInvoice}
        onClose={() => setActiveInvoice(null)}
      />

      <BirthdayWishModal
        customer={wishCustomer}
        onClose={() => setWishCustomer(null)}
      />
    </AppShell>
  );
}

function KpiCard({ title, value, subtitle, icon: Icon, accent, href = '' }) {
  const accentMap = {
    indigo: 'bg-indigo-50 text-indigo-600',
    teal: 'bg-teal-50 text-teal-600',
    amber: 'bg-amber-50 text-amber-600',
    rose: 'bg-rose-50 text-rose-600',
    emerald: 'bg-emerald-50 text-emerald-600',
  };

  const cardBody = (
    <div
      className={`bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col justify-between h-full ${
        href ? 'hover:border-indigo-300 hover:shadow-md transition cursor-pointer' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-semibold text-slate-500">{title}</p>
        <div className={`rounded-xl p-2 ${accentMap[accent] || accentMap.indigo}`}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <div className="mt-3">
        <p className="text-xl font-extrabold text-slate-900 tracking-tight">
          {value}
        </p>
        <p className="text-[11px] text-slate-400 mt-0.5">{subtitle}</p>
      </div>
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="block h-full">
        {cardBody}
      </Link>
    );
  }
  return cardBody;
}
