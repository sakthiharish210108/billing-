'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Package,
  AlertTriangle,
  ArrowUpCircle,
  ArrowDownCircle,
  Pencil,
  Trash2,
  Upload,
  X,
  LayoutGrid,
  List,
  Layers,
  IndianRupee,
  Boxes,
  CheckCircle2,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useToast } from '@/components/ToastContext';
import { formatINR } from '@/lib/gst';

const EMPTY_PRODUCT = {
  name: '',
  sku: '',
  categoryId: '',
  purchasePrice: '',
  sellingPrice: '',
  stockQty: '10',
  lowStockThreshold: '5',
  imageUrl: '',
  cloudinaryPublicId: '',
};

export default function StockClient({
  user,
  initialCategoryId = 'all',
  initialFilter = 'all',
  initialSearch = '',
}) {
  const { showToast } = useToast();
  const isAdmin = user?.role === 'admin';

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState(initialCategoryId);
  const [lowStockOnly, setLowStockOnly] = useState(initialFilter === 'low');
  const [search, setSearch] = useState(initialSearch);
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'table'
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_PRODUCT);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [stockModal, setStockModal] = useState(null);

  const loadCategories = useCallback(async () => {
    const res = await fetch('/api/categories');
    const json = await res.json();
    if (res.ok) {
      setCategories((json.categories || []).filter((c) => c.type === 'shop'));
    }
  }, []);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (categoryFilter && categoryFilter !== 'all') {
        params.set('categoryId', categoryFilter);
      }
      if (search.trim()) params.set('search', search.trim());
      const res = await fetch(`/api/products?${params.toString()}`);
      const json = await res.json();
      if (res.ok) setProducts(json.products || []);
    } catch {
      showToast({ type: 'error', message: 'Failed to load stock items.' });
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, search, showToast]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const visibleProducts = useMemo(
    () =>
      lowStockOnly
        ? products.filter(
            (p) => (p.stockQty ?? 0) <= (p.lowStockThreshold ?? 5)
          )
        : products,
    [products, lowStockOnly]
  );

  const stats = useMemo(() => {
    let totalCounts = 0;
    let retailValue = 0;
    let lowStockCount = 0;
    for (const p of products) {
      totalCounts += p.stockQty || 0;
      retailValue += (p.sellingPrice || 0) * (p.stockQty || 0);
      if ((p.stockQty ?? 0) <= (p.lowStockThreshold ?? 5)) {
        lowStockCount += 1;
      }
    }
    return {
      totalSkus: products.length,
      totalCounts,
      retailValue: Number(retailValue.toFixed(2)),
      lowStockCount,
    };
  }, [products]);

  function openCreate() {
    setEditingId(null);
    setForm({
      ...EMPTY_PRODUCT,
      categoryId: categories[0]?._id || '',
    });
    setModalOpen(true);
  }

  function openEdit(p) {
    setEditingId(p._id);
    setForm({
      name: p.name,
      sku: p.sku,
      categoryId: p.categoryId?._id || p.categoryId || '',
      purchasePrice: String(p.purchasePrice),
      sellingPrice: String(p.sellingPrice),
      stockQty: String(p.stockQty),
      lowStockThreshold: String(p.lowStockThreshold),
      imageUrl: p.imageUrl || '',
      cloudinaryPublicId: p.cloudinaryPublicId || '',
    });
    setModalOpen(true);
  }

  async function handlePhotoUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', 'glory-bibbls/products');
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const json = await res.json();
      if (!res.ok) {
        showToast({ type: 'error', message: json.error || 'Upload failed.' });
        return;
      }
      setForm((prev) => ({
        ...prev,
        imageUrl: json.url,
        cloudinaryPublicId: json.publicId,
      }));
      showToast({ type: 'success', message: 'Product image uploaded to Cloudinary!' });
    } catch {
      showToast({ type: 'error', message: 'Cloudinary upload failed.' });
    } finally {
      setUploading(false);
    }
  }

  async function handleSaveProduct(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editingId ? `/api/products/${editingId}` : '/api/products';
      const method = editingId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          purchasePrice: Number(form.purchasePrice || 0),
          sellingPrice: Number(form.sellingPrice),
          stockQty: Number(form.stockQty || 0),
          lowStockThreshold: Number(form.lowStockThreshold || 5),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast({ type: 'error', message: json.error || 'Could not save product.' });
        return;
      }
      showToast({
        type: 'success',
        message: editingId ? 'Product updated.' : 'Product added to inventory.',
      });
      setModalOpen(false);
      await loadProducts();
    } catch {
      showToast({ type: 'error', message: 'Failed to save product.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleStockAdjust(e) {
    e.preventDefault();
    if (!stockModal) return;
    const qty = Math.floor(Number(stockModal.qty));
    if (!Number.isFinite(qty) || qty <= 0) {
      showToast({ type: 'error', message: 'Enter a positive adjustment count.' });
      return;
    }
    const delta = stockModal.mode === 'in' ? qty : -qty;
    const res = await fetch(`/api/products/${stockModal.product._id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stockDelta: delta }),
    });
    const json = await res.json();
    if (!res.ok) {
      showToast({ type: 'error', message: json.error || 'Adjustment failed.' });
      return;
    }
    showToast({
      type: 'success',
      message: `Stock updated to ${json.product.stockQty} counts.`,
    });
    setStockModal(null);
    await loadProducts();
  }

  async function handleDelete(id, name) {
    if (!confirm(`Delete product "${name}"?`)) return;
    const res = await fetch(`/api/products/${id}`, { method: 'DELETE' });
    if (res.ok) {
      showToast({ type: 'success', message: 'Product deleted.' });
      await loadProducts();
    } else {
      const json = await res.json();
      showToast({ type: 'error', message: json.error || 'Delete failed.' });
    }
  }

  return (
    <AppShell user={user} onCategoryCreated={loadCategories}>
      <div className="space-y-6">
        {/* Header */}
        <div className="rounded-3xl gb-secondary-surface p-6 shadow-lg flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 border border-white/20 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider">
              <Boxes className="h-3.5 w-3.5" />
              Bookstore Catalog & Inventory
            </span>
            <h2 className="text-2xl font-extrabold mt-2 tracking-tight !text-current">
              Bible Shop Stock Management
            </h2>
            <p className="text-xs sm:text-sm opacity-80 mt-0.5 !text-current">
              Category-linked editions, live stock counts, margins & low-stock alerts
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="inline-flex rounded-xl bg-white/10 border border-white/15 p-1">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === 'grid'
                    ? 'bg-white text-indigo-950 shadow'
                    : 'text-indigo-100 hover:bg-white/10'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Showcase
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === 'table'
                    ? 'bg-white text-indigo-950 shadow'
                    : 'text-indigo-100 hover:bg-white/10'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                Table
              </button>
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-1.5 rounded-xl gb-accent-btn px-4 py-2 text-xs sm:text-sm font-bold shadow-md transition"
              >
                <Plus className="h-4 w-4" />
                Add Product
              </button>
            )}
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex items-center gap-3.5">
            <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase text-slate-400">
                Catalog SKUs
              </p>
              <p className="text-xl font-extrabold text-slate-900">
                {stats.totalSkus} items
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex items-center gap-3.5">
            <div className="h-10 w-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
              <Package className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase text-slate-400">
                Total Stock Counts
              </p>
              <p className="text-xl font-extrabold text-slate-900">
                {stats.totalCounts} counts
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex items-center gap-3.5">
            <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <IndianRupee className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase text-slate-400">
                Retail Stock Value
              </p>
              <p className="text-xl font-extrabold text-slate-900">
                {formatINR(stats.retailValue, { compact: true })}
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex items-center gap-3.5">
            <div className="h-10 w-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase text-slate-400">
                Low-Stock Alerts
              </p>
              <p className="text-xl font-extrabold text-rose-600">
                {stats.lowStockCount} items
              </p>
            </div>
          </div>
        </div>

        {/* Category Pills & Search */}
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between bg-white rounded-2xl border border-slate-200 p-3 shadow-sm">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                categoryFilter === 'all'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              All Categories
            </button>
            {categories.map((cat) => (
              <button
                key={cat._id}
                type="button"
                onClick={() => setCategoryFilter(cat._id)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                  categoryFilter === cat._id
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat.name}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setLowStockOnly((prev) => !prev)}
              className={`inline-flex items-center gap-1 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                lowStockOnly
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              Low Stock ({stats.lowStockCount})
            </button>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search book title or SKU..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs sm:text-sm outline-none focus:bg-white focus:border-indigo-500"
            />
          </div>
        </div>

        {/* Product Catalog */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-80 rounded-3xl bg-white border border-slate-200 animate-pulse"
              />
            ))}
          </div>
        ) : visibleProducts.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center text-sm text-slate-500">
            No products found for this filter.
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {visibleProducts.map((p) => {
              const isLow = p.stockQty <= p.lowStockThreshold;
              const margin = Math.max(0, (p.sellingPrice || 0) - (p.purchasePrice || 0));
              const fillPct = Math.min(
                100,
                Math.round((p.stockQty / Math.max(1, (p.lowStockThreshold || 5) * 3)) * 100)
              );

              return (
                <div
                  key={p._id}
                  className="group bg-white rounded-3xl border border-slate-200 shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition-all overflow-hidden flex flex-col"
                >
                  {/* Visual Book/Product Showcase Cover */}
                  <div className="relative h-48 bg-gradient-to-br from-slate-100 to-indigo-50 overflow-hidden">
                    {p.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={p.imageUrl}
                        alt={p.name}
                        className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="h-full w-full flex flex-col items-center justify-center text-slate-400">
                        <Package className="h-10 w-10 mb-1" />
                        <span className="text-xs font-medium">No Cover Photo</span>
                      </div>
                    )}

                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-slate-950/20" />

                    {/* Top Badges */}
                    <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                      <span className="rounded-full bg-white/90 backdrop-blur px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-indigo-800 shadow-sm">
                        {p.categoryId?.name || 'Uncategorized'}
                      </span>

                      {isLow ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 text-white px-2.5 py-1 text-[10px] font-bold shadow-sm">
                          <AlertTriangle className="h-3 w-3" />
                          Low · {p.stockQty} counts
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/95 text-white px-2.5 py-1 text-[10px] font-bold shadow-sm">
                          <CheckCircle2 className="h-3 w-3" />
                          In Stock
                        </span>
                      )}
                    </div>

                    {/* Bottom SKU + Margin */}
                    <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white">
                      <span className="font-mono text-[11px] font-semibold bg-black/45 backdrop-blur px-2.5 py-0.5 rounded-lg">
                        {p.sku}
                      </span>
                      <span className="text-[11px] font-bold bg-teal-500/90 text-slate-950 px-2.5 py-0.5 rounded-lg">
                        +{formatINR(margin, { compact: true })} margin
                      </span>
                    </div>
                  </div>

                  {/* Card Details */}
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div>
                      <h3 className="font-bold text-slate-900 text-base leading-snug line-clamp-2">
                        {p.name}
                      </h3>

                      <div className="mt-3 grid grid-cols-3 gap-2 rounded-2xl bg-slate-50 border border-slate-100 p-3 text-xs">
                        <div>
                          <p className="text-[10px] font-semibold uppercase text-slate-400">
                            Purchase
                          </p>
                          <p className="font-semibold text-slate-700 mt-0.5">
                            {formatINR(p.purchasePrice, { compact: true })}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold uppercase text-slate-400">
                            Selling
                          </p>
                          <p className="font-extrabold text-indigo-700 mt-0.5">
                            {formatINR(p.sellingPrice, { compact: true })}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold uppercase text-slate-400">
                            Available
                          </p>
                          <p
                            className={`font-extrabold mt-0.5 ${
                              isLow ? 'text-rose-600' : 'text-emerald-700'
                            }`}
                          >
                            {p.stockQty} counts
                          </p>
                        </div>
                      </div>

                      {/* Stock Health Progress Bar */}
                      <div className="mt-3">
                        <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                          <span>Stock Level</span>
                          <span>Alert at ≤ {p.lowStockThreshold} counts</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              isLow ? 'bg-rose-500' : 'bg-teal-500'
                            }`}
                            style={{ width: `${fillPct}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {isAdmin && (
                      <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setStockModal({ product: p, mode: 'in', qty: '5' })
                            }
                            className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 px-3 py-1.5 text-xs font-bold transition"
                          >
                            <ArrowUpCircle className="h-3.5 w-3.5" />
                            Stock In
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setStockModal({ product: p, mode: 'out', qty: '1' })
                            }
                            className="inline-flex items-center gap-1 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 px-3 py-1.5 text-xs font-bold transition"
                          >
                            <ArrowDownCircle className="h-3.5 w-3.5" />
                            Stock Out
                          </button>
                        </div>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            className="rounded-xl border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                            title="Edit Product"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(p._id, p.name)}
                            className="rounded-xl border border-slate-200 p-1.5 text-rose-600 hover:bg-rose-50"
                            title="Delete Product"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Compact Table View */
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3 text-left">Item</th>
                    <th className="px-4 py-3 text-left">Category</th>
                    <th className="px-4 py-3 text-right">Purchase</th>
                    <th className="px-4 py-3 text-right">Selling</th>
                    <th className="px-4 py-3 text-right">Available</th>
                    {isAdmin && <th className="px-4 py-3 text-center">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleProducts.map((p) => {
                    const isLow = p.stockQty <= p.lowStockThreshold;
                    return (
                      <tr key={p._id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            {p.imageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={p.imageUrl}
                                alt={p.name}
                                className="h-10 w-10 rounded-xl object-cover border border-slate-200"
                              />
                            ) : (
                              <div className="h-10 w-10 rounded-xl bg-slate-100 flex items-center justify-center">
                                <Package className="h-4 w-4 text-slate-400" />
                              </div>
                            )}
                            <div>
                              <p className="font-semibold text-slate-900">{p.name}</p>
                              <p className="text-[11px] font-mono text-slate-400">
                                {p.sku}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {p.categoryId?.name || '—'}
                        </td>
                        <td className="px-4 py-3 text-right text-xs">
                          {formatINR(p.purchasePrice)}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-indigo-700">
                          {formatINR(p.sellingPrice)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                              isLow
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {p.stockQty} counts
                          </span>
                        </td>
                        {isAdmin && (
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setStockModal({ product: p, mode: 'in', qty: '5' })
                                }
                                className="rounded-lg bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700"
                              >
                                +In
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setStockModal({ product: p, mode: 'out', qty: '1' })
                                }
                                className="rounded-lg bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-800"
                              >
                                -Out
                              </button>
                              <button
                                type="button"
                                onClick={() => openEdit(p)}
                                className="rounded-lg border border-slate-200 p-1.5 text-slate-600"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(p._id, p.name)}
                                className="rounded-lg border border-slate-200 p-1.5 text-rose-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Product Modal */}
      {modalOpen && isAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-lg w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900">
                {editingId ? 'Edit Product' : 'Add Bible Shop Product'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Product Name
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
                    SKU
                  </label>
                  <input
                    type="text"
                    required
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    placeholder="GB-BIB-003"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Category
                </label>
                <select
                  required
                  value={form.categoryId}
                  onChange={(e) =>
                    setForm({ ...form, categoryId: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                >
                  <option value="">-- Select category --</option>
                  {categories.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Purchase (₹)
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={form.purchasePrice}
                    onChange={(e) =>
                      setForm({ ...form, purchasePrice: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Selling (₹)
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={form.sellingPrice}
                    onChange={(e) =>
                      setForm({ ...form, sellingPrice: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Stock Counts
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={form.stockQty}
                    onChange={(e) =>
                      setForm({ ...form, stockQty: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Low Alert
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={form.lowStockThreshold}
                    onChange={(e) =>
                      setForm({ ...form, lowStockThreshold: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none"
                  />
                </div>
              </div>

              {/* Cloudinary Photo Upload */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Product Photo (Cloudinary)
                </label>
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-2 rounded-xl border border-dashed border-indigo-300 bg-indigo-50/50 hover:bg-indigo-50 px-4 py-2 text-xs font-semibold text-indigo-700 cursor-pointer">
                    <Upload className="h-4 w-4" />
                    {uploading ? 'Uploading...' : 'Upload Photo'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                  {form.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={form.imageUrl}
                      alt="Preview"
                      className="h-10 w-10 rounded-lg object-cover border border-slate-200"
                    />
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
                  {saving ? 'Saving...' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Stock In/Out Modal */}
      {stockModal && isAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-sm w-full p-6">
            <h3 className="text-base font-bold text-slate-900">
              {stockModal.mode === 'in' ? 'Stock In (+)' : 'Stock Out (-)'} —{' '}
              {stockModal.product.name}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Current Stock: {stockModal.product.stockQty} counts
            </p>
            <form onSubmit={handleStockAdjust} className="mt-4 space-y-4">
              <input
                type="number"
                min="1"
                required
                value={stockModal.qty}
                onChange={(e) =>
                  setStockModal({ ...stockModal, qty: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-semibold outline-none focus:border-indigo-500"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setStockModal(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`rounded-xl px-4 py-2 text-xs font-semibold text-white ${
                    stockModal.mode === 'in'
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-amber-600 hover:bg-amber-700'
                  }`}
                >
                  Apply Adjustment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
