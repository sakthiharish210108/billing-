import { NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Customer from '@/models/Customer';
import Invoice from '@/models/Invoice';
import { requireAuth } from '@/lib/auth';
import {
  computeBirthdayStatus,
  formatDobDisplay,
  getBirthdayAlerts,
  normalizeDobToIso,
} from '@/lib/birthday';

function normalizePhone(p) {
  return String(p || '').replace(/\D/g, '').slice(-10);
}

export async function GET(request) {
  const { errorResponse } = await requireAuth(request);
  if (errorResponse) return errorResponse;

  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const search = String(searchParams.get('search') || '').trim();

    const query = search
      ? {
          $or: [
            { name: { $regex: search, $options: 'i' } },
            { phone: { $regex: search, $options: 'i' } },
            { email: { $regex: search, $options: 'i' } },
            { churchOrOrg: { $regex: search, $options: 'i' } },
            { referenceId: { $regex: search, $options: 'i' } },
          ],
        }
      : {};

    const [customers, invoices] = await Promise.all([
      Customer.find(query).sort({ createdAt: -1 }).lean(),
      Invoice.find().sort({ createdAt: -1 }).lean(),
    ]);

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

    const enriched = customers.map((c) => {
      const byId = invoicesByCustomerId.get(String(c._id)) || [];
      const pKey = normalizePhone(c.phone);
      const byPhone = pKey ? invoicesByPhone.get(pKey) || [] : [];

      const mergedMap = new Map();
      for (const inv of [...byId, ...byPhone]) {
        mergedMap.set(String(inv._id), inv);
      }
      const custInvoices = Array.from(mergedMap.values()).sort(
        (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
      );

      const totalSpent = Number(
        custInvoices.reduce((sum, i) => sum + (i.paidAmount || 0), 0).toFixed(2)
      );

      // Summarize every item purchased across invoices
      const itemMap = new Map();
      for (const inv of custInvoices) {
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

      const bday = computeBirthdayStatus(c.dob);

      return {
        ...c,
        formattedDob: formatDobDisplay(c.dob),
        birthdayStatus: bday,
        orderCount: custInvoices.length,
        computedTotalSpent: totalSpent,
        purchasedItems: Array.from(itemMap.values()),
        invoices: custInvoices,
      };
    });

    const allCustomersForAlerts =
      search === '' ? customers : await Customer.find().lean();
    const birthdayAlerts = getBirthdayAlerts(allCustomersForAlerts, 14);

    return NextResponse.json({
      customers: enriched,
      birthdayAlerts,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to load customers.' },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  const { errorResponse } = await requireAuth(request, {
    roles: ['admin', 'user'],
  });
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const name = String(body.name || '').trim();
    const phone = String(body.phone || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const address = String(body.address || '').trim();
    const dob = normalizeDobToIso(String(body.dob || '').trim());
    const gender = ['Male', 'Female', 'Other', ''].includes(body.gender)
      ? body.gender
      : '';
    const churchOrOrg = String(body.churchOrOrg || '').trim();
    const referenceId = String(body.referenceId || '').trim();
    const notes = String(body.notes || '').trim();

    if (!name || !phone) {
      return NextResponse.json(
        { error: 'Customer name and phone number are required.' },
        { status: 400 }
      );
    }

    await connectDB();
    const customer = await Customer.create({
      name,
      phone,
      email,
      address,
      dob,
      gender,
      churchOrOrg,
      referenceId,
      notes,
    });

    return NextResponse.json({ customer }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to create customer.' },
      { status: 500 }
    );
  }
}
