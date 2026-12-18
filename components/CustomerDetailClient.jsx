'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Cake,
  Phone,
  Mail,
  MapPin,
  Building2,
  Calendar,
  ShoppingBag,
  ReceiptIndianRupee,
  Printer,
  UserCheck,
  FileText,
  MessageCircle,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import InvoicePrintModal from '@/components/InvoicePrintModal';
import BirthdayWishModal from '@/components/BirthdayWishModal';
import { useToast } from '@/components/ToastContext';
import { formatDateIN, formatINR } from '@/lib/gst';

export default function CustomerDetailClient({ user, customerId }) {
  const { showToast } = useToast();
  const canBill = user?.role === 'admin' || user?.role === 'user';

  const [customer, setCustomer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeInvoice, setActiveInvoice] = useState(null);
  const [wishOpen, setWishOpen] = useState(false);

  const loadCustomer = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/customers/${customerId}`);
      const json = await res.json();
      if (!res.ok) {
        showToast({ type: 'error', message: json.error || 'Customer not found.' });
        return;
      }
      setCustomer(json.customer);
    } catch {
      showToast({ type: 'error', message: 'Failed to load customer details.' });
    } finally {
      setLoading(false);
    }
  }, [customerId, showToast]);

  useEffect(() => {
    loadCustomer();
  }, [loadCustomer]);

  const bday = customer?.birthdayStatus || {};

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/customers"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Customers
          </Link>

          {customer && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setWishOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs sm:text-sm font-bold shadow-sm transition"
              >
                <MessageCircle className="h-4 w-4" />
                Send WhatsApp Birthday Offer
              </button>
              {canBill && (
                <Link
                  href={`/billing?customerId=${customer._id}`}
                  className="inline-flex items-center gap-1.5 rounded-xl gb-accent-btn px-4 py-2 text-xs sm:text-sm font-bold shadow-sm"
                >
                  <ReceiptIndianRupee className="h-4 w-4" />
                  Create New GST Bill
                </Link>
              )}
            </div>
          )}
        </div>

        {loading ? (
          <div className="h-64 rounded-3xl bg-white border border-slate-200 animate-pulse" />
        ) : !customer ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-500">
            Customer record not found.
          </div>
        ) : (
          <>
            {/* Customer Profile Hero Card */}
            <div className="rounded-3xl bg-white border border-slate-200 shadow-sm overflow-hidden">
              <div className="gb-secondary-surface px-6 py-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-2xl font-extrabold">{customer.name}</h2>
                    {bday.isBirthdayToday && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 text-white px-3 py-1 text-xs font-bold shadow">
                        <Cake className="h-3.5 w-3.5" />
                        Birthday Today!
                      </span>
                    )}
                    {!bday.isBirthdayToday &&
                      bday.daysUntil !== null &&
                      bday.daysUntil <= 14 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 text-slate-950 px-3 py-1 text-xs font-bold">
                          <Cake className="h-3.5 w-3.5" />
                          Birthday in {bday.daysUntil} day
                          {bday.daysUntil === 1 ? '' : 's'}
                        </span>
                      )}
                  </div>
                  <p className="text-xs opacity-80 mt-1">
                    Reference ID: {customer.referenceId || '—'} ·{' '}
                    {customer.churchOrOrg || 'Individual Customer'}
                  </p>
                </div>

                <div className="flex gap-3">
                  <div className="rounded-2xl bg-white/10 border border-white/15 px-4 py-2.5 text-center">
                    <p className="text-[10px] uppercase font-bold opacity-75">
                      Total Orders
                    </p>
                    <p className="text-lg font-extrabold">
                      {customer.orderCount ?? customer.totalOrders ?? 0}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white/10 border border-white/15 px-4 py-2.5 text-center">
                    <p className="text-[10px] uppercase font-bold opacity-75">
                      Total Bought
                    </p>
                    <p className="text-lg font-extrabold">
                      {formatINR(
                        customer.computedTotalSpent ?? customer.totalSpent ?? 0
                      )}
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                <InfoItem icon={Phone} label="Phone Number" value={customer.phone} />
                <InfoItem
                  icon={Mail}
                  label="Email Address"
                  value={customer.email || 'Not provided'}
                />
                <InfoItem
                  icon={Calendar}
                  label="Date of Birth"
                  value={`${customer.formattedDob || 'Not set'}${
                    bday.age !== null ? ` (${bday.age} years)` : ''
                  }`}
                />
                <InfoItem
                  icon={UserCheck}
                  label="Gender"
                  value={customer.gender || 'Not specified'}
                />
                <InfoItem
                  icon={Building2}
                  label="Church / Group"
                  value={customer.churchOrOrg || 'Not specified'}
                />
                <InfoItem
                  icon={MapPin}
                  label="Address"
                  value={customer.address || 'Not provided'}
                />
              </div>

              {customer.notes && (
                <div className="mx-6 mb-6 rounded-2xl bg-slate-50 border border-slate-200 px-4 py-3 text-xs text-slate-700 flex items-start gap-2">
                  <FileText className="h-4 w-4 text-indigo-500 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-slate-900">Notes: </span>
                    {customer.notes}
                  </div>
                </div>
              )}
            </div>

            {/* Purchased Things Summary */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <ShoppingBag className="h-4 w-4 text-teal-600" />
                Things Purchased ({customer.purchasedItems?.length || 0} items)
              </h3>

              {(customer.purchasedItems || []).length === 0 ? (
                <p className="text-xs text-slate-400">
                  No purchases recorded for this customer yet.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {customer.purchasedItems.map((it, idx) => (
                    <div
                      key={`${it.name}-${idx}`}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 truncate">
                          {it.name}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {it.sku || 'Shop Item'} · Qty bought: {it.qty}
                        </p>
                      </div>
                      <span className="rounded-lg bg-teal-50 border border-teal-200 text-teal-800 px-2.5 py-1 text-xs font-extrabold shrink-0">
                        {formatINR(it.totalAmount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Invoice History Table */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h3 className="text-base font-bold text-slate-900">
                  Customer Invoices ({customer.invoices?.length || 0})
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm min-w-[680px]">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3 text-left">Invoice No</th>
                      <th className="px-4 py-3 text-left">Date</th>
                      <th className="px-4 py-3 text-left">Items</th>
                      <th className="px-4 py-3 text-left">Mode</th>
                      <th className="px-4 py-3 text-right">Amount</th>
                      <th className="px-4 py-3 text-center">Print</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(customer.invoices || []).map((inv) => (
                      <tr key={inv._id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono text-xs font-bold text-indigo-700">
                          {inv.invoiceNo}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {formatDateIN(inv.createdAt)}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-800">
                          {inv.courseOrItems}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {inv.paymentMode}
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-slate-900">
                          {formatINR(inv.paidAmount)}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <button
                            type="button"
                            onClick={() => setActiveInvoice(inv)}
                            className="rounded-lg border border-slate-200 p-1.5 text-indigo-700 hover:bg-indigo-50"
                            title="Print Invoice"
                          >
                            <Printer className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {(customer.invoices || []).length === 0 && (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-4 py-8 text-center text-xs text-slate-400"
                        >
                          No invoices yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>

      <InvoicePrintModal
        invoice={activeInvoice}
        onClose={() => setActiveInvoice(null)}
      />

      <BirthdayWishModal
        customer={wishOpen ? customer : null}
        onClose={() => setWishOpen(false)}
      />
    </AppShell>
  );
}

function InfoItem({ icon: Icon, label, value }) {
  return (
    <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex items-start gap-2.5">
      <Icon className="h-4 w-4 text-indigo-600 mt-0.5 shrink-0" />
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase text-slate-400">{label}</p>
        <p className="font-semibold text-slate-900 break-words mt-0.5">{value}</p>
      </div>
    </div>
  );
}
