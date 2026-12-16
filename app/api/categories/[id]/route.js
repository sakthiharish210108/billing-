import { NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Category from '@/models/Category';
import { requireAuth } from '@/lib/auth';

export async function DELETE(request, context) {
  const { errorResponse } = await requireAuth(request, { adminOnly: true });
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    await connectDB();
    const deleted = await Category.findByIdAndDelete(id);
    if (!deleted) {
      return NextResponse.json({ error: 'Category not found.' }, { status: 404 });
    }
    return NextResponse.json({ message: 'Category deleted.' });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to delete category.' },
      { status: 500 }
    );
  }
}
