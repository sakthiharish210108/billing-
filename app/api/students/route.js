import { NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Student from '@/models/Student';
import { requireAuth } from '@/lib/auth';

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
            { course: { $regex: search, $options: 'i' } },
          ],
        }
      : {};

    const students = await Student.find(query).sort({ createdAt: -1 }).lean();
    return NextResponse.json({ students });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to load students.' },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  const { errorResponse } = await requireAuth(request, { adminOnly: true });
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const name = String(body.name || '').trim();
    const phone = String(body.phone || '').trim();
    const address = String(body.address || '').trim();
    const course = String(body.course || '').trim();
    const totalFees = Number(body.totalFees) || 0;
    const discount = Math.max(0, Number(body.discount) || 0);
    const totalPaid = Math.max(0, Number(body.totalPaid) || 0);

    if (!name || !phone || !course || totalFees <= 0) {
      return NextResponse.json(
        { error: 'Name, phone, course, and positive total fees are required.' },
        { status: 400 }
      );
    }

    const netPayable = Math.max(0, Number((totalFees - discount).toFixed(2)));
    const safePaid = Math.min(netPayable, Number(totalPaid.toFixed(2)));
    const balance = Math.max(0, Number((netPayable - safePaid).toFixed(2)));

    await connectDB();
    const student = await Student.create({
      name,
      phone,
      address,
      course,
      totalFees,
      discount,
      netPayable,
      totalPaid: safePaid,
      balance,
    });

    return NextResponse.json({ student }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to create student.' },
      { status: 500 }
    );
  }
}
