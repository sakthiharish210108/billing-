'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  ReceiptIndianRupee,
  X,
  Cake,
  Phone,
  Mail,
  MapPin,
  ShoppingBag,
  Eye,
  Building2,
  Calendar,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import InvoicePrintModal from '@/components/InvoicePrintModal';
import { useToast } from '@/components/ToastContext';
import { formatDateIN, formatINR } from '@/lib/gst';

const EMPTY_FORM = {
  name: '',
  phone: '',
  email: '',
  dob: '',
  gender: '',
  churchOrOrg: '',
  address: '',
  referenceId: '',
  notes: '',
};

export default function CustomersClient({ user }) {
  const { showToast } = useToast();
  const isAdmin = user?.role === 'admin';
  const canCreateOrEdit = user?.role === 'admin' || user?.role === 'user';

  const [customers, setCustomers] = useState([]);
  const [birthdayAlerts, setBirthdayAlerts] = useState({ today: [], upcoming: [] });
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [activeInvoice, setActiveInvoice] = useState(null);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const q = search ? `?search=${encodeURIComponent(search)}` : '';
      const res = await fetch(`/api/customers${q}`);
      const json = await res.json();
      if (res.ok) {
        setCustomers(json.customers || []);
        setBirthdayAlerts(json.birthdayAlerts || { today: [], upcoming: [] });
      }
    } catch {
      showToast({ type: 'error', message: 'Failed to load customers.' });
    } finally {
      setLoading(false);
    }
  }, [search, showToast]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  function openEdit(c) {
    setEditingId(c._id);
    setForm({
      name: c.name || '',
      phone: c.phone || '',
      email: c.email || '',
      dob: c.dob || '',
      gender: c.gender || '',
      churchOrOrg: c.churchOrOrg || '',
      address: c.address || '',
      referenceId: c.referenceId || '',
      notes: c.notes || '',
    });
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editingId ? `/api/customers/${editingId}` : '/api/customers';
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
        message: editingId ? 'Customer updated.' : 'Customer added.',
      });
      setModalOpen(false);
      await loadCustomers();
    } catch {
      showToast({ type: 'error', message: 'Failed to save customer.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id, name) {
    if (!confirm(`Delete customer "${name}"?`)) return;
    const res = await fetch(`/api/customers/${id}`, { method: 'DELETE' });
    if (res.ok) {
      showToast({ type: 'success', message: 'Customer deleted.' });
      if (selectedCustomer?._id === id) setSelectedCustomer(null);
      await loadCustomers();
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
              Customers &amp; Purchase History
            </h2>
            <p className="text-sm text-slate-500">
              Personal details, DOB birthday notifications, items bought, and total spend
            </p>
          </div>
          {canCreateOrEdit && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 rounded-xl gb-accent-btn px-4 py-2 text-xs sm:text-sm font-bold shadow-sm"
            >
              <Plus className="h-4 w-4" />
              Add Customer
            </button>
          )}
        </div>

        {/* Live Birthday Notifications Banner */}
        {((birthdayAlerts.today?.length || 0) > 0 ||
          (birthdayAlerts.upcoming?.length || 0) > 0) && (
          <div className="rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 via-rose-50/70 to-indigo-50 p-4 shadow-sm space-y-2.5">
            <div className="flex items-center gap-2 text-amber-950 font-extrabold text-sm">
              <Cake className="h-4 w-4 text-rose-600" />
              <span>Birthday Notifications</span>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {(birthdayAlerts.today || []).map((b) => (
                <div
                  key={`t-${b._id}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-white border border-rose-300 px-3.5 py-2 shadow-sm text-xs"
                >
                  <span className="rounded-full bg-rose-600 text-white px-2 py-0.5 text-[10px] font-extrabold uppercase">
                    Today!
                  </span>
                  <span className="font-bold text-slate-900">{b.name}</span>
                  <span className="text-slate-500">· {b.phone}</span>
                  <span className="text-amber-700 font-semibold">
                    ({b.formattedDob})
                  </span>
                  {canCreateOrEdit && (
                    <Link
                      href={`/billing?customerId=${b._id}`}
                      className="rounded-lg bg-indigo-600 text-white px-2 py-1 text-[10px] font-bold hover:bg-indigo-700"
                    >
                      Bill Gift
                    </Link>
                  )}
                </div>
              ))}

              {(birthdayAlerts.upcoming || []).map((b) => (
                <div
                  key={`u-${b._id}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-white border border-amber-200 px-3 py-1.5 text-xs"
                >
                  <span className="rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[10px] font-bold">
                    In {b.daysUntil}d
                  </span>
                  <span className="font-semibold text-slate-800">{b.name}</span>
                  <span className="text-slate-500">({b.formattedDob})</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Search */}
        <div className="relative max-w-md">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, phone, church, or ref ID..."
            className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm shadow-sm focus:border-indigo-500 outline-none"
          />
        </div>

        {/* Customers Table */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-left">Customer</th>
                  <th className="px-4 py-3 text-left">DOB &amp; Address</th>
                  <th className="px-4 py-3 text-left">Things Purchased</th>
                  <th className="px-4 py-3 text-right">Orders</th>
                  <th className="px-4 py-3 text-right">Total Bought (₹)</th>
                  <th className="px-4 py-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                      Loading customers...
                    </td>
                  </tr>
                ) : (
                  customers.map((c) => {
                    const isBdayToday = c.birthdayStatus?.isBirthdayToday;
                    return (
                      <tr key={c._id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <p className="font-bold text-slate-900">{c.name}</p>
                            {isBdayToday && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 text-rose-700 px-2 py-0.5 text-[10px] font-extrabold">
                                <Cake className="h-3 w-3" />
                                B’day Today
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-600 flex items-center gap-1 mt-0.5">
                            <Phone className="h-3 w-3 text-slate-400" />
                            {c.phone}
                          </p>
                          {c.referenceId && (
                            <span className="inline-block mt-1 font-mono text-[10px] text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded">
                              {c.referenceId}
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3 text-xs text-slate-600 max-w-xs">
                          <p className="font-semibold text-slate-800 flex items-center gap-1">
                            <Calendar className="h-3 w-3 text-indigo-500" />
                            {c.formattedDob}
                            {c.birthdayStatus?.age !== null &&
                              ` (${c.birthdayStatus.age} yrs)`}
                          </p>
                          <p className="text-slate-500 truncate mt-0.5">
                            {c.address || 'No address'}
                          </p>
                        </td>

                        <td className="px-4 py-3 text-xs max-w-xs">
                          {c.purchasedItems && c.purchasedItems.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {c.purchasedItems.slice(0, 2).map((it, idx) => (
                                <span
                                  key={`${it.name}-${idx}`}
                                  className="rounded-lg bg-teal-50 border border-teal-200 px-2 py-0.5 text-[11px] font-medium text-teal-900"
                                >
                                  {it.name} ×{it.qty} ({formatINR(it.totalAmount, { compact: true })})
                                </span>
                              ))}
                              {c.purchasedItems.length > 2 && (
                                <span className="text-[11px] font-semibold text-indigo-600">
                                  +{c.purchasedItems.length - 2} more
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400">No purchases yet</span>
                          )}
                        </td>

                        <td className="px-4 py-3 text-right font-semibold text-slate-700">
                          {c.orderCount ?? c.totalOrders ?? 0}
                        </td>

                        <td className="px-4 py-3 text-right">
                          <span className="rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 px-2.5 py-0.5 text-xs font-extrabold">
                            {formatINR(c.computedTotalSpent ?? c.totalSpent ?? 0)}
                          </span>
                        </td>

                        <td className="px-4 py-3">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedCustomer(c)}
                              className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 px-2.5 py-1.5 text-xs font-semibold"
                              title="View Personal Details & Purchases"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Details
                            </button>
                            {canCreateOrEdit && (
                              <>
                                <Link
                                  href={`/billing?customerId=${c._id}`}
                                  className="rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-700 p-1.5"
                                  title="Create GST Bill"
                                >
                                  <ReceiptIndianRupee className="h-4 w-4" />
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => openEdit(c)}
                                  className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                                  title="Edit"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => handleDelete(c._id, c.name)}
                                className="rounded-lg border border-slate-200 p-1.5 text-rose-600 hover:bg-rose-50"
                                title="Delete"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
                {!loading && customers.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      No customers found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Customer Personal Details & Purchase History Modal */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-3xl w-full overflow-hidden my-auto">
            <div className="gb-secondary-surface px-6 py-5 flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-xl font-extrabold">{selectedCustomer.name}</h3>
                  {selectedCustomer.birthdayStatus?.isBirthdayToday && (
                    <span className="rounded-full bg-rose-600 text-white px-2.5 py-0.5 text-[11px] font-bold">
                      Happy Birthday Today!
                    </span>
                  )}
                </div>
                <p className="text-xs opacity-80 mt-1">
                  Ref: {selectedCustomer.referenceId || '—'} · Total Spent:{' '}
                  <strong>
                    {formatINR(
                      selectedCustomer.computedTotalSpent ??
                        selectedCustomer.totalSpent ??
                        0
                    )}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCustomer(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
              {/* Personal Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-50 rounded-2xl border border-slate-200 p-4">
                <div className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 text-indigo-600" />
                  <span className="text-slate-500">Phone:</span>
                  <span className="font-bold text-slate-900">
                    {selectedCustomer.phone}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Cake className="h-3.5 w-3.5 text-rose-600" />
                  <span className="text-slate-500">DOB:</span>
                  <span className="font-bold text-slate-900">
                    {selectedCustomer.formattedDob}
                    {selectedCustomer.birthdayStatus?.age !== null &&
                      ` (${selectedCustomer.birthdayStatus.age} yrs)`}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Mail className="h-3.5 w-3.5 text-indigo-600" />
                  <span className="text-slate-500">Email:</span>
                  <span className="font-semibold text-slate-800">
                    {selectedCustomer.email || '—'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Building2 className="h-3.5 w-3.5 text-teal-600" />
                  <span className="text-slate-500">Church / Group:</span>
                  <span className="font-semibold text-slate-800">
                    {selectedCustomer.churchOrOrg || '—'}
                  </span>
                </div>
                <div className="sm:col-span-2 flex items-start gap-2">
                  <MapPin className="h-3.5 w-3.5 text-indigo-600 mt-0.5 shrink-0" />
                  <span className="text-slate-500">Address:</span>
                  <span className="font-medium text-slate-800">
                    {selectedCustomer.address || '—'}
                  </span>
                </div>
                {selectedCustomer.notes && (
                  <div className="sm:col-span-2 text-slate-600 italic">
                    Notes: {selectedCustomer.notes}
                  </div>
                )}
              </div>

              {/* Things Purchased Summary */}
              <div>
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-3">
                  <ShoppingBag className="h-4 w-4 text-teal-600" />
                  Items Purchased &amp; Total Amount
                </h4>
                <div className="border border-slate-200 rounded-2xl overflow-hidden">
                  <table className="w-full text-xs sm:text-sm">
                    <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-2.5 text-left">Item Name</th>
                        <th className="px-4 py-2.5 text-left">SKU</th>
                        <th className="px-4 py-2.5 text-right">Qty</th>
                        <th className="px-4 py-2.5 text-right">Amount Spent</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(selectedCustomer.purchasedItems || []).map((item, i) => (
                        <tr key={`${item.name}-${i}`}>
                          <td className="px-4 py-2.5 font-semibold text-slate-900">
                            {item.name}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-xs text-slate-500">
                            {item.sku || '—'}
                          </td>
                          <td className="px-4 py-2.5 text-right">{item.qty}</td>
                          <td className="px-4 py-2.5 text-right font-bold text-indigo-700">
                            {formatINR(item.totalAmount)}
                          </td>
                        </tr>
                      ))}
                      {(selectedCustomer.purchasedItems || []).length === 0 && (
                        <tr>
                          <td
                            colSpan={4}
                            className="px-4 py-5 text-center text-xs text-slate-400"
                          >
                            No items purchased yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Individual Invoices */}
              <div>
                <h4 className="text-sm font-bold text-slate-900 mb-2">
                  Invoice History ({selectedCustomer.invoices?.length || 0})
                </h4>
                <div className="space-y-2">
                  {(selectedCustomer.invoices || []).map((inv) => (
                    <div
                      key={inv._id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <span className="font-mono font-bold text-indigo-700">
                          {inv.invoiceNo}
                        </span>
                        <span className="text-slate-500 ml-2">
                          {formatDateIN(inv.createdAt)} · {inv.paymentMode}
                        </span>
                        <p className="text-slate-700 mt-0.5">{inv.courseOrItems}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-slate-900">
                          {formatINR(inv.paidAmount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveInvoice(inv)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 font-semibold text-indigo-700 hover:bg-indigo-50"
                        >
                          Print
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Customer Modal */}
      {modalOpen && canCreateOrEdit && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-lg w-full p-6 my-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900">
                {editingId ? 'Edit Customer Profile' : 'Add New Customer'}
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
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Phone Number
                  </label>
                  <input
                    type="text"
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="7904081930"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Date of Birth (DOB)
                  </label>
                  <input
                    type="date"
                    value={form.dob}
                    onChange={(e) => setForm({ ...form, dob: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Gender
                  </label>
                  <select
                    value={form.gender}
                    onChange={(e) => setForm({ ...form, gender: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none"
                  >
                    <option value="">Select</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Church / Group
                  </label>
                  <input
                    type="text"
                    value={form.churchOrOrg}
                    onChange={(e) =>
                      setForm({ ...form, churchOrOrg: e.target.value })
                    }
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
                    placeholder="CUST-REF-..."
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

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Personal Notes / Preferences
                </label>
                <input
                  type="text"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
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
                  {saving ? 'Saving...' : 'Save Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <InvoicePrintModal
        invoice={activeInvoice}
        onClose={() => setActiveInvoice(null)}
      />
    </AppShell>
  );
}
