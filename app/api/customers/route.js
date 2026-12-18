import { NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Customer from '@/models/Customer';
import Invoice from '@/models/Invoice';
import { requireAuth } from '@/lib/auth';
import {
  getBirthdayAlerts,
  normalizeDobToIso,
} from '@/lib/birthday';
import { enrichCustomersList } from '@/lib/customerEnrich';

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

    const enriched = enrichCustomersList(customers, invoices);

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
