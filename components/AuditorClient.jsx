'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Download,
  FileSpreadsheet,
  Printer,
  Send,
  ExternalLink,
  Calendar,
  CheckCircle2,
  X,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import InvoicePrintModal from '@/components/InvoicePrintModal';
import { useToast } from '@/components/ToastContext';
import { formatDateIN, formatINR } from '@/lib/gst';

function getCurrentFinancialYearStart() {
  const now = new Date();
  return now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
}

function getRangeForFilter({ mode, monthValue, fyStartYear, quarter, customStart, customEnd }) {
  if (mode === 'month' && monthValue) {
    const [y, m] = monthValue.split('-').map(Number);
    const start = new Date(y, m - 1, 1);
    const end = new Date(y, m, 0);
    return {
      startDate: start.toISOString().slice(0, 10),
      endDate: end.toISOString().slice(0, 10),
      label: new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(start),
    };
  }

  if (mode === 'quarter') {
    const qMap = {
      Q1: { startMonth: 3, endMonth: 5, yearOffset: 0, text: 'Q1 (Apr–Jun)' },
      Q2: { startMonth: 6, endMonth: 8, yearOffset: 0, text: 'Q2 (Jul–Sep)' },
      Q3: { startMonth: 9, endMonth: 11, yearOffset: 0, text: 'Q3 (Oct–Dec)' },
      Q4: { startMonth: 0, endMonth: 2, yearOffset: 1, text: 'Q4 (Jan–Mar)' },
    };
    const cfg = qMap[quarter] || qMap.Q1;
    const yr = fyStartYear + cfg.yearOffset;
    const start = new Date(yr, cfg.startMonth, 1);
    const end = new Date(yr, cfg.endMonth + 1, 0);
    return {
      startDate: start.toISOString().slice(0, 10),
      endDate: end.toISOString().slice(0, 10),
      label: `FY ${fyStartYear}-${String(fyStartYear + 1).slice(-2)} ${cfg.text}`,
    };
  }

  if (mode === 'fy') {
    const start = new Date(fyStartYear, 3, 1);
    const end = new Date(fyStartYear + 1, 2, 31);
    return {
      startDate: start.toISOString().slice(0, 10),
      endDate: end.toISOString().slice(0, 10),
      label: `FY ${fyStartYear}-${String(fyStartYear + 1).slice(-2)}`,
    };
  }

  return {
    startDate: customStart,
    endDate: customEnd,
    label:
      customStart && customEnd
        ? `${customStart} to ${customEnd}`
        : 'All Records',
  };
}

