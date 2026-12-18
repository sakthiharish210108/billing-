'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import * as XLSX from 'xlsx';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  ReceiptIndianRupee,
  X,
  Cake,
  Phone,
  Eye,
  Calendar,
  SlidersHorizontal,
  RotateCcw,
  Download,
  MessageCircle,
  ChevronUp,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import BirthdayWishModal from '@/components/BirthdayWishModal';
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

const EMPTY_FILTERS = {
  name: '',
  phone: '',
  dobMode: 'all', // 'all' | 'today' | 'upcoming' | 'month-01'..'month-12'
  addressOrChurch: '',
  purchasedItem: '',
  minOrders: '',
  minPrice: '',
  maxPrice: '',
  sortBy: 'recent', // 'recent' | 'name-asc' | 'name-desc' | 'price-desc' | 'price-asc' | 'orders-desc'
};

const MONTHS = [
  ['01', 'Jan'],
  ['02', 'Feb'],
  ['03', 'Mar'],
  ['04', 'Apr'],
  ['05', 'May'],
  ['06', 'Jun'],
  ['07', 'Jul'],
  ['08', 'Aug'],
  ['09', 'Sep'],
  ['10', 'Oct'],
  ['11', 'Nov'],
  ['12', 'Dec'],
];

export default function CustomersClient({ user, initialView = 'all' }) {
  const { showToast } = useToast();
  const isAdmin = user?.role === 'admin';
  const canCreateOrEdit = user?.role === 'admin' || user?.role === 'user';

  const [customers, setCustomers] = useState([]);
  const [birthdayAlerts, setBirthdayAlerts] = useState({ today: [], upcoming: [] });
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Filter toggle button on top-right of the Customer Directory table
  const [showFilters, setShowFilters] = useState(initialView === 'birthdays');
  const [colFilters, setColFilters] = useState({
    ...EMPTY_FILTERS,
    dobMode: initialView === 'birthdays' ? 'upcoming' : 'all',
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [wishCustomer, setWishCustomer] = useState(null);

  const [detailsScrolled, setDetailsScrolled] = useState(false);
  const detailsScrollRef = useRef(null);
  const lastCollapseTsRef = useRef(0);

  function handleDetailsScroll(e) {
    const top = e.currentTarget.scrollTop;
    if (top > 10 && !detailsScrolled) {
      lastCollapseTsRef.current = Date.now();
      setDetailsScrolled(true);
    }
  }

  function handleDetailsWheel(e) {
    const el = detailsScrollRef.current;
    if (!el) return;
    if (
      detailsScrolled &&
      e.deltaY < -6 &&
      el.scrollTop <= 2 &&
      Date.now() - lastCollapseTsRef.current > 350
    ) {
      setDetailsScrolled(false);
    }
  }

  function restoreHeader() {
    setDetailsScrolled(false);
    if (detailsScrollRef.current) {
      detailsScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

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

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (colFilters.name.trim()) count++;
    if (colFilters.phone.trim()) count++;
    if (colFilters.dobMode !== 'all') count++;
    if (colFilters.addressOrChurch.trim()) count++;
    if (colFilters.purchasedItem.trim()) count++;
    if (colFilters.minOrders !== '') count++;
    if (colFilters.minPrice !== '') count++;
    if (colFilters.maxPrice !== '') count++;
    if (colFilters.sortBy !== 'recent') count++;
    return count;
  }, [colFilters]);

  const filteredCustomers = useMemo(() => {
    const fName = colFilters.name.trim().toLowerCase();
    const fPhone = colFilters.phone.trim().toLowerCase();
    const fAddr = colFilters.addressOrChurch.trim().toLowerCase();
    const fItem = colFilters.purchasedItem.trim().toLowerCase();
    const minOrd =
      colFilters.minOrders !== '' ? Number(colFilters.minOrders) : null;
    const minPr =
      colFilters.minPrice !== '' ? Number(colFilters.minPrice) : null;
    const maxPr =
      colFilters.maxPrice !== '' ? Number(colFilters.maxPrice) : null;

    const list = customers.filter((c) => {
      if (fName) {
        const hay = `${c.name || ''} ${c.referenceId || ''}`.toLowerCase();
        if (!hay.includes(fName)) return false;
      }
      if (fPhone && !(c.phone || '').toLowerCase().includes(fPhone)) {
        return false;
      }
      if (colFilters.dobMode === 'today' && !c.birthdayStatus?.isBirthdayToday) {
        return false;
      }
      if (colFilters.dobMode === 'upcoming') {
        const d = c.birthdayStatus?.daysUntil;
        if (d === null || d === undefined || d > 14) return false;
      }
      if (colFilters.dobMode.startsWith('month-')) {
        const mm = colFilters.dobMode.replace('month-', '');
        const dobParts = String(c.dob || '').split('-');
        if (dobParts[1] !== mm) return false;
      }
      if (fAddr) {
        const addrHay = `${c.address || ''} ${c.churchOrOrg || ''}`.toLowerCase();
        if (!addrHay.includes(fAddr)) return false;
      }
      if (fItem) {
        const itemsHay = (c.purchasedItems || [])
          .map((i) => `${i.name} ${i.sku || ''}`)
          .join(' ')
          .toLowerCase();
        if (!itemsHay.includes(fItem)) return false;
      }
      const orders = c.orderCount ?? c.totalOrders ?? 0;
      if (minOrd !== null && Number.isFinite(minOrd) && orders < minOrd) {
        return false;
      }
      const spent = c.computedTotalSpent ?? c.totalSpent ?? 0;
      if (minPr !== null && Number.isFinite(minPr) && spent < minPr) {
        return false;
      }
      if (maxPr !== null && Number.isFinite(maxPr) && spent > maxPr) {
        return false;
      }
      return true;
    });

    const sorted = [...list];
    switch (colFilters.sortBy) {
      case 'name-asc':
        sorted.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        break;
      case 'name-desc':
        sorted.sort((a, b) => (b.name || '').localeCompare(a.name || ''));
        break;
      case 'price-desc':
        sorted.sort(
          (a, b) =>
            (b.computedTotalSpent ?? b.totalSpent ?? 0) -
            (a.computedTotalSpent ?? a.totalSpent ?? 0)
        );
        break;
      case 'price-asc':
        sorted.sort(
          (a, b) =>
            (a.computedTotalSpent ?? a.totalSpent ?? 0) -
            (b.computedTotalSpent ?? b.totalSpent ?? 0)
        );
        break;
      case 'orders-desc':
        sorted.sort(
          (a, b) =>
            (b.orderCount ?? b.totalOrders ?? 0) -
            (a.orderCount ?? a.totalOrders ?? 0)
        );
        break;
      default:
        break;
    }

    return sorted;
  }, [customers, colFilters]);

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
      await loadCustomers();
    } else {
      const json = await res.json();
      showToast({ type: 'error', message: json.error || 'Delete failed.' });
    }
  }

  function handleExportCustomers() {
    if (filteredCustomers.length === 0) {
      showToast({
        type: 'error',
        message: 'No customers in the current list to export.',
      });
      return;
    }

    const rows = filteredCustomers.map((c, idx) => ({
      'S.No': idx + 1,
      Name: c.name || '',
      Phone: c.phone || '',
      Email: c.email || '',
      'Date of Birth': c.formattedDob || c.dob || '',
      Age: c.birthdayStatus?.age ?? '',
      Gender: c.gender || '',
      'Church / Organization': c.churchOrOrg || '',
      Address: c.address || '',
      'Reference ID': c.referenceId || '',
      'Things Purchased':
        (c.purchasedItems || [])
          .map((it) => `${it.name} x${it.qty} (${formatINR(it.totalAmount)})`)
          .join('; ') || 'None',
      Orders: c.orderCount ?? c.totalOrders ?? 0,
      'Total Bought (₹)': Number(
        (c.computedTotalSpent ?? c.totalSpent ?? 0).toFixed(2)
      ),
      'Last Purchase Date': c.lastPurchaseAt ? formatDateIN(c.lastPurchaseAt) : '',
      Notes: c.notes || '',
    }));

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, 'Customers');

    const dateTag = new Date().toISOString().slice(0, 10);
    const isFiltered = activeFilterCount > 0 || search.trim().length > 0;
    const filename = isFiltered
      ? `glory-bible-customers-filtered-${dateTag}.xlsx`
      : `glory-bible-customers-${dateTag}.xlsx`;

    XLSX.writeFile(wb, filename);
    showToast({
      type: 'success',
      message: `Exported ${filteredCustomers.length} customer(s) to Excel.`,
    });
  }

  return (
    <AppShell user={user} lockViewport hideHeader={detailsScrolled}>
      <div className="flex-1 min-h-0 flex flex-col gap-3.5 w-full max-w-full overflow-hidden">
        {/* Top Title + Birthday + Search Header — hidden while scrolling Customer Details List */}
        {!detailsScrolled && (
          <div className="shrink-0 space-y-3">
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
                  className="inline-flex items-center gap-1.5 rounded-xl gb-accent-btn px-4 py-2 text-xs sm:text-sm font-bold shadow-sm self-start sm:self-auto"
                >
                  <Plus className="h-4 w-4" />
                  Add Customer
                </button>
              )}
            </div>

            {/* Live Birthday Notifications Banner — Click any birthday customer to open full details page */}
            {((birthdayAlerts.today?.length || 0) > 0 ||
              (birthdayAlerts.upcoming?.length || 0) > 0) && (
              <div className="rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 via-rose-50/70 to-indigo-50 p-3.5 shadow-sm space-y-2 max-h-32 overflow-y-auto">
            <div className="flex flex-wrap items-center justify-between gap-2 text-amber-950 font-extrabold text-sm">
              <div className="flex items-center gap-2">
                <Cake className="h-4 w-4 text-rose-600" />
                <span>Birthday Notifications (Click customer to open full details)</span>
              </div>
              {colFilters.dobMode !== 'all' && (
                <button
                  type="button"
                  onClick={() =>
                    setColFilters((prev) => ({ ...prev, dobMode: 'all' }))
                  }
                  className="text-xs font-semibold text-indigo-700 hover:underline"
                >
                  Show all customers
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-2.5">
              {(birthdayAlerts.today || []).map((b) => (
                <div
                  key={`t-${b._id}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-white border border-rose-300 px-3.5 py-2 shadow-sm text-xs hover:border-rose-500 transition"
                >
                  <Link
                    href={`/customers/${b._id}`}
                    className="inline-flex items-center gap-2"
                  >
                    <span className="rounded-full bg-rose-600 text-white px-2 py-0.5 text-[10px] font-extrabold uppercase">
                      Today!
                    </span>
                    <span className="font-bold text-slate-900 hover:text-indigo-700 underline-offset-2 hover:underline">
                      {b.name}
                    </span>
                    <span className="text-slate-500">· {b.phone}</span>
                    <span className="text-amber-700 font-semibold">
                      ({b.formattedDob})
                    </span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setWishCustomer(b)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 text-white px-2 py-1 text-[10px] font-bold hover:bg-emerald-700"
                  >
                    <MessageCircle className="h-3 w-3" />
                    Wish &amp; Offer
                  </button>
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
                  className="inline-flex items-center gap-2 rounded-xl bg-white border border-amber-200 hover:border-indigo-300 px-3 py-1.5 text-xs transition"
                >
                  <Link
                    href={`/customers/${b._id}`}
                    className="inline-flex items-center gap-2"
                  >
                    <span className="rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[10px] font-bold">
                      In {b.daysUntil}d
                    </span>
                    <span className="font-semibold text-slate-800 hover:text-indigo-700">
                      {b.name}
                    </span>
                    <span className="text-slate-500">({b.formattedDob})</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setWishCustomer(b)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100 px-2 py-0.5 text-[10px] font-bold"
                  >
                    <MessageCircle className="h-3 w-3" />
                    Offer
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

            {/* Quick Global Search */}
            <div className="relative max-w-md">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, phone, church, or ref ID..."
                className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2 text-sm shadow-sm focus:border-indigo-500 outline-none"
              />
            </div>
          </div>
        )}

        {/* Customers Table Card — Vertical + Horizontal scroll strictly inside this card */}
        <div className="flex-1 min-h-0 flex flex-col bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden w-full">
          {/* Table Toolbar with Top-Right Filter Button */}
          <div className="shrink-0 px-4 sm:px-5 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                Customer Details List
              </h3>
              <p className="text-xs text-slate-500">
                Showing {filteredCustomers.length} of {customers.length} customers
                {activeFilterCount > 0 ? ` · ${activeFilterCount} column filter(s) active` : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {detailsScrolled && (
                <button
                  type="button"
                  onClick={restoreHeader}
                  className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 px-3 py-2 text-xs font-bold text-indigo-700"
                  title="Show top navigation & search header"
                >
                  <ChevronUp className="h-3.5 w-3.5" />
                  Show Header
                </button>
              )}
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={() => setColFilters(EMPTY_FILTERS)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
              )}
              <button
                type="button"
                onClick={handleExportCustomers}
                disabled={loading || filteredCustomers.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 px-3.5 py-2 text-xs font-bold transition disabled:opacity-50"
                title="Export all currently filtered/shown customers to Excel"
              >
                <Download className="h-3.5 w-3.5" />
                <span>
                  Export List ({filteredCustomers.length})
                </span>
              </button>
              <button
                type="button"
                onClick={() => setShowFilters((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                  showFilters || activeFilterCount > 0
                    ? 'gb-accent-btn border-transparent shadow-sm'
                    : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>{showFilters ? 'Hide Filters' : 'Filter'}</span>
                {activeFilterCount > 0 && (
                  <span className="rounded-full bg-white/25 px-1.5 py-0.2 text-[10px] font-extrabold">
                    {activeFilterCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Table-Only Vertical & Horizontal Scroll Container */}
          <div
            ref={detailsScrollRef}
            onScroll={handleDetailsScroll}
            onWheel={handleDetailsWheel}
            className="flex-1 min-h-0 w-full overflow-auto gb-details-scrollbar"
          >
            <table className="w-full min-w-[1060px] text-sm">
              <thead className="sticky top-0 z-10 bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200 shadow-[0_1px_0_0_rgba(226,232,240,1)]">
                <tr>
                  <th className="px-4 py-3 text-left">Customer</th>
                  <th className="px-4 py-3 text-left">Phone</th>
                  <th className="px-4 py-3 text-left">DOB / B&apos;day</th>
                  <th className="px-4 py-3 text-left">Church &amp; Address</th>
                  <th className="px-4 py-3 text-left">Things Purchased</th>
                  <th className="px-4 py-3 text-right">Orders</th>
                  <th className="px-4 py-3 text-right">Total Bought (₹)</th>
                  <th className="px-4 py-3 text-center">Actions</th>
                </tr>

                {/* Per-Column Filter Row — shown ONLY when top-right Filter button is clicked */}
                {showFilters && (
                  <tr className="bg-indigo-50/40 normal-case border-t border-slate-200">
                    <th className="px-3 py-2 align-top">
                      <input
                        type="text"
                        value={colFilters.name}
                        onChange={(e) =>
                          setColFilters((p) => ({ ...p, name: e.target.value }))
                        }
                        placeholder="Filter name/ref..."
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-indigo-500"
                      />
                    </th>
                    <th className="px-3 py-2 align-top">
                      <input
                        type="text"
                        value={colFilters.phone}
                        onChange={(e) =>
                          setColFilters((p) => ({ ...p, phone: e.target.value }))
                        }
                        placeholder="Filter phone..."
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-indigo-500"
                      />
                    </th>
                    <th className="px-3 py-2 align-top">
                      <select
                        value={colFilters.dobMode}
                        onChange={(e) =>
                          setColFilters((p) => ({ ...p, dobMode: e.target.value }))
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-indigo-500"
                      >
                        <option value="all">All Dates</option>
                        <option value="today">Birthday Today</option>
                        <option value="upcoming">Upcoming (14d)</option>
                        {MONTHS.map(([mVal, mName]) => (
                          <option key={mVal} value={`month-${mVal}`}>
                            Month: {mName}
                          </option>
                        ))}
                      </select>
                    </th>
                    <th className="px-3 py-2 align-top">
                      <input
                        type="text"
                        value={colFilters.addressOrChurch}
                        onChange={(e) =>
                          setColFilters((p) => ({
                            ...p,
                            addressOrChurch: e.target.value,
                          }))
                        }
                        placeholder="Filter city/church..."
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-indigo-500"
                      />
                    </th>
                    <th className="px-3 py-2 align-top">
                      <input
                        type="text"
                        value={colFilters.purchasedItem}
                        onChange={(e) =>
                          setColFilters((p) => ({
                            ...p,
                            purchasedItem: e.target.value,
                          }))
                        }
                        placeholder="Filter item bought..."
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-indigo-500"
                      />
                    </th>
                    <th className="px-3 py-2 align-top">
                      <input
                        type="number"
                        min="0"
                        value={colFilters.minOrders}
                        onChange={(e) =>
                          setColFilters((p) => ({
                            ...p,
                            minOrders: e.target.value,
                          }))
                        }
                        placeholder="Min ≥"
                        className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-medium text-right text-slate-800 outline-none focus:border-indigo-500"
                      />
                    </th>
                    <th className="px-3 py-2 align-top space-y-1">
                      <div className="flex gap-1 justify-end">
                        <input
                          type="number"
                          min="0"
                          value={colFilters.minPrice}
                          onChange={(e) =>
                            setColFilters((p) => ({
                              ...p,
                              minPrice: e.target.value,
                            }))
                          }
                          placeholder="Min ₹"
                          className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-right text-slate-800 outline-none focus:border-indigo-500"
                        />
                        <input
                          type="number"
                          min="0"
                          value={colFilters.maxPrice}
                          onChange={(e) =>
                            setColFilters((p) => ({
                              ...p,
                              maxPrice: e.target.value,
                            }))
                          }
                          placeholder="Max ₹"
                          className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-right text-slate-800 outline-none focus:border-indigo-500"
                        />
                      </div>
                    </th>
                    <th className="px-3 py-2 align-top">
                      <select
                        value={colFilters.sortBy}
                        onChange={(e) =>
                          setColFilters((p) => ({ ...p, sortBy: e.target.value }))
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-indigo-500"
                      >
                        <option value="recent">Sort: Recent</option>
                        <option value="name-asc">Name: A → Z</option>
                        <option value="name-desc">Name: Z → A</option>
                        <option value="price-desc">Price: High → Low</option>
                        <option value="price-asc">Price: Low → High</option>
                        <option value="orders-desc">Most Orders</option>
                      </select>
                    </th>
                  </tr>
                )}
              </thead>

              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                      Loading customers...
                    </td>
                  </tr>
                ) : (
                  filteredCustomers.map((c) => {
                    const isBdayToday = c.birthdayStatus?.isBirthdayToday;
                    return (
                      <tr key={c._id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <Link
                              href={`/customers/${c._id}`}
                              className="font-bold text-slate-900 hover:text-indigo-700 hover:underline"
                            >
                              {c.name}
                            </Link>
                            {isBdayToday && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 text-rose-700 px-2 py-0.5 text-[10px] font-extrabold">
                                <Cake className="h-3 w-3" />
                                B’day
                              </span>
                            )}
                          </div>
                          {c.referenceId && (
                            <span className="inline-block mt-1 font-mono text-[10px] text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded">
                              {c.referenceId}
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3 text-xs font-semibold text-slate-700 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1">
                            <Phone className="h-3 w-3 text-slate-400" />
                            {c.phone}
                          </span>
                        </td>

                        <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                          <p className="font-semibold text-slate-800 flex items-center gap-1">
                            <Calendar className="h-3 w-3 text-indigo-500" />
                            {c.formattedDob}
                            {c.birthdayStatus?.age !== null &&
                              ` (${c.birthdayStatus.age} yrs)`}
                          </p>
                        </td>

                        <td className="px-4 py-3 text-xs text-slate-600 max-w-[220px]">
                          {c.churchOrOrg && (
                            <p className="font-semibold text-slate-800 truncate">
                              {c.churchOrOrg}
                            </p>
                          )}
                          <p className="text-slate-500 truncate">
                            {c.address || 'No address'}
                          </p>
                        </td>

                        <td className="px-4 py-3 text-xs max-w-[240px]">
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

                        <td className="px-4 py-3 text-right font-semibold text-slate-700 whitespace-nowrap">
                          {c.orderCount ?? c.totalOrders ?? 0}
                        </td>

                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <span className="rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 px-2.5 py-0.5 text-xs font-extrabold">
                            {formatINR(c.computedTotalSpent ?? c.totalSpent ?? 0)}
                          </span>
                        </td>

                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1.5">
                            <Link
                              href={`/customers/${c._id}`}
                              className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 px-2.5 py-1.5 text-xs font-semibold"
                              title="Open Customer Details Page"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Details
                            </Link>
                            {isBdayToday && (
                              <button
                                type="button"
                                onClick={() => setWishCustomer(c)}
                                className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white p-1.5"
                                title="Send WhatsApp Birthday Wish & Offer"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                              </button>
                            )}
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
                {!loading && filteredCustomers.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                      No matching customers found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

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

      <BirthdayWishModal
        customer={wishCustomer}
        onClose={() => setWishCustomer(null)}
      />
    </AppShell>
  );
}
