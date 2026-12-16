import { NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Expense from '@/models/Expense';
import { requireAuth } from '@/lib/auth';
import { deleteFromCloudinary } from '@/lib/cloudinary';

export async function DELETE(request, context) {
  const { errorResponse } = await requireAuth(request, { adminOnly: true });
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    await connectDB();
    const deleted = await Expense.findByIdAndDelete(id);
    if (!deleted) {
      return NextResponse.json({ error: 'Expense not found.' }, { status: 404 });
    }

    if (deleted.cloudinaryPublicId) {
      await deleteFromCloudinary(deleted.cloudinaryPublicId).catch(() => {});
    }

    return NextResponse.json({ message: 'Expense deleted.' });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to delete expense.' },
      { status: 500 }
    );
  }
}
