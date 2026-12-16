import { NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Expense from '@/models/Expense';
import { requireAuth } from '@/lib/auth';

export async function GET(request) {
  const { errorResponse } = await requireAuth(request);
  if (errorResponse) return errorResponse;

  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    const category = searchParams.get('category');

    const query = {};
    if (category && category !== 'all') {
      query.category = category;
    }
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.date.$lte = end;
      }
    }

    const expenses = await Expense.find(query).sort({ date: -1 }).lean();
    return NextResponse.json({ expenses });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to load expenses.' },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  const { errorResponse } = await requireAuth(request, { adminOnly: true });
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const title = String(body.title || '').trim();
    const category = String(body.category || '').trim() || 'General';
    const amount = Number(body.amount);
    const date = body.date ? new Date(body.date) : new Date();
    const notes = String(body.notes || '').trim();
    const receiptUrl = String(body.receiptUrl || '').trim();
    const cloudinaryPublicId = String(body.cloudinaryPublicId || '').trim();

    if (!title || !Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json(
        { error: 'Expense title and a positive amount are required.' },
        { status: 400 }
      );
    }

    await connectDB();
    const expense = await Expense.create({
      title,
      category,
      amount: Number(amount.toFixed(2)),
      date,
      notes,
      receiptUrl,
      cloudinaryPublicId,
    });

    return NextResponse.json({ expense }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to log expense.' },
      { status: 500 }
    );
  }
}
