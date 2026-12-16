import { NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Student from '@/models/Student';
import { requireAuth } from '@/lib/auth';

export async function PUT(request, context) {
  const { errorResponse } = await requireAuth(request, { adminOnly: true });
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const body = await request.json();
    await connectDB();

    const existing = await Student.findById(id);
    if (!existing) {
      return NextResponse.json({ error: 'Student not found.' }, { status: 404 });
    }

    const totalFees =
      body.totalFees !== undefined ? Number(body.totalFees) : existing.totalFees;
    const discount =
      body.discount !== undefined ? Math.max(0, Number(body.discount)) : existing.discount;
    const netPayable = Math.max(0, Number((totalFees - discount).toFixed(2)));
    const balance = Math.max(0, Number((netPayable - existing.totalPaid).toFixed(2)));

    existing.name = body.name ? String(body.name).trim() : existing.name;
    existing.phone = body.phone ? String(body.phone).trim() : existing.phone;
    existing.address =
      body.address !== undefined ? String(body.address).trim() : existing.address;
    existing.course = body.course ? String(body.course).trim() : existing.course;
    existing.totalFees = totalFees;
    existing.discount = discount;
    existing.netPayable = netPayable;
    existing.balance = balance;

    await existing.save();
    return NextResponse.json({ student: existing });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to update student.' },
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
    const deleted = await Student.findByIdAndDelete(id);
    if (!deleted) {
      return NextResponse.json({ error: 'Student not found.' }, { status: 404 });
    }
    return NextResponse.json({ message: 'Student deleted.' });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to delete student.' },
      { status: 500 }
    );
  }
}
