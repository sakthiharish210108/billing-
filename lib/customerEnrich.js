import { computeBirthdayStatus, formatDobDisplay } from '@/lib/birthday';

export function normalizePhone(p) {
  return String(p || '').replace(/\D/g, '').slice(-10);
}

/**
 * Attaches invoices, itemized purchased products, and birthday status to a customer record.
 */
export function buildEnrichedCustomer(customer, custInvoices = []) {
  const sortedInvoices = [...custInvoices].sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  );

  const totalSpent = Number(
    sortedInvoices.reduce((sum, i) => sum + (i.paidAmount || 0), 0).toFixed(2)
  );

  const itemMap = new Map();
  for (const inv of sortedInvoices) {
    if (Array.isArray(inv.items) && inv.items.length > 0) {
      for (const it of inv.items) {
        const key = it.sku || it.name;
        const prev = itemMap.get(key) || {
          name: it.name,
          sku: it.sku || '',
          qty: 0,
          totalAmount: 0,
        };
        prev.qty += it.qty || 1;
        prev.totalAmount = Number(
          (prev.totalAmount + (it.lineTotal || 0)).toFixed(2)
        );
        itemMap.set(key, prev);
      }
    } else if (inv.courseOrItems) {
      const prev = itemMap.get(inv.courseOrItems) || {
        name: inv.courseOrItems,
        sku: '',
        qty: 1,
        totalAmount: 0,
      };
      prev.totalAmount = Number(
        (prev.totalAmount + (inv.paidAmount || 0)).toFixed(2)
      );
      itemMap.set(inv.courseOrItems, prev);
    }
  }

  return {
    ...customer,
    formattedDob: formatDobDisplay(customer.dob),
    birthdayStatus: computeBirthdayStatus(customer.dob),
    orderCount: sortedInvoices.length,
    computedTotalSpent: totalSpent,
    purchasedItems: Array.from(itemMap.values()),
    invoices: sortedInvoices,
  };
}

export function enrichCustomersList(customers = [], invoices = []) {
  const invoicesByCustomerId = new Map();
  const invoicesByPhone = new Map();

  for (const inv of invoices) {
    if (inv.customerId) {
      const key = String(inv.customerId);
      if (!invoicesByCustomerId.has(key)) invoicesByCustomerId.set(key, []);
      invoicesByCustomerId.get(key).push(inv);
    }
    const pKey = normalizePhone(inv.phone);
    if (pKey) {
      if (!invoicesByPhone.has(pKey)) invoicesByPhone.set(pKey, []);
      invoicesByPhone.get(pKey).push(inv);
    }
  }

  return customers.map((c) => {
    const byId = invoicesByCustomerId.get(String(c._id)) || [];
    const pKey = normalizePhone(c.phone);
    const byPhone = pKey ? invoicesByPhone.get(pKey) || [] : [];

    const mergedMap = new Map();
    for (const inv of [...byId, ...byPhone]) {
      mergedMap.set(String(inv._id), inv);
    }
    return buildEnrichedCustomer(c, Array.from(mergedMap.values()));
  });
}
