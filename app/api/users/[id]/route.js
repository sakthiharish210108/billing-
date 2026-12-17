import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import { requireAuth } from '@/lib/auth';
import { normalizeDobToIso } from '@/lib/birthday';

export async function PUT(request, context) {
  const { errorResponse } = await requireAuth(request, { adminOnly: true });
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const body = await request.json();
    await connectDB();

    const user = await User.findById(id);
    if (!user) {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }

    if (body.name) user.name = String(body.name).trim();
    if (body.role && ['admin', 'auditor', 'user'].includes(body.role)) {
      user.role = body.role;
    }
    if (body.phone !== undefined) user.phone = String(body.phone).trim();
    if (body.dob !== undefined)
      user.dob = normalizeDobToIso(String(body.dob).trim());
    if (body.designation !== undefined)
      user.designation = String(body.designation).trim();
    if (body.address !== undefined) user.address = String(body.address).trim();
    if (body.shopName !== undefined && String(body.shopName).trim())
      user.shopName = String(body.shopName).trim();
    if (body.gstin !== undefined)
      user.gstin = String(body.gstin).trim().toUpperCase();
    if (body.upiId !== undefined) user.upiId = String(body.upiId).trim();
    if (body.referenceId !== undefined)
      user.referenceId = String(body.referenceId).trim();
    if (body.emergencyContact !== undefined)
      user.emergencyContact = String(body.emergencyContact).trim();
    if (body.notes !== undefined) user.notes = String(body.notes).trim();

    if (body.password && String(body.password).trim()) {
      const pw = String(body.password).trim();
      if (pw.length < 6) {
        return NextResponse.json(
          { error: 'Password must be at least 6 characters.' },
          { status: 400 }
        );
      }
      user.passwordHash = await bcrypt.hash(pw, 10);
    }

    await user.save();
    return NextResponse.json({
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        dob: user.dob,
        designation: user.designation,
        address: user.address,
        shopName: user.shopName,
        gstin: user.gstin,
        upiId: user.upiId,
        referenceId: user.referenceId,
        emergencyContact: user.emergencyContact,
        notes: user.notes,
        avatarUrl: user.avatarUrl,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to update user.' },
      { status: 500 }
    );
  }
}

export async function DELETE(request, context) {
  const { session, errorResponse } = await requireAuth(request, { adminOnly: true });
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    if (String(session.userId) === String(id)) {
      return NextResponse.json(
        { error: 'You cannot delete the currently signed-in admin account.' },
        { status: 400 }
      );
    }

    await connectDB();
    const deleted = await User.findByIdAndDelete(id);
    if (!deleted) {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }
    return NextResponse.json({ message: 'User deleted.' });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to delete user.' },
      { status: 500 }
    );
  }
}
