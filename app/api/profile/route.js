import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import { AUTH_COOKIE_NAME, requireAuth, signAuthToken } from '@/lib/auth';
import { normalizeDobToIso } from '@/lib/birthday';

function serializeProfile(user) {
  const roleLabel =
    user.role === 'admin'
      ? 'Founder & Shop Administrator'
      : user.role === 'auditor'
        ? 'Chartered GST Auditor'
        : 'Customer & Billing Desk User';

  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone || '',
    dob: user.dob || '',
    designation: user.designation || roleLabel,
    address: user.address || '',
    shopName: user.shopName || 'GLORY BIBLE',
    gstin: user.gstin || '33AABCG4829K1Z7',
    upiId: user.upiId || 'glorybible@okaxis',
    referenceId: user.referenceId || '',
    emergencyContact: user.emergencyContact || '',
    notes: user.notes || '',
    avatarUrl: user.avatarUrl || '',
    cloudinaryPublicId: user.cloudinaryPublicId || '',
    createdAt: user.createdAt,
  };
}

export async function GET(request) {
  const { session, errorResponse } = await requireAuth(request);
  if (errorResponse) return errorResponse;

  try {
    await connectDB();
    const user = await User.findById(session.userId).lean();
    if (!user) {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }
    return NextResponse.json({ profile: serializeProfile(user) });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to load profile.' },
      { status: 500 }
    );
  }
}

export async function PUT(request) {
  const { session, errorResponse } = await requireAuth(request);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    await connectDB();

    const user = await User.findById(session.userId);
    if (!user) {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }

    const isAdmin = session.role === 'admin';
    const selfAllowedKeys = new Set([
      'avatarUrl',
      'cloudinaryPublicId',
      'currentPassword',
      'newPassword',
    ]);
    const isSelfUpdateOnly = Object.keys(body).every((k) =>
      selfAllowedKeys.has(k)
    );

    if (!isAdmin && !isSelfUpdateOnly) {
      return NextResponse.json(
        { error: 'Only administrators can modify full organization profile details.' },
        { status: 403 }
      );
    }

    if (isAdmin) {
      if (body.name && String(body.name).trim()) {
        user.name = String(body.name).trim();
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
    }

    if (body.avatarUrl !== undefined)
      user.avatarUrl = String(body.avatarUrl).trim();
    if (body.cloudinaryPublicId !== undefined)
      user.cloudinaryPublicId = String(body.cloudinaryPublicId).trim();

    if (body.newPassword) {
      const currentPassword = String(body.currentPassword || '');
      const newPassword = String(body.newPassword || '');
      if (newPassword.length < 6) {
        return NextResponse.json(
          { error: 'New password must be at least 6 characters.' },
          { status: 400 }
        );
      }
      const valid = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!valid) {
        return NextResponse.json(
          { error: 'Current password is incorrect.' },
          { status: 400 }
        );
      }
      user.passwordHash = await bcrypt.hash(newPassword, 10);
    }

    await user.save();

    const token = await signAuthToken({
      userId: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
    });

    const response = NextResponse.json({
      profile: serializeProfile(user),
      message: 'Profile updated successfully.',
    });

    response.cookies.set(AUTH_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to update profile.' },
      { status: 500 }
    );
  }
}
