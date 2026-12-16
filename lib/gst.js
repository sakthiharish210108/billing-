/**
 * Calculates inclusive 18% GST from a gross paid amount with a 1-paisa rounding guard.
 *
 * Subtracting Net Amount and CGST for SGST guarantees Base + CGST + SGST always
 * equals Paid Amount to the exact paisa:
 * - ₹10,000 -> Net ₹8,474.58, CGST ₹762.71, SGST ₹762.71, Total GST ₹1,525.42
 * - ₹1,000  -> Net ₹847.46,   CGST ₹76.27,  SGST ₹76.27,  Total GST ₹152.54
 */
export function calculateInclusiveGst(rawPaidAmount) {
  const numeric = Number(rawPaidAmount);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return {
      paidAmount: 0,
      netAmount: 0,
      cgst: 0,
      sgst: 0,
      totalGst: 0,
    };
  }

  const paidAmount = Number(numeric.toFixed(2));
  const netAmount = Number(((paidAmount * 100) / 118).toFixed(2));
  const totalGst = Number((paidAmount - netAmount).toFixed(2));
  const cgst = Number((totalGst / 2).toFixed(2));
  const sgst = Number((paidAmount - netAmount - cgst).toFixed(2));

  return {
    paidAmount,
    netAmount,
    cgst,
    sgst,
    totalGst,
  };
}

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const inrCompactFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatINR(value, { compact = false } = {}) {
  const num = Number(value) || 0;
  return compact ? inrCompactFormatter.format(num) : inrFormatter.format(num);
}

export function formatDateIN(dateValue) {
  if (!dateValue) return '-';
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '-';
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}
