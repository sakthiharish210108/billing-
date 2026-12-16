'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  GraduationCap,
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

export default function BillingClient({ user, initialStudentId = '' }) {
  const { showToast } = useToast();
  const isAdmin = user?.role === 'admin';

  const [tab, setTab] = useState('student'); // 'student' | 'shop'
  const [students, setStudents] = useState([]);
  const [products, setProducts] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [activeInvoice, setActiveInvoice] = useState(null);

  // Student bill state
  const [selectedStudentId, setSelectedStudentId] = useState(initialStudentId);
  const [paidAmount, setPaidAmount] = useState('10000');
  const [studentPaymentMode, setStudentPaymentMode] = useState('UPI');
  const [studentRefId, setStudentRefId] = useState('');

  // Shop bill state
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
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

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, pRes, iRes] = await Promise.all([
        fetch('/api/students'),
        fetch('/api/products'),
        fetch('/api/invoices'),
      ]);
      const [sJson, pJson, iJson] = await Promise.all([
        sRes.json(),
        pRes.json(),
        iRes.json(),
      ]);

      const loadedStudents = sJson.students || [];
      setStudents(loadedStudents);
      setProducts(pJson.products || []);
      setInvoices(iJson.invoices || []);

      if (!selectedStudentId && loadedStudents.length > 0) {
        const withBalance =
          loadedStudents.find((st) => st.balance > 0) || loadedStudents[0];
        setSelectedStudentId(withBalance._id);
      }
    } catch {
      showToast({ type: 'error', message: 'Failed to load billing data.' });
    } finally {
      setLoading(false);
    }
  }, [selectedStudentId, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectedStudent = useMemo(
    () => students.find((s) => s._id === selectedStudentId) || null,
    [students, selectedStudentId]
  );

  const studentGst = useMemo(
    () => calculateInclusiveGst(paidAmount),
    [paidAmount]
  );

  const newStudentBalance = useMemo(() => {
    if (!selectedStudent) return 0;
    return Math.max(
      0,
      Number((selectedStudent.balance - studentGst.paidAmount).toFixed(2))
    );
  }, [selectedStudent, studentGst.paidAmount]);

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

  async function handleStudentSubmit(e) {
    e.preventDefault();
    if (!isAdmin) return;
    if (!selectedStudent) {
      showToast({ type: 'error', message: 'Select a student first.' });
      return;
    }
    if (studentGst.paidAmount <= 0) {
      showToast({ type: 'error', message: 'Enter a valid payment amount.' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          billType: 'student',
          studentId: selectedStudent._id,
          paidAmount: studentGst.paidAmount,
          paymentMode: studentPaymentMode,
          referenceId: studentRefId.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast({ type: 'error', message: json.error || 'Billing failed.' });
        return;
      }

      showToast({
        type: 'success',
        message: `Invoice ${json.invoice.invoiceNo} generated!`,
      });
      setStudentRefId('');
      setActiveInvoice(json.invoice);
      await loadData();
    } catch {
      showToast({ type: 'error', message: 'Failed to generate invoice.' });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleShopSubmit(e) {
    e.preventDefault();
    if (!isAdmin) return;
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
          customerName: customerName.trim() || 'Walk-in Customer',
          phone: customerPhone.trim(),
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
        message: `Shop Invoice ${json.invoice.invoiceNo} created & stock deducted!`,
      });
      setCart([]);
      setCustomerName('');
      setCustomerPhone('');
      setCustomerAddress('');
      setShopRefId('');
      setActiveInvoice(json.invoice);
      await loadData();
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
              GST Billing & Receipts
            </h2>
            <p className="text-sm text-slate-500">
              Inclusive 18% GST auto-split (CGST 9% + SGST 9%) with sequential invoices
            </p>
          </div>

          <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1 shadow-sm">
            <button
              type="button"
              onClick={() => setTab('student')}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold transition ${
                tab === 'student'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <GraduationCap className="h-4 w-4" />
              Student Fee Bill
            </button>
            <button
              type="button"
              onClick={() => setTab('shop')}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold transition ${
                tab === 'shop'
                  ? 'bg-teal-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <ShoppingBag className="h-4 w-4" />
              Shop Product Bill
            </button>
          </div>
        </div>

        {!isAdmin && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 flex items-center gap-2.5 text-xs sm:text-sm text-amber-900 font-medium">
            <Lock className="h-4 w-4 shrink-0 text-amber-700" />
            Read-only Auditor access: You can inspect and print existing GST invoices below, but creating new bills is restricted to Admin.
          </div>
        )}

        {/* Billing Form Area */}
        {isAdmin && tab === 'student' && (
          <form
            onSubmit={handleStudentSubmit}
            className="grid grid-cols-1 lg:grid-cols-3 gap-6"
          >
            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Select Student
                </label>
                <select
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none"
                >
                  <option value="">-- Choose a student --</option>
                  {students.map((st) => (
                    <option key={st._id} value={st._id}>
                      {st.name} — {st.course} (Balance: {formatINR(st.balance)})
                    </option>
                  ))}
                </select>
              </div>

              {selectedStudent && (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <p className="text-slate-400 font-medium">Phone</p>
                    <p className="font-semibold text-slate-800 mt-0.5">
                      {selectedStudent.phone}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400 font-medium">Total Fees</p>
                    <p className="font-semibold text-slate-800 mt-0.5">
                      {formatINR(selectedStudent.totalFees)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400 font-medium">Discount</p>
                    <p className="font-semibold text-emerald-700 mt-0.5">
                      {formatINR(selectedStudent.discount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400 font-medium">Remaining Balance</p>
                    <p className="font-bold text-rose-700 mt-0.5">
                      {formatINR(selectedStudent.balance)}
                    </p>
                  </div>
                  <div className="col-span-2 sm:col-span-4 pt-1 border-t border-slate-200 flex flex-wrap justify-between gap-2 text-slate-600">
                    <span>
                      Course: <strong className="text-slate-800">{selectedStudent.course}</strong>
                    </span>
                    <span>
                      Already Paid: <strong className="text-indigo-700">{formatINR(selectedStudent.totalPaid)}</strong>
                    </span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Installment Payment Amount (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    value={paidAmount}
                    onChange={(e) => setPaidAmount(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none"
                  />
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {[1000, 5000, 10000].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setPaidAmount(String(preset))}
                        className="rounded-lg bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 px-2.5 py-1 text-[11px] font-semibold text-slate-600"
                      >
                        {formatINR(preset, { compact: true })}
                      </button>
                    ))}
                    {selectedStudent && selectedStudent.balance > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setPaidAmount(String(selectedStudent.balance))
                        }
                        className="rounded-lg bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1 text-[11px] font-semibold text-indigo-700"
                      >
                        Full Balance
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Payment Mode
                  </label>
                  <select
                    value={studentPaymentMode}
                    onChange={(e) => setStudentPaymentMode(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none"
                  >
                    {PAYMENT_MODES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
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
                  value={studentRefId}
                  onChange={(e) => setStudentRefId(e.target.value)}
                  placeholder="UPI UTR / Bank Ref / Referral ID (shown on receipt only if entered)"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none"
                />
              </div>
            </div>

            {/* Live GST Breakdown Card */}
            <div className="gb-secondary-surface rounded-2xl shadow-lg p-6 flex flex-col justify-between space-y-5">
              <div>
                <span className="inline-block rounded-full bg-white/15 border border-white/25 px-2.5 py-0.5 text-[11px] font-semibold">
                  Live Inclusive 18% GST Preview
                </span>
                <h3 className="text-lg font-bold mt-2">Tax & Balance Summary</h3>

                <div className="mt-5 space-y-3 text-sm">
                  <div className="flex justify-between opacity-80">
                    <span>Base Fee (Net)</span>
                    <span className="font-semibold opacity-100">
                      {formatINR(studentGst.netAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between opacity-80">
                    <span>CGST (9%)</span>
                    <span className="font-semibold opacity-100">
                      {formatINR(studentGst.cgst)}
                    </span>
                  </div>
                  <div className="flex justify-between opacity-80">
                    <span>SGST (9%)</span>
                    <span className="font-semibold opacity-100">
                      {formatINR(studentGst.sgst)}
                    </span>
                  </div>
                  <div className="flex justify-between font-semibold pt-2 border-t border-white/15">
                    <span>Total GST (18%)</span>
                    <span>{formatINR(studentGst.totalGst)}</span>
                  </div>
                  <div className="flex justify-between text-base font-bold pt-2 border-t border-white/15">
                    <span>Gross Paid</span>
                    <span>{formatINR(studentGst.paidAmount)}</span>
                  </div>
                  {selectedStudent && (
                    <div className="flex justify-between text-xs rounded-xl bg-white/10 px-3 py-2.5 font-semibold">
                      <span>New Remaining Balance</span>
                      <span>{formatINR(newStudentBalance)}</span>
                    </div>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || !selectedStudent || selectedStudent.balance <= 0}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl gb-accent-btn font-bold py-3 text-sm shadow-md transition disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                {submitting ? 'Generating Invoice...' : 'Generate GST Receipt'}
              </button>
            </div>
          </form>
        )}

        {isAdmin && tab === 'shop' && (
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

                  {/* Live Top-Ranked Product Suggestions */}
                  {(searchFocused || productQuery.trim().length > 0) && (
                    <div className="mt-2 rounded-xl border border-slate-200 bg-white shadow-lg overflow-hidden max-h-64 overflow-y-auto divide-y divide-slate-100">
                      {rankedProducts.length === 0 ? (
                        <div className="px-4 py-3 text-xs text-slate-500">
                          No matching items found for &ldquo;{productQuery}&rdquo;.
                        </div>
                      ) : (
                        rankedProducts.slice(0, 8).map((p, idx) => {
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
                        })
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
                  Customer & Payment Details
                </h3>
                <p className="text-xs text-slate-500">
                  Printed on the GST tax invoice
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Customer Name
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Walk-in Customer"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-500 focus:ring-2 focus:ring-teal-100 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Phone Number
                </label>
                <input
                  type="text"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+91 98..."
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
