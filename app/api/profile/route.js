import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import { AUTH_COOKIE_NAME, requireAuth, signAuthToken } from '@/lib/auth';

function serializeProfile(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone || '',
    designation:
      user.designation ||
      (user.role === 'admin' ? 'Shop & Institute Administrator' : 'External GST Auditor'),
    address: user.address || '',
    shopName: user.shopName || 'GLORY BIBLE',
    gstin: user.gstin || '',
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
  const { session, errorResponse } = await requireAuth(request, { adminOnly: true });
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    await connectDB();

    const user = await User.findById(session.userId);
    if (!user) {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }

    if (body.name && String(body.name).trim()) {
      user.name = String(body.name).trim();
    }
    if (body.phone !== undefined) user.phone = String(body.phone).trim();
    if (body.designation !== undefined)
      user.designation = String(body.designation).trim();
    if (body.address !== undefined) user.address = String(body.address).trim();
    if (body.shopName !== undefined && String(body.shopName).trim())
      user.shopName = String(body.shopName).trim();
    if (body.gstin !== undefined)
      user.gstin = String(body.gstin).trim().toUpperCase();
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
