'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Users,
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  Printer,
  CheckCircle2,
  Lock,
  Search,
  Package,
  X,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import InvoicePrintModal from '@/components/InvoicePrintModal';
import { useToast } from '@/components/ToastContext';
import { calculateInclusiveGst, formatDateIN, formatINR } from '@/lib/gst';

const PAYMENT_MODES = ['Cash', 'UPI', 'Card', 'Bank Transfer'];
const PRODUCTS_PAGE_SIZE = 20;

function normalizePhone(val) {
  return String(val || '').replace(/\D/g, '').slice(-10);
}

export default function BillingClient({ user, initialCustomerId = '' }) {
  const { showToast } = useToast();
  const canBill = user?.role === 'admin' || user?.role === 'user';

  const [customers, setCustomers] = useState([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState(initialCustomerId);
  const [products, setProducts] = useState([]);
  const [productPage, setProductPage] = useState(1);
  const [hasMoreProducts, setHasMoreProducts] = useState(false);
  const [totalProducts, setTotalProducts] = useState(0);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [loadingMoreProducts, setLoadingMoreProducts] = useState(false);

  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [activeInvoice, setActiveInvoice] = useState(null);

  // Shop & customer bill state — phone entered first for auto-detection
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerDob, setCustomerDob] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerChurch, setCustomerChurch] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [phoneMatchStatus, setPhoneMatchStatus] = useState('idle'); // 'idle' | 'existing' | 'new'
  const [matchedCustomerInfo, setMatchedCustomerInfo] = useState(null);

  const [shopPaymentMode, setShopPaymentMode] = useState('Cash');
  const [shopRefId, setShopRefId] = useState('');
  const [productQuery, setProductQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [cart, setCart] = useState([]);
  const searchBoxRef = useRef(null);

  useEffect(() => {
    function handleOutsideClick(e) {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setSearchFocused(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const loadProductsPage = useCallback(async ({ pageNum = 1, query = '', append = false } = {}) => {
    if (append) {
      setLoadingMoreProducts(true);
    } else {
      setLoadingProducts(true);
    }
    try {
      const params = new URLSearchParams({
        page: String(pageNum),
        limit: String(PRODUCTS_PAGE_SIZE),
      });
      if (query.trim()) params.set('search', query.trim());
      const res = await fetch(`/api/products?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) return;

      const batch = json.products || [];
      setProducts((prev) => {
        if (!append) return batch;
        const seen = new Set(prev.map((p) => p._id));
        return [...prev, ...batch.filter((p) => !seen.has(p._id))];
      });
      setProductPage(pageNum);
      setHasMoreProducts(Boolean(json.hasMore));
      setTotalProducts(json.total ?? batch.length);
    } catch {
      // Ignore transient query errors
    } finally {
      setLoadingProducts(false);
      setLoadingMoreProducts(false);
    }
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, iRes] = await Promise.all([
        fetch('/api/customers'),
        fetch('/api/invoices'),
      ]);
      const [cJson, iJson] = await Promise.all([
        cRes.json(),
        iRes.json(),
      ]);

      const loadedCustomers = cJson.customers || [];
      setCustomers(loadedCustomers);
      setInvoices(iJson.invoices || []);

      if (initialCustomerId) {
        const pre = loadedCustomers.find((c) => c._id === initialCustomerId);
        if (pre) {
          setSelectedCustomerId(pre._id);
          setCustomerName(pre.name || '');
          setCustomerPhone(pre.phone || '');
          setCustomerDob(pre.dob || '');
          setCustomerEmail(pre.email || '');
          setCustomerChurch(pre.churchOrOrg || '');
          setCustomerAddress(pre.address || '');
          setPhoneMatchStatus('existing');
          setMatchedCustomerInfo(pre);
        }
      }
    } catch {
      showToast({ type: 'error', message: 'Failed to load billing data.' });
    } finally {
      setLoading(false);
    }
  }, [initialCustomerId, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Debounced server-side product search so 1000+ products scroll-load cleanly
  useEffect(() => {
    const timer = setTimeout(() => {
      loadProductsPage({ pageNum: 1, query: productQuery, append: false });
    }, 180);
    return () => clearTimeout(timer);
  }, [productQuery, loadProductsPage]);

  function handleProductsScroll(e) {
    const el = e.currentTarget;
    if (!hasMoreProducts || loadingMoreProducts || loadingProducts) return;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 48) {
      loadProductsPage({
        pageNum: productPage + 1,
        query: productQuery,
        append: true,
      });
    }
  }

  function applyMatchedCustomer(found) {
    setSelectedCustomerId(found._id);
    setCustomerName(found.name || '');
    setCustomerPhone(found.phone || '');
    setCustomerDob(found.dob || '');
    setCustomerEmail(found.email || '');
    setCustomerChurch(found.churchOrOrg || '');
    setCustomerAddress(found.address || '');
    setPhoneMatchStatus('existing');
    setMatchedCustomerInfo(found);
  }

  function handlePhoneChange(rawPhone) {
    setCustomerPhone(rawPhone);
    const digits = normalizePhone(rawPhone);
    if (digits.length < 7) {
      setPhoneMatchStatus('idle');
      setMatchedCustomerInfo(null);
      if (selectedCustomerId) {
        setSelectedCustomerId('');
      }
      return;
    }

    const exact = customers.find((c) => normalizePhone(c.phone) === digits);
    if (exact) {
      applyMatchedCustomer(exact);
      return;
    }

    if (digits.length >= 10) {
      // Clear auto-filled fields only if we previously matched another customer
      if (phoneMatchStatus === 'existing') {
        setCustomerName('');
        setCustomerDob('');
        setCustomerEmail('');
        setCustomerChurch('');
        setCustomerAddress('');
      }
      setSelectedCustomerId('');
      setMatchedCustomerInfo(null);
      setPhoneMatchStatus('new');
    } else {
      setPhoneMatchStatus('idle');
      setMatchedCustomerInfo(null);
    }
  }

  function handleSelectCustomer(id) {
    setSelectedCustomerId(id);
    if (!id) {
      setCustomerName('');
      setCustomerPhone('');
      setCustomerDob('');
      setCustomerEmail('');
      setCustomerChurch('');
      setCustomerAddress('');
      setPhoneMatchStatus('idle');
      setMatchedCustomerInfo(null);
      return;
    }
    const found = customers.find((c) => c._id === id);
    if (found) {
      applyMatchedCustomer(found);
    }
  }

  const shopGrossTotal = useMemo(
    () =>
      Number(
        cart
          .reduce((sum, item) => sum + item.sellingPrice * item.qty, 0)
          .toFixed(2)
      ),
    [cart]
  );

  const shopGst = useMemo(
    () => calculateInclusiveGst(shopGrossTotal),
    [shopGrossTotal]
  );

  // Detect matching products from first 1-3+ letters and float prefix matches to the top
  const rankedProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    if (!q) {
      return [...products].sort((a, b) => (b.stockQty > 0) - (a.stockQty > 0));
    }

    const scored = [];
    for (const p of products) {
      const nameLower = (p.name || '').toLowerCase();
      const skuLower = (p.sku || '').toLowerCase();
      const words = nameLower.split(/\s+/);

      let rank = -1;
      if (nameLower.startsWith(q) || skuLower.startsWith(q)) {
        rank = 3; // Exact prefix match floats to the top
      } else if (words.some((w) => w.startsWith(q))) {
        rank = 2; // Word-start match
      } else if (nameLower.includes(q) || skuLower.includes(q)) {
        rank = 1; // Partial substring match
      }

      if (rank > 0) {
        scored.push({ product: p, rank });
      }
    }

    scored.sort((a, b) => {
      if (b.rank !== a.rank) return b.rank - a.rank;
      if ((b.product.stockQty > 0) !== (a.product.stockQty > 0)) {
        return (b.product.stockQty > 0 ? 1 : 0) - (a.product.stockQty > 0 ? 1 : 0);
      }
      return a.product.name.localeCompare(b.product.name);
    });

    return scored.map((s) => s.product);
  }, [products, productQuery]);

  function addProductToCart(productId) {
    const product = products.find((p) => p._id === productId);
    if (!product) return;
    if (product.stockQty <= 0) {
      showToast({
        type: 'error',
        message: `"${product.name}" is out of stock.`,
      });
      return;
    }

    setCart((prev) => {
      const existing = prev.find((c) => c.productId === product._id);
      if (existing) {
        if (existing.qty >= product.stockQty) {
          showToast({
            type: 'error',
            message: `Max available stock (${product.stockQty}) reached.`,
          });
          return prev;
        }
        return prev.map((c) =>
          c.productId === product._id ? { ...c, qty: c.qty + 1 } : c
        );
      }
      return [
        ...prev,
        {
          productId: product._id,
          name: product.name,
          sku: product.sku,
          sellingPrice: product.sellingPrice,
          maxStock: product.stockQty,
          qty: 1,
        },
      ];
    });
    setProductQuery('');
    setSearchFocused(false);
  }

  function updateCartQty(productId, delta) {
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.productId !== productId) return c;
          const next = c.qty + delta;
          if (next > c.maxStock) {
            showToast({
              type: 'error',
              message: `Only ${c.maxStock} counts available for ${c.name}.`,
            });
            return c;
          }
          return { ...c, qty: next };
        })
        .filter((c) => c.qty > 0)
    );
  }

  async function handleShopSubmit(e) {
    e.preventDefault();
    if (!canBill) return;
    if (cart.length === 0) {
      showToast({ type: 'error', message: 'Add at least one item to bill.' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          billType: 'shop',
          customerId: selectedCustomerId || undefined,
          customerName: customerName.trim() || 'Walk-in Customer',
          phone: customerPhone.trim(),
          dob: customerDob,
          email: customerEmail.trim(),
          churchOrOrg: customerChurch.trim(),
          address: customerAddress.trim(),
          paymentMode: shopPaymentMode,
          referenceId: shopRefId.trim(),
          items: cart.map((c) => ({ productId: c.productId, qty: c.qty })),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast({ type: 'error', message: json.error || 'Shop billing failed.' });
        return;
      }

      showToast({
        type: 'success',
        message: json.newCustomerCreated
          ? `Invoice ${json.invoice.invoiceNo} created & new customer added to Customers!`
          : `Invoice ${json.invoice.invoiceNo} created & stock deducted!`,
      });
      setCart([]);
      setSelectedCustomerId('');
      setCustomerName('');
      setCustomerPhone('');
      setCustomerDob('');
      setCustomerEmail('');
      setCustomerChurch('');
      setCustomerAddress('');
      setPhoneMatchStatus('idle');
      setMatchedCustomerInfo(null);
      setShopRefId('');
      setActiveInvoice(json.invoice);
      await Promise.all([
        loadData(),
        loadProductsPage({ pageNum: 1, query: productQuery, append: false }),
      ]);
    } catch {
      showToast({ type: 'error', message: 'Failed to generate shop bill.' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">
              Customer & Shop GST Billing
            </h2>
            <p className="text-sm text-slate-500">
              Inclusive 18% GST auto-split (CGST 9% + SGST 9%) with sequential invoices & stock deduction
            </p>
          </div>

          <div className="inline-flex items-center gap-2 rounded-xl bg-white border border-slate-200 px-3.5 py-2 shadow-sm text-xs font-semibold text-teal-800">
            <ShoppingBag className="h-4 w-4 text-teal-600" />
            GLORY BIBLE POS Counter
          </div>
        </div>

        {!canBill && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 flex items-center gap-2.5 text-xs sm:text-sm text-amber-900 font-medium">
            <Lock className="h-4 w-4 shrink-0 text-amber-700" />
            Read-only Auditor access: You can inspect and print existing GST invoices below, but creating new bills is restricted to Admin and Desk Users.
          </div>
        )}

        {canBill && (
          <form
            onSubmit={handleShopSubmit}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
          >
            {/* LEFT SIDE: Smart Item Detection + Cart + Amount & GST */}
            <div className="lg:col-span-7 space-y-5">
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-4">
                <div className="relative" ref={searchBoxRef}>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-700">
                      Search & Select Product (Type first 2–3 letters)
                    </label>
                    <span className="text-[11px] font-medium text-teal-700">
                      Top match auto-detected
                    </span>
                  </div>

                  <div className="relative">
                    <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={productQuery}
                      onFocus={() => setSearchFocused(true)}
                      onChange={(e) => {
                        setProductQuery(e.target.value);
                        setSearchFocused(true);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && rankedProducts.length > 0) {
                          e.preventDefault();
                          const firstAvailable =
                            rankedProducts.find((p) => p.stockQty > 0) ||
                            rankedProducts[0];
                          if (firstAvailable) addProductToCart(firstAvailable._id);
                        }
                      }}
                      placeholder="Type item name or SKU (e.g. ESV, Tam, Gre, GB-)..."
                      className="w-full rounded-xl border border-slate-300 pl-10 pr-9 py-2.5 text-sm focus:border-teal-500 focus:ring-2 focus:ring-teal-100 outline-none"
                    />
                    {productQuery && (
                      <button
                        type="button"
                        onClick={() => setProductQuery('')}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        aria-label="Clear search"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {/* Live Top-Ranked Product Suggestions (Infinite Scroll Ready) */}
                  {(searchFocused || productQuery.trim().length > 0) && (
                    <div
                      onScroll={handleProductsScroll}
                      className="mt-2 rounded-xl border border-slate-200 bg-white shadow-lg overflow-hidden max-h-72 overflow-y-auto divide-y divide-slate-100"
                    >
                      {loadingProducts && rankedProducts.length === 0 ? (
                        <div className="px-4 py-4 text-xs text-slate-500">
                          Searching catalog...
                        </div>
                      ) : rankedProducts.length === 0 ? (
                        <div className="px-4 py-3 text-xs text-slate-500">
                          No matching items found for &ldquo;{productQuery}&rdquo;.
                        </div>
                      ) : (
                        <>
                          {rankedProducts.map((p, idx) => {
                            const outOfStock = p.stockQty <= 0;
                            return (
                              <button
                                key={p._id}
                                type="button"
                                disabled={outOfStock}
                                onClick={() => addProductToCart(p._id)}
                                className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-3 transition ${
                                  outOfStock
                                    ? 'opacity-50 cursor-not-allowed bg-slate-50'
                                    : idx === 0 && productQuery.trim()
                                      ? 'bg-teal-50/70 hover:bg-teal-100/70'
                                      : 'hover:bg-slate-50'
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  {p.imageUrl ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                      src={p.imageUrl}
                                      alt={p.name}
                                      className="h-9 w-9 rounded-lg object-cover border border-slate-200 shrink-0"
                                    />
                                  ) : (
                                    <div className="h-9 w-9 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                                      <Package className="h-4 w-4 text-slate-400" />
                                    </div>
                                  )}
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <p className="text-sm font-semibold text-slate-900 truncate">
                                        {p.name}
                                      </p>
                                      {idx === 0 && productQuery.trim() && !outOfStock && (
                                        <span className="rounded-full bg-teal-600 text-white px-2 py-0.5 text-[10px] font-bold uppercase shrink-0">
                                          Top Match
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[11px] font-mono text-slate-400">
                                      {p.sku} · Stock: {p.stockQty}
                                    </p>
                                  </div>
                                </div>
                                <div className="text-right shrink-0">
                                  <p className="text-sm font-bold text-indigo-700">
                                    {formatINR(p.sellingPrice, { compact: true })}
                                  </p>
                                  <span className="text-[10px] font-semibold text-teal-700">
                                    {outOfStock ? 'Out of stock' : '+ Add'}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                          <div className="px-3.5 py-2 bg-slate-50 flex items-center justify-between text-[11px] text-slate-500">
                            <span>
                              Showing {rankedProducts.length} of {totalProducts || rankedProducts.length} items
                            </span>
                            {hasMoreProducts && (
                              <button
                                type="button"
                                disabled={loadingMoreProducts}
                                onClick={() =>
                                  loadProductsPage({
                                    pageNum: productPage + 1,
                                    query: productQuery,
                                    append: true,
                                  })
                                }
                                className="font-semibold text-indigo-600 hover:underline disabled:opacity-50"
                              >
                                {loadingMoreProducts ? 'Loading more...' : 'Scroll or click to load more'}
                              </button>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* Selected Cart Items */}
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-2.5 text-left">Item</th>
                        <th className="px-4 py-2.5 text-right">Price</th>
                        <th className="px-4 py-2.5 text-center">Qty</th>
                        <th className="px-4 py-2.5 text-right">Subtotal</th>
                        <th className="px-4 py-2.5 text-center">Remove</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {cart.map((item) => (
                        <tr key={item.productId}>
                          <td className="px-4 py-2.5 font-medium text-slate-900">
                            {item.name}
                            <span className="block text-[11px] text-slate-400">
                              {item.sku} · Avail: {item.maxStock}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-right text-xs">
                            {formatINR(item.sellingPrice)}
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="flex items-center justify-center gap-2">
                              <button
                                type="button"
                                onClick={() => updateCartQty(item.productId, -1)}
                                className="rounded-lg border border-slate-200 p-1 hover:bg-slate-100"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <span className="w-6 text-center font-semibold text-xs">
                                {item.qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateCartQty(item.productId, 1)}
                                className="rounded-lg border border-slate-200 p-1 hover:bg-slate-100"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                          </td>
                          <td className="px-4 py-2.5 text-right font-semibold">
                            {formatINR(item.sellingPrice * item.qty)}
                          </td>
                          <td className="px-4 py-2.5 text-center">
                            <button
                              type="button"
                              onClick={() =>
                                setCart((prev) =>
                                  prev.filter((c) => c.productId !== item.productId)
                                )
                              }
                              className="text-rose-500 hover:text-rose-700 p-1"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                      {cart.length === 0 && (
                        <tr>
                          <td
                            colSpan={5}
                            className="px-4 py-6 text-center text-xs text-slate-400"
                          >
                            Type 2–3 letters in the search box above and click an item to add it to the bill.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Left Side Amount & Inclusive 18% GST Breakdown */}
              <div className="gb-secondary-surface rounded-2xl shadow-lg p-6">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-bold">Amount & GST Breakdown</h3>
                  <span className="rounded-full bg-white/15 border border-white/25 px-2.5 py-0.5 text-[11px] font-semibold">
                    Inclusive 18% GST
                  </span>
                </div>
                <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="rounded-xl bg-white/10 p-3">
                    <p className="opacity-80">Base (Net)</p>
                    <p className="text-sm font-bold mt-0.5">
                      {formatINR(shopGst.netAmount)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white/10 p-3">
                    <p className="opacity-80">CGST (9%)</p>
                    <p className="text-sm font-bold mt-0.5">
                      {formatINR(shopGst.cgst)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white/10 p-3">
                    <p className="opacity-80">SGST (9%)</p>
                    <p className="text-sm font-bold mt-0.5">
                      {formatINR(shopGst.sgst)}
                    </p>
                  </div>
                  <div className="rounded-xl gb-accent-btn p-3">
                    <p className="opacity-90">Total Amount</p>
                    <p className="text-base font-extrabold mt-0.5">
                      {formatINR(shopGst.paidAmount)}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT SIDE: Customer Name, Phone Number, Address & Payment */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-4">
              <div className="border-b border-slate-100 pb-3">
                <h3 className="text-base font-bold text-slate-900">
                  Customer &amp; Payment Details
                </h3>
                <p className="text-xs text-slate-500">
                  Enter mobile number first to auto-detect existing customers or register a new customer
                </p>
              </div>

              {/* 1. Phone Number First (Auto-Detects Existing Customer) */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    1. Mobile / Phone Number
                  </label>
                  {phoneMatchStatus === 'existing' && (
                    <span className="rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 px-2 py-0.5 text-[10px] font-extrabold uppercase">
                      Already Existing Customer
                    </span>
                  )}
                  {phoneMatchStatus === 'new' && (
                    <span className="rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200 px-2 py-0.5 text-[10px] font-bold uppercase">
                      New Customer
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  value={customerPhone}
                  onChange={(e) => handlePhoneChange(e.target.value)}
                  placeholder="Enter 10-digit mobile (e.g. 7904081930)"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold focus:border-teal-500 focus:ring-2 focus:ring-teal-100 outline-none"
                />
                {phoneMatchStatus === 'existing' && matchedCustomerInfo && (
                  <p className="mt-1.5 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-[11px] font-semibold text-emerald-900">
                    Existing customer matched: <strong>{matchedCustomerInfo.name}</strong> ·{' '}
                    {matchedCustomerInfo.orderCount ?? matchedCustomerInfo.totalOrders ?? 0} past orders · Details auto-filled!
                  </p>
                )}
                {phoneMatchStatus === 'new' && (
                  <p className="mt-1.5 rounded-lg bg-indigo-50 border border-indigo-200 px-3 py-1.5 text-[11px] font-medium text-indigo-900">
                    New number — enter details below and they will be added to Customers automatically.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Customer Name
                  </label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Enter customer name"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-500 focus:ring-2 focus:ring-teal-100 outline-none"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5">
                    <Users className="h-3.5 w-3.5 text-teal-600" />
                    Quick Pick Saved
                  </label>
                  <select
                    value={selectedCustomerId}
                    onChange={(e) => handleSelectCustomer(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm focus:border-teal-500 focus:ring-2 focus:ring-teal-100 outline-none"
                  >
                    <option value="">-- Choose saved --</option>
                    {customers.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name} ({c.phone})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Date of Birth (Birthday Alert)
                  </label>
                  <input
                    type="date"
                    value={customerDob}
                    onChange={(e) => setCustomerDob(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-500 focus:ring-2 focus:ring-teal-100 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Email (Optional)
                  </label>
                  <input
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="customer@email.com"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-500 focus:ring-2 focus:ring-teal-100 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Church / Organization (Optional)
                </label>
                <input
                  type="text"
                  value={customerChurch}
                  onChange={(e) => setCustomerChurch(e.target.value)}
                  placeholder="Fellowship / Church name"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-500 focus:ring-2 focus:ring-teal-100 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Address
                </label>
                <textarea
                  rows={2}
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  placeholder="Door No, Street, City / Church"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-teal-500 focus:ring-2 focus:ring-teal-100 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Payment Mode
                </label>
                <select
                  value={shopPaymentMode}
                  onChange={(e) => setShopPaymentMode(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-teal-500"
                >
                  {PAYMENT_MODES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <label className="text-xs font-semibold text-slate-700">
                    Reference ID
                  </label>
                  <span className="rounded-full bg-slate-100 border border-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-500 uppercase">
                    Optional
                  </span>
                </div>
                <input
                  type="text"
                  value={shopRefId}
                  onChange={(e) => setShopRefId(e.target.value)}
                  placeholder="UPI UTR / Card Slip Ref"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-teal-500"
                />
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-sm">
                <span className="font-semibold text-slate-600">Payable Total</span>
                <span className="text-xl font-extrabold text-indigo-700">
                  {formatINR(shopGst.paidAmount)}
                </span>
              </div>

              <button
                type="submit"
                disabled={submitting || cart.length === 0}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold py-3 text-sm shadow-md transition disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                {submitting ? 'Processing Bill...' : 'Complete Sale & Print Bill'}
              </button>
            </div>
          </form>
        )}

        {/* Invoice History */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="text-base font-bold text-slate-900">
              Generated GST Invoices
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-left">Invoice No</th>
                  <th className="px-4 py-3 text-left">Date</th>
                  <th className="px-4 py-3 text-left">Type</th>
                  <th className="px-4 py-3 text-left">Name</th>
                  <th className="px-4 py-3 text-left">Reference ID</th>
                  <th className="px-4 py-3 text-right">Net</th>
                  <th className="px-4 py-3 text-right">CGST 9%</th>
                  <th className="px-4 py-3 text-right">SGST 9%</th>
                  <th className="px-4 py-3 text-right">Paid</th>
                  <th className="px-4 py-3 text-center">Print</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-8 text-center text-sm text-slate-400">
                      Loading invoices...
                    </td>
                  </tr>
                ) : (
                  invoices.map((inv) => (
                    <tr key={inv._id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs font-bold text-indigo-700">
                        {inv.invoiceNo}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {formatDateIN(inv.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase ${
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
                      <td className="px-4 py-3 text-xs font-mono text-slate-500">
                        {inv.referenceId || '—'}
                      </td>
                      <td className="px-4 py-3 text-right text-xs">
                        {formatINR(inv.netAmount)}
                      </td>
                      <td className="px-4 py-3 text-right text-xs">
                        {formatINR(inv.cgst)}
                      </td>
                      <td className="px-4 py-3 text-right text-xs">
                        {formatINR(inv.sgst)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900">
                        {formatINR(inv.paidAmount)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => setActiveInvoice(inv)}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"
                        >
                          <Printer className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <InvoicePrintModal
        invoice={activeInvoice}
        onClose={() => setActiveInvoice(null)}
      />
    </AppShell>
  );
}
