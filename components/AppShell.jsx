'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  ReceiptIndianRupee,
  Users,
  Package,
  Wallet,
  ClipboardCheck,
  UserCog,
  ChevronDown,
  Plus,
  Menu,
  X,
  Tag,
  Cake,
  Phone,
  Bell,
  LogOut,
  MessageCircle,
} from 'lucide-react';
import { useToast } from '@/components/ToastContext';
import ProfileMenu from '@/components/ProfileMenu';
import BrandLogo from '@/components/BrandLogo';
import BirthdayWishModal from '@/components/BirthdayWishModal';

const NAV_ITEMS = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/billing', label: 'GST Billing', icon: ReceiptIndianRupee },
  { href: '/customers', label: 'Customers', icon: Users },
  { href: '/stock', label: 'Bible Shop Stock', icon: Package },
  { href: '/expenses', label: 'Expenses', icon: Wallet },
  { href: '/users', label: 'Users & QR', icon: UserCog },
  { href: '/auditor', label: 'Auditor Hub', icon: ClipboardCheck },
];

export default function AppShell({ user, children, onCategoryCreated }) {
  const pathname = usePathname();
  const router = useRouter();
  const { showToast } = useToast();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [categories, setCategories] = useState([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatType, setNewCatType] = useState('shop');
  const [savingCat, setSavingCat] = useState(false);

  const [birthdayAlerts, setBirthdayAlerts] = useState({
    today: [],
    upcoming: [],
  });
  const [bdayOpen, setBdayOpen] = useState(false);
  const [wishCustomer, setWishCustomer] = useState(null);

  const dropdownRef = useRef(null);
  const bdayRef = useRef(null);
  const isAdmin = user?.role === 'admin';

  const loadTopbarData = useCallback(async () => {
    try {
      const [catRes, custRes] = await Promise.all([
        fetch('/api/categories'),
        fetch('/api/customers'),
      ]);
      if (catRes.ok) {
        const data = await catRes.json();
        setCategories(data.categories || []);
      }
      if (custRes.ok) {
        const custJson = await custRes.json();
        if (custJson.birthdayAlerts) {
          setBirthdayAlerts(custJson.birthdayAlerts);
        }
      }
    } catch {
      // Ignore transient load error in topbar
    }
  }, []);

  useEffect(() => {
    loadTopbarData();
  }, [loadTopbarData]);

  useEffect(() => {
    function handleOutsideClick(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
      if (bdayRef.current && !bdayRef.current.contains(e.target)) {
        setBdayOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  async function handleSignOut() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  async function handleAddCategory(e) {
    e.preventDefault();
    if (!newCatName.trim()) return;
    setSavingCat(true);
    try {
      const res = await fetch('/api/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newCatName.trim(), type: newCatType }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast({ type: 'error', message: data.error || 'Could not add category.' });
        return;
      }
      showToast({
        type: 'success',
        message: `Category "${data.category.name}" added.`,
      });
      setNewCatName('');
      setAddModalOpen(false);
      await loadTopbarData();
      if (onCategoryCreated) onCategoryCreated(data.category);
    } catch {
      showToast({ type: 'error', message: 'Failed to save category.' });
    } finally {
      setSavingCat(false);
    }
  }

  function handleSelectCategory(cat) {
    setSelectedCategory(cat);
    setDropdownOpen(false);
    if (cat.type === 'shop') {
      router.push(`/stock?categoryId=${cat._id}`);
    } else if (cat.type === 'expense') {
      router.push(`/expenses?category=${encodeURIComponent(cat.name)}`);
    } else {
      router.push('/customers');
    }
  }

  const totalBdayCount =
    (birthdayAlerts.today?.length || 0) + (birthdayAlerts.upcoming?.length || 0);

  return (
    <div className="min-h-screen flex gb-shell-canvas overflow-x-hidden">
      {/* Desktop Sidebar — sticky full viewport height with scrollable nav */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:sticky lg:top-0 lg:h-screen lg:overflow-hidden gb-sidebar shrink-0">
        <div className="flex items-center gap-3 px-5 py-4 border-b border-current/10 shrink-0">
          <BrandLogo size="md" />
          <div className="min-w-0">
            <h1 className="text-base font-extrabold tracking-tight truncate">
              GLORY BIBLE
            </h1>
            <p className="text-[11px] opacity-75 leading-tight">
              Shop &amp; Customer GST
            </p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            const isCustomers = item.href === '/customers';
            return (
              <div key={item.href} className="space-y-1">
                <Link
                  href={item.href}
                  className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                    active ? 'gb-sidebar-link-active' : 'gb-sidebar-link'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>

                {isCustomers && (
                  <div className="pl-6 space-y-0.5">
                    <Link
                      href="/customers?view=birthdays"
                      className={`flex items-center justify-between rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                        pathname.startsWith('/customers/')
                          ? 'gb-sidebar-link-active'
                          : 'gb-sidebar-link opacity-90'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        <Cake className="h-3.5 w-3.5 shrink-0" />
                        <span>Details &amp; Birthdays</span>
                      </span>
                      {totalBdayCount > 0 && (
                        <span className="rounded-full bg-rose-500 text-white px-1.5 py-0.2 text-[10px] font-bold">
                          {totalBdayCount}
                        </span>
                      )}
                    </Link>
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="p-3 border-t border-current/10 space-y-2.5 shrink-0">
          <button
            type="button"
            onClick={handleSignOut}
            className="group w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold gb-sidebar-link border border-current/15 hover:bg-rose-600 hover:text-white hover:border-rose-600 transition"
          >
            <LogOut className="h-4 w-4 shrink-0 text-rose-500 group-hover:text-white transition" />
            <span>Sign Out</span>
          </button>
          <div className="px-2 pt-1 text-[11px] opacity-70">
            <p className="font-semibold">Inclusive 18% GST Engine</p>
            <p className="mt-0.5">CGST 9% + SGST 9% Auto-Split</p>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-64 h-full max-h-screen gb-sidebar flex flex-col z-50 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-current/10 shrink-0">
              <div className="flex items-center gap-2.5">
                <BrandLogo size="sm" />
                <span className="font-extrabold text-sm">GLORY BIBLE</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-1 opacity-80 hover:opacity-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === '/'
                    ? pathname === '/'
                    : pathname === item.href || pathname.startsWith(`${item.href}/`);
                const isCustomers = item.href === '/customers';
                return (
                  <div key={item.href} className="space-y-1">
                    <Link
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold ${
                        active ? 'gb-sidebar-link-active' : 'gb-sidebar-link'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </Link>
                    {isCustomers && (
                      <div className="pl-6">
                        <Link
                          href="/customers?view=birthdays"
                          onClick={() => setMobileOpen(false)}
                          className="flex items-center justify-between rounded-lg px-3 py-1.5 text-xs font-medium gb-sidebar-link opacity-90"
                        >
                          <span className="inline-flex items-center gap-2">
                            <Cake className="h-3.5 w-3.5" />
                            <span>Details &amp; Birthdays</span>
                          </span>
                          {totalBdayCount > 0 && (
                            <span className="rounded-full bg-rose-500 text-white px-1.5 text-[10px] font-bold">
                              {totalBdayCount}
                            </span>
                          )}
                        </Link>
                      </div>
                    )}
                  </div>
                );
              })}
            </nav>
            <div className="p-3 border-t border-current/10">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  handleSignOut();
                }}
                className="group w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold gb-sidebar-link border border-current/15 hover:bg-rose-600 hover:text-white hover:border-rose-600 transition"
              >
                <LogOut className="h-4 w-4 shrink-0 text-rose-500 group-hover:text-white transition" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
        {/* Top Navigation Bar — scrolls naturally with page so top search & header move out of the way on scroll */}
        <header className="no-print relative z-40 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Dynamic Categories Dropdown */}
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setDropdownOpen((o) => !o)}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 transition"
              >
                <Tag className="h-4 w-4 text-indigo-600" />
                <span>
                  {selectedCategory
                    ? selectedCategory.name
                    : `Categories (${categories.length})`}
                </span>
                <ChevronDown className="h-4 w-4 text-slate-400" />
              </button>

              {dropdownOpen && (
                <div className="absolute left-0 mt-2 w-72 rounded-2xl bg-white border border-slate-200 shadow-xl py-2 z-50">
                  <div className="px-3.5 py-1.5 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      MongoDB Categories
                    </span>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setDropdownOpen(false);
                          setAddModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Category
                      </button>
                    )}
                  </div>
                  <div className="max-h-64 overflow-y-auto py-1">
                    {categories.length === 0 ? (
                      <p className="px-4 py-3 text-xs text-slate-500">
                        No categories yet. Seed demo data or add one.
                      </p>
                    ) : (
                      categories.map((cat) => (
                        <button
                          key={cat._id}
                          type="button"
                          onClick={() => handleSelectCategory(cat)}
                          className="w-full px-4 py-2 text-left text-sm hover:bg-indigo-50 flex items-center justify-between transition"
                        >
                          <span className="font-medium text-slate-800">
                            {cat.name}
                          </span>
                          <span className="text-[10px] font-semibold uppercase rounded-full px-2 py-0.5 bg-slate-100 text-slate-600">
                            {cat.type}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={() => setAddModalOpen(true)}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl gb-accent-btn px-3 py-2 text-xs font-bold shadow-sm transition"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Category
              </button>
            )}
          </div>

          {/* Top-Right Birthday Notification Bell + Profile Section */}
          <div className="flex items-center gap-2.5">
            <div className="relative" ref={bdayRef}>
              <button
                type="button"
                onClick={() => setBdayOpen((o) => !o)}
                className={`relative inline-flex items-center gap-1.5 rounded-2xl border px-3 py-2 text-xs font-bold transition ${
                  (birthdayAlerts.today?.length || 0) > 0
                    ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
                title="Customer Birthday Notifications"
              >
                {(birthdayAlerts.today?.length || 0) > 0 ? (
                  <Cake className="h-4 w-4 text-amber-600 animate-bounce" />
                ) : (
                  <Bell className="h-4 w-4 text-slate-500" />
                )}
                <span className="hidden md:inline">Birthdays</span>
                {totalBdayCount > 0 && (
                  <span className="rounded-full bg-rose-600 text-white px-1.5 py-0.2 text-[10px] font-extrabold">
                    {totalBdayCount}
                  </span>
                )}
              </button>

              {bdayOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden z-50">
                  <div className="px-4 py-3 bg-gradient-to-r from-amber-500 to-rose-500 text-white flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Cake className="h-4 w-4" />
                      <span className="text-xs font-extrabold uppercase tracking-wider">
                        Customer Birthday Alerts
                      </span>
                    </div>
                    <Link
                      href="/customers?view=birthdays"
                      onClick={() => setBdayOpen(false)}
                      className="text-[11px] underline font-semibold"
                    >
                      View All
                    </Link>
                  </div>

                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                    {(birthdayAlerts.today || []).map((b) => (
                      <div
                        key={`today-${b._id}`}
                        className="px-4 py-3 bg-amber-50/70 flex items-center justify-between gap-2 hover:bg-amber-100/70 transition"
                      >
                        <Link
                          href={`/customers/${b._id}`}
                          onClick={() => setBdayOpen(false)}
                          className="min-w-0 flex-1"
                        >
                          <span className="inline-block rounded-full bg-rose-600 text-white px-2 py-0.5 text-[10px] font-bold uppercase mb-1">
                            Birthday Today!
                          </span>
                          <p className="text-sm font-bold text-slate-900 hover:text-indigo-700 truncate">
                            {b.name}
                          </p>
                          <p className="text-xs text-slate-600 flex items-center gap-1 mt-0.5">
                            <Phone className="h-3 w-3" />
                            {b.phone} · {b.formattedDob}
                          </p>
                        </Link>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setBdayOpen(false);
                              setWishCustomer(b);
                            }}
                            className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 text-white px-2.5 py-1.5 text-[11px] font-bold hover:bg-emerald-700"
                            title="Choose offer & send WhatsApp birthday wish"
                          >
                            <MessageCircle className="h-3 w-3" />
                            Wish
                          </button>
                          <Link
                            href={`/billing?customerId=${b._id}`}
                            onClick={() => setBdayOpen(false)}
                            className="rounded-xl bg-indigo-600 text-white px-2.5 py-1.5 text-[11px] font-semibold hover:bg-indigo-700"
                          >
                            Bill
                          </Link>
                        </div>
                      </div>
                    ))}

                    {(birthdayAlerts.upcoming || []).map((b) => (
                      <div
                        key={`up-${b._id}`}
                        className="px-4 py-3 flex items-center justify-between gap-2 hover:bg-slate-50 transition"
                      >
                        <Link
                          href={`/customers/${b._id}`}
                          onClick={() => setBdayOpen(false)}
                          className="min-w-0 flex-1"
                        >
                          <p className="text-xs font-bold text-slate-900 hover:text-indigo-700 truncate">
                            {b.name}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {b.phone} · {b.formattedDob}
                          </p>
                        </Link>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="rounded-full bg-indigo-50 text-indigo-700 px-2 py-0.5 text-[10px] font-bold">
                            In {b.daysUntil}d
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setBdayOpen(false);
                              setWishCustomer(b);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100 px-2 py-1 text-[10px] font-bold"
                            title="Choose offer & send WhatsApp wish"
                          >
                            <MessageCircle className="h-3 w-3" />
                            Offer
                          </button>
                        </div>
                      </div>
                    ))}

                    {totalBdayCount === 0 && (
                      <p className="px-4 py-6 text-center text-xs text-slate-400">
                        No customer birthdays today or in the next 14 days.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            <ProfileMenu user={user} onSignOut={handleSignOut} />
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto overflow-x-hidden gb-page-header">
          {children}
        </main>
      </div>

      {/* Add Category Modal */}
      {addModalOpen && isAdmin && (
        <div className="no-print fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900">
                Add Dynamic Category
              </h3>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddCategory} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Category Name
                </label>
                <input
                  type="text"
                  required
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="e.g., Concordances, Gift Sets"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Category Type
                </label>
                <select
                  value={newCatType}
                  onChange={(e) => setNewCatType(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none"
                >
                  <option value="shop">Shop Inventory</option>
                  <option value="expense">Shop Expenses</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingCat}
                  className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-xs font-semibold disabled:opacity-60"
                >
                  {savingCat ? 'Saving...' : 'Save Category'}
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
    </div>
  );
}
