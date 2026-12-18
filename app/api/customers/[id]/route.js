import { NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Customer from '@/models/Customer';
import Invoice from '@/models/Invoice';
import { requireAuth } from '@/lib/auth';
import { normalizeDobToIso } from '@/lib/birthday';
import { buildEnrichedCustomer, normalizePhone } from '@/lib/customerEnrich';

export async function GET(request, context) {
  const { errorResponse } = await requireAuth(request);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    await connectDB();

    const customer = await Customer.findById(id).lean();
    if (!customer) {
      return NextResponse.json({ error: 'Customer not found.' }, { status: 404 });
    }

    const pKey = normalizePhone(customer.phone);
    const orClauses = [{ customerId: customer._id }];
    if (pKey) {
      orClauses.push({ phone: { $regex: `${pKey}$` } });
    }

    const invoices = await Invoice.find({ $or: orClauses })
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json({
      customer: buildEnrichedCustomer(customer, invoices),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to load customer details.' },
      { status: 500 }
    );
  }
}

export async function PUT(request, context) {
  const { errorResponse } = await requireAuth(request, {
    roles: ['admin', 'user'],
  });
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const body = await request.json();
    await connectDB();

    const customer = await Customer.findById(id);
    if (!customer) {
      return NextResponse.json({ error: 'Customer not found.' }, { status: 404 });
    }

    if (body.name) customer.name = String(body.name).trim();
    if (body.phone) customer.phone = String(body.phone).trim();
    if (body.email !== undefined)
      customer.email = String(body.email).trim().toLowerCase();
    if (body.address !== undefined)
      customer.address = String(body.address).trim();
    if (body.dob !== undefined)
      customer.dob = normalizeDobToIso(String(body.dob).trim());
    if (
      body.gender !== undefined &&
      ['Male', 'Female', 'Other', ''].includes(body.gender)
    ) {
      customer.gender = body.gender;
    }
    if (body.churchOrOrg !== undefined)
      customer.churchOrOrg = String(body.churchOrOrg).trim();
    if (body.referenceId !== undefined)
      customer.referenceId = String(body.referenceId).trim();
    if (body.notes !== undefined) customer.notes = String(body.notes).trim();

    await customer.save();
    return NextResponse.json({ customer });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to update customer.' },
      { status: 500 }
    );
  }
}

export async function DELETE(request, context) {
  const { errorResponse } = await requireAuth(request, { adminOnly: true });
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    await connectDB();
    const deleted = await Customer.findByIdAndDelete(id);
    if (!deleted) {
      return NextResponse.json({ error: 'Customer not found.' }, { status: 404 });
    }
    return NextResponse.json({ message: 'Customer deleted.' });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to delete customer.' },
      { status: 500 }
    );
  }
}
