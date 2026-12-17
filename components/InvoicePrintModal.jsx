'use client';

import { useState } from 'react';
import { Printer, X, FileText, Receipt } from 'lucide-react';
import { formatDateIN, formatINR } from '@/lib/gst';
import BrandLogo from '@/components/BrandLogo';

export default function InvoicePrintModal({ invoice, onClose }) {
  const [format, setFormat] = useState('a4'); // 'a4' | 'thermal'

  if (!invoice) return null;

  const isStudent = invoice.billType === 'student';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto print:static print:bg-transparent print:p-0 print:block">
      <div
        className={`print-only-container relative bg-white rounded-2xl shadow-2xl border border-slate-200 w-full ${
          format === 'thermal' ? 'max-w-sm thermal-receipt' : 'max-w-2xl'
        } overflow-hidden`}
      >
        {/* Modal Action Bar (Hidden in Print) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-2 bg-slate-50 border-b border-slate-200 px-5 py-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFormat('a4')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                format === 'a4'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              A4 GST Invoice
            </button>
            <button
              type="button"
              onClick={() => setFormat('thermal')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                format === 'thermal'
                  ? 'bg-teal-600 text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Receipt className="h-3.5 w-3.5" />
              80mm Thermal
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-1.5 text-xs font-semibold shadow-sm"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200"
              aria-label="Close invoice"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Printable Invoice Content */}
        <div className={format === 'thermal' ? 'p-4 text-xs' : 'p-7 text-sm'}>
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex items-start gap-3">
              <BrandLogo size="sm" />
              <div>
                <h2 className="text-lg font-extrabold tracking-tight text-indigo-900">
                  GLORY BIBLE
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Bible Shop &amp; Theological Training Centre
                </p>
                <p className="text-xs text-slate-500">
                  GST Tax Invoice (Inclusive 18% GST)
                </p>
              </div>
            </div>
            <div className={format === 'thermal' ? 'text-left' : 'sm:text-right'}>
              <span className="inline-block rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 uppercase">
                {isStudent ? 'Fee Tax Receipt' : 'Customer GST Invoice'}
              </span>
              <p className="font-bold text-slate-900 mt-1.5">
                {invoice.invoiceNo}
              </p>
              <p className="text-xs text-slate-500">
                Date: {formatDateIN(invoice.createdAt)}
              </p>
            </div>
          </div>

          {/* Customer / Student Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-4 border-b border-slate-200">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Billed To (Customer)
              </p>
              <p className="font-semibold text-slate-900 mt-1">
                {invoice.customerName}
              </p>
              {invoice.phone && (
                <p className="text-xs text-slate-600 mt-0.5">
                  Phone: {invoice.phone}
                </p>
              )}
              {invoice.address && (
                <p className="text-xs text-slate-600 mt-0.5">
                  {invoice.address}
                </p>
              )}
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Payment Details
              </p>
              <p className="text-xs text-slate-700 mt-1">
                Payment Mode:{' '}
                <span className="font-semibold text-slate-900">
                  {invoice.paymentMode}
                </span>
              </p>
              {invoice.referenceId && (
                <p className="text-xs text-slate-700 mt-0.5">
                  Reference ID:{' '}
                  <span className="font-mono font-semibold text-slate-900">
                    {invoice.referenceId}
                  </span>
                </p>
              )}
              {isStudent && (
                <p className="text-xs text-slate-700 mt-0.5">
                  Course:{' '}
                  <span className="font-semibold text-slate-900">
                    {invoice.courseOrItems}
                  </span>
                </p>
              )}
            </div>
          </div>

          {/* Line Items / Fee Summary */}
          <div className="py-4 border-b border-slate-200">
            {isStudent ? (
              <div className="space-y-2">
                <div className="flex justify-between text-xs text-slate-600">
                  <span>Course / Program</span>
                  <span className="font-medium text-slate-900 text-right">
                    {invoice.courseOrItems}
                  </span>
                </div>
                {invoice.totalFeesSnapshot !== null &&
                  invoice.totalFeesSnapshot !== undefined && (
                    <div className="flex justify-between text-xs text-slate-600">
                      <span>Total Course Fees</span>
                      <span>{formatINR(invoice.totalFeesSnapshot)}</span>
                    </div>
                  )}
                {Number(invoice.discountSnapshot) > 0 && (
                  <div className="flex justify-between text-xs text-emerald-700">
                    <span>Discount Applied</span>
                    <span>- {formatINR(invoice.discountSnapshot)}</span>
                  </div>
                )}
              </div>
            ) : (
              <div>
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-1.5 text-left font-semibold">Item</th>
                      <th className="py-1.5 text-right font-semibold">Qty</th>
                      <th className="py-1.5 text-right font-semibold">Rate</th>
                      <th className="py-1.5 text-right font-semibold">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoice.items && invoice.items.length > 0 ? (
                      invoice.items.map((item, idx) => (
                        <tr
                          key={`${item.sku || item.name}-${idx}`}
                          className="border-b border-slate-100"
                        >
                          <td className="py-1.5 text-slate-800">{item.name}</td>
                          <td className="py-1.5 text-right text-slate-700">
                            {item.qty}
                          </td>
                          <td className="py-1.5 text-right text-slate-700">
                            {formatINR(item.unitPrice)}
                          </td>
                          <td className="py-1.5 text-right font-medium text-slate-900">
                            {formatINR(item.lineTotal)}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4} className="py-2 text-slate-700">
                          {invoice.courseOrItems}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Inclusive 18% GST Breakdown */}
          <div className="py-4 space-y-2">
            <div className="flex justify-between text-xs text-slate-600">
              <span>{isStudent ? 'Base Fee (Taxable Value)' : 'Taxable Value (Net)'}</span>
              <span className="font-medium text-slate-900">
                {formatINR(invoice.netAmount)}
              </span>
            </div>
            <div className="flex justify-between text-xs text-slate-600">
              <span>CGST (9%)</span>
              <span className="font-medium text-slate-900">
                {formatINR(invoice.cgst)}
              </span>
            </div>
            <div className="flex justify-between text-xs text-slate-600">
              <span>SGST (9%)</span>
              <span className="font-medium text-slate-900">
                {formatINR(invoice.sgst)}
              </span>
            </div>
            <div className="flex justify-between text-xs text-indigo-700 font-medium">
              <span>Total GST (18% Inclusive)</span>
              <span>{formatINR(invoice.totalGst)}</span>
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-slate-200 text-base font-bold text-slate-900">
              <span>Paid Amount</span>
              <span className="text-indigo-700">
                {formatINR(invoice.paidAmount)}
              </span>
            </div>

            {isStudent && invoice.balanceAfterPayment > 0 && (
              <div className="flex justify-between items-center rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-semibold text-amber-900 mt-2">
                <span>Remaining Balance</span>
                <span>{formatINR(invoice.balanceAfterPayment)}</span>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-dashed border-slate-300 text-center text-[11px] text-slate-500">
            Thank you for partnering with GLORY BIBLE. This is a computer-generated GST invoice.
          </div>
        </div>
      </div>
    </div>
  );
}