export default function AuditorClient({ user }) {
  const { showToast } = useToast();
  const isAdmin = user?.role === 'admin';

  const now = new Date();
  const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const defaultFy = getCurrentFinancialYearStart();

  const [filterMode, setFilterMode] = useState('fy'); // 'month' | 'quarter' | 'fy' | 'custom'
  const [monthValue, setMonthValue] = useState(defaultMonth);
  const [fyStartYear, setFyStartYear] = useState(defaultFy);
  const [quarter, setQuarter] = useState('Q3');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  const [loading, setLoading] = useState(true);
  const [invoices, setInvoices] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [summary, setSummary] = useState({
    totalTaxable: 0,
    totalCgst: 0,
    totalSgst: 0,
    totalGst: 0,
    totalCollections: 0,
    totalExpenses: 0,
    netProfit: 0,
  });

  const [activeInvoice, setActiveInvoice] = useState(null);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [syncNotes, setSyncNotes] = useState('');
  const [syncing, setSyncing] = useState(false);

  const activeRange = useMemo(
    () =>
      getRangeForFilter({
        mode: filterMode,
        monthValue,
        fyStartYear,
        quarter,
        customStart,
        customEnd,
      }),
    [filterMode, monthValue, fyStartYear, quarter, customStart, customEnd]
  );

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (activeRange.startDate) params.set('startDate', activeRange.startDate);
      if (activeRange.endDate) params.set('endDate', activeRange.endDate);

      const res = await fetch(`/api/auditor?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        showToast({ type: 'error', message: json.error || 'Failed to load report.' });
        return;
      }

      setInvoices(json.invoices || []);
      setExpenses(json.expenses || []);
      setAuditLogs(json.auditLogs || []);
      setSummary(json.summary || {});
    } catch {
      showToast({ type: 'error', message: 'Failed to load auditor data.' });
    } finally {
      setLoading(false);
    }
  }, [activeRange.startDate, activeRange.endDate, showToast]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  function handleExportExcel() {
    const gstRows = invoices.map((inv) => ({
      'Invoice No': inv.invoiceNo,
      Date: formatDateIN(inv.createdAt),
      Type: inv.billType === 'student' ? 'Student Fee' : 'Shop Sale',
      'Customer / Student Name': inv.customerName,
      'Reference ID': inv.referenceId || '',
      'Payment Mode': inv.paymentMode,
      'Base Amount (Net ₹)': inv.netAmount,
      'CGST 9% (₹)': inv.cgst,
      'SGST 9% (₹)': inv.sgst,
      'Total GST 18% (₹)': inv.totalGst,
      'Total Paid (₹)': inv.paidAmount,
    }));

    const expenseRows = expenses.map((exp) => ({
      Date: formatDateIN(exp.date),
      Title: exp.title,
      Category: exp.category,
      'Amount (₹)': exp.amount,
      Notes: exp.notes || '',
      'Cloudinary Receipt Link': exp.receiptUrl || '',
    }));

    const summaryRows = [
      { Metric: 'Period', Value: activeRange.label },
      { Metric: 'Taxable Value (Net)', Value: summary.totalTaxable },
      { Metric: 'CGST (9%)', Value: summary.totalCgst },
      { Metric: 'SGST (9%)', Value: summary.totalSgst },
      { Metric: 'Total GST (18%)', Value: summary.totalGst },
      { Metric: 'Total Collections', Value: summary.totalCollections },
      { Metric: 'Total Expenses', Value: summary.totalExpenses },
      { Metric: 'Net Profit', Value: summary.netProfit },
    ];

    const wb = XLSX.utils.book_new();
    const wsGst = XLSX.utils.json_to_sheet(gstRows);
    const wsExp = XLSX.utils.json_to_sheet(expenseRows);
    const wsSum = XLSX.utils.json_to_sheet(summaryRows);

    XLSX.utils.book_append_sheet(wb, wsGst, 'GST Invoices');
    XLSX.utils.book_append_sheet(wb, wsExp, 'Expenses & Receipts');
    XLSX.utils.book_append_sheet(wb, wsSum, 'Summary');

    const safeName = activeRange.label.replace(/[^a-zA-Z0-9-_]+/g, '_');
    XLSX.writeFile(wb, `GLORY_BIBLE_Audit_${safeName}.xlsx`);
    showToast({ type: 'success', message: 'Excel Audit Pack downloaded.' });
  }

  function handleExportCsv() {
    const headers = [
      'RecordType',
      'InvoiceNoOrTitle',
      'Date',
      'CategoryOrBillType',
      'Name',
      'ReferenceID',
      'BaseNet',
      'CGST_9',
      'SGST_9',
      'TotalGST_18',
      'GrossOrExpenseAmount',
      'ReceiptURL',
    ];

    const escapeCsv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

    const lines = [headers.join(',')];
    for (const inv of invoices) {
      lines.push(
        [
          'INVOICE',
          inv.invoiceNo,
          formatDateIN(inv.createdAt),
          inv.billType,
          inv.customerName,
          inv.referenceId || '',
          inv.netAmount,
          inv.cgst,
          inv.sgst,
          inv.totalGst,
          inv.paidAmount,
          '',
        ]
          .map(escapeCsv)
          .join(',')
      );
    }
    for (const exp of expenses) {
      lines.push(
        [
          'EXPENSE',
          exp.title,
          formatDateIN(exp.date),
          exp.category,
          '',
          '',
          '',
          '',
          '',
          '',
          exp.amount,
          exp.receiptUrl || '',
        ]
          .map(escapeCsv)
          .join(',')
      );
    }

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `GLORY_BIBLE_GST_Expenses.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast({ type: 'success', message: 'CSV Report downloaded.' });
  }

  async function handleMarkSent(e) {
    e.preventDefault();
    setSyncing(true);
    try {
      const res = await fetch('/api/auditor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          periodLabel: activeRange.label,
          startDate: activeRange.startDate || new Date().toISOString(),
          endDate: activeRange.endDate || new Date().toISOString(),
          totalTaxable: summary.totalTaxable,
          totalCgst: summary.totalCgst,
          totalSgst: summary.totalSgst,
          totalExpenses: summary.totalExpenses,
          notes: syncNotes.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast({ type: 'error', message: json.error || 'Sync failed.' });
        return;
      }
      showToast({
        type: 'success',
        message: `Period "${activeRange.label}" marked as Sent to Auditor.`,
      });
      setSyncModalOpen(false);
      setSyncNotes('');
      await loadReport();
    } catch {
      showToast({ type: 'error', message: 'Failed to log auditor sync.' });
    } finally {
      setSyncing(false);
    }
  }

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">
              Auditor Hub & GST Reports
            </h2>
            <p className="text-sm text-slate-500">
              Taxable value, CGST/SGST audit table, Cloudinary expense receipts, and 1-click exports
            </p>
          </div>

          <div className="no-print flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 px-3.5 py-2 text-xs font-semibold text-emerald-800 shadow-sm"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Export Excel (.xlsx)
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 px-3.5 py-2 text-xs font-semibold text-indigo-800 shadow-sm"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / PDF Pack
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setSyncModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-xs font-semibold shadow-sm"
              >
                <Send className="h-3.5 w-3.5" />
                Mark as Sent to Auditor
              </button>
            )}
          </div>
        </div>

        {/* Period Filter Bar */}
        <div className="no-print bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex flex-wrap items-end gap-4">
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
              Filter Mode
            </label>
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              {[
                { id: 'month', label: 'Month' },
                { id: 'quarter', label: 'Quarter' },
                { id: 'fy', label: 'Financial Year' },
                { id: 'custom', label: 'Custom Range' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setFilterMode(m.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    filterMode === m.id
                      ? 'bg-white text-indigo-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {filterMode === 'month' && (
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                Select Month
              </label>
              <input
                type="month"
                value={monthValue}
                onChange={(e) => setMonthValue(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm outline-none"
              />
            </div>
          )}

          {(filterMode === 'quarter' || filterMode === 'fy') && (
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                Financial Year
              </label>
              <select
                value={fyStartYear}
                onChange={(e) => setFyStartYear(Number(e.target.value))}
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm outline-none"
              >
                {[defaultFy - 1, defaultFy, defaultFy + 1].map((yr) => (
                  <option key={yr} value={yr}>
                    FY {yr}-{String(yr + 1).slice(-2)}
                  </option>
                ))}
              </select>
            </div>
          )}

          {filterMode === 'quarter' && (
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                Quarter
              </label>
              <select
                value={quarter}
                onChange={(e) => setQuarter(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm outline-none"
              >
                <option value="Q1">Q1 (Apr–Jun)</option>
                <option value="Q2">Q2 (Jul–Sep)</option>
                <option value="Q3">Q3 (Oct–Dec)</option>
                <option value="Q4">Q4 (Jan–Mar)</option>
              </select>
            </div>
          )}

          {filterMode === 'custom' && (
            <>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                  End Date
                </label>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm outline-none"
                />
              </div>
            </>
          )}

          <div className="ml-auto flex items-center gap-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 px-3 py-2 rounded-xl">
            <Calendar className="h-3.5 w-3.5" />
            <span>{activeRange.label}</span>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          <SummaryBox label="Taxable (Net)" value={formatINR(summary.totalTaxable)} />
          <SummaryBox label="CGST (9%)" value={formatINR(summary.totalCgst)} />
          <SummaryBox label="SGST (9%)" value={formatINR(summary.totalSgst)} />
          <SummaryBox label="Total GST (18%)" value={formatINR(summary.totalGst)} accent="indigo" />
          <SummaryBox label="Collections" value={formatINR(summary.totalCollections)} />
          <SummaryBox label="Expenses" value={formatINR(summary.totalExpenses)} accent="rose" />
          <SummaryBox label="Net Profit" value={formatINR(summary.netProfit)} accent="emerald" />
        </div>

        {/* GST Audit Table */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="text-base font-bold text-slate-900">
              GST Sales & Fee Audit Table ({invoices.length} Invoices)
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm">
              <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-3 text-left">Invoice No</th>
                  <th className="px-3 py-3 text-left">Date</th>
                  <th className="px-3 py-3 text-left">Type</th>
                  <th className="px-3 py-3 text-left">Name</th>
                  <th className="px-3 py-3 text-left">Reference ID</th>
                  <th className="px-3 py-3 text-right">Base (Net)</th>
                  <th className="px-3 py-3 text-right">CGST 9%</th>
                  <th className="px-3 py-3 text-right">SGST 9%</th>
                  <th className="px-3 py-3 text-right">Total GST</th>
                  <th className="px-3 py-3 text-right">Total Paid</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-8 text-center text-slate-400">
                      Loading audit records...
                    </td>
                  </tr>
                ) : (
                  invoices.map((inv) => (
                    <tr
                      key={inv._id}
                      onClick={() => setActiveInvoice(inv)}
                      className="hover:bg-indigo-50/40 cursor-pointer"
                    >
                      <td className="px-3 py-2.5 font-mono text-xs font-bold text-indigo-700">
                        {inv.invoiceNo}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-600">
                        {formatDateIN(inv.createdAt)}
                      </td>
                      <td className="px-3 py-2.5 text-xs uppercase font-semibold text-slate-600">
                        {inv.billType}
                      </td>
                      <td className="px-3 py-2.5 font-medium text-slate-900">
                        {inv.customerName}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-xs text-slate-500">
                        {inv.referenceId || '—'}
                      </td>
                      <td className="px-3 py-2.5 text-right">{formatINR(inv.netAmount)}</td>
                      <td className="px-3 py-2.5 text-right">{formatINR(inv.cgst)}</td>
                      <td className="px-3 py-2.5 text-right">{formatINR(inv.sgst)}</td>
                      <td className="px-3 py-2.5 text-right text-indigo-700 font-medium">
                        {formatINR(inv.totalGst)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-bold text-slate-900">
                        {formatINR(inv.paidAmount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {invoices.length > 0 && (
                <tfoot className="bg-slate-100 font-bold text-slate-900 border-t-2 border-slate-300">
                  <tr>
                    <td colSpan={5} className="px-3 py-3 text-right uppercase text-xs">
                      Period Totals
                    </td>
                    <td className="px-3 py-3 text-right">
                      {formatINR(summary.totalTaxable)}
                    </td>
                    <td className="px-3 py-3 text-right">
                      {formatINR(summary.totalCgst)}
                    </td>
                    <td className="px-3 py-3 text-right">
                      {formatINR(summary.totalSgst)}
                    </td>
                    <td className="px-3 py-3 text-right text-indigo-700">
                      {formatINR(summary.totalGst)}
                    </td>
                    <td className="px-3 py-3 text-right">
                      {formatINR(summary.totalCollections)}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>

        {/* Expenses & Cloudinary Receipts Audit List */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="text-base font-bold text-slate-900">
              Period Expenses & Receipts ({expenses.length})
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-left">Date</th>
                  <th className="px-4 py-3 text-left">Title</th>
                  <th className="px-4 py-3 text-left">Category</th>
                  <th className="px-4 py-3 text-left">Receipt Link</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {expenses.map((exp) => (
                  <tr key={exp._id}>
                    <td className="px-4 py-2.5 text-xs text-slate-600">
                      {formatDateIN(exp.date)}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-900">
                      {exp.title}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-600">
                      {exp.category}
                    </td>
                    <td className="px-4 py-2.5 text-xs">
                      {exp.receiptUrl ? (
                        <a
                          href={exp.receiptUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-indigo-600 hover:underline font-medium"
                        >
                          Open Receipt
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span className="text-slate-400">No file</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold">
                      {formatINR(exp.amount)}
                    </td>
                  </tr>
                ))}
                {expenses.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-xs text-slate-400">
                      No expenses in this period.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Auditor Sync Log */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="text-base font-bold text-slate-900">
              Auditor Sync Log
            </h3>
            <p className="text-xs text-slate-500">
              Tracks periodic GST & Expense packs marked as sent to the auditor
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-left">Period</th>
                  <th className="px-4 py-3 text-left">Shared At</th>
                  <th className="px-4 py-3 text-right">Taxable</th>
                  <th className="px-4 py-3 text-right">CGST + SGST</th>
                  <th className="px-4 py-3 text-right">Expenses</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-left">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((log) => (
                  <tr key={log._id}>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {log.periodLabel}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {formatDateIN(log.sharedAt)}
                    </td>
                    <td className="px-4 py-3 text-right text-xs">
                      {formatINR(log.totalTaxable)}
                    </td>
                    <td className="px-4 py-3 text-right text-xs">
                      {formatINR((log.totalCgst || 0) + (log.totalSgst || 0))}
                    </td>
                    <td className="px-4 py-3 text-right text-xs">
                      {formatINR(log.totalExpenses)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" />
                        {log.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {log.notes || '—'}
                    </td>
                  </tr>
                ))}
                {auditLogs.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-6 text-center text-xs text-slate-400">
                      No auditor sync events recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Mark Sent Modal */}
      {syncModalOpen && isAdmin && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900">
                Mark Period as Sent to Auditor
              </h3>
              <button
                type="button"
                onClick={() => setSyncModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 mb-3">
              Period: <strong>{activeRange.label}</strong>
            </p>
            <form onSubmit={handleMarkSent} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Audit Notes
                </label>
                <textarea
                  rows={3}
                  value={syncNotes}
                  onChange={(e) => setSyncNotes(e.target.value)}
                  placeholder="e.g., Emailed Excel GSTR-1 summary and Cloudinary receipt links."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSyncModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={syncing}
                  className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-xs font-semibold disabled:opacity-60"
                >
                  {syncing ? 'Logging...' : 'Confirm & Save Log'}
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

function SummaryBox({ label, value, accent }) {
  const color =
    accent === 'indigo'
      ? 'text-indigo-700'
      : accent === 'rose'
        ? 'text-rose-600'
        : accent === 'emerald'
          ? 'text-emerald-700'
          : 'text-slate-900';

  return (
    <div className="bg-white rounded-xl border border-slate-200 px-3.5 py-3 shadow-sm">
      <p className="text-[11px] font-semibold text-slate-400">{label}</p>
      <p className={`text-sm font-extrabold mt-1 ${color}`}>{value}</p>
    </div>
  );
}
