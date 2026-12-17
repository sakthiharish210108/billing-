import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import { requireAuth } from '@/lib/auth';
import { normalizeDobToIso } from '@/lib/birthday';

function serializeUser(u) {
  return {
    id: String(u._id),
    name: u.name,
    email: u.email,
    role: u.role,
    phone: u.phone || '',
    dob: u.dob || '',
    designation: u.designation || '',
    address: u.address || '',
    shopName: u.shopName || 'GLORY BIBLE',
    gstin: u.gstin || '33AABCG4829K1Z7',
    upiId: u.upiId || 'glorybible@okaxis',
    referenceId: u.referenceId || '',
    emergencyContact: u.emergencyContact || '',
    notes: u.notes || '',
    avatarUrl: u.avatarUrl || '',
    createdAt: u.createdAt,
  };
}

export async function GET(request) {
  const { errorResponse } = await requireAuth(request);
  if (errorResponse) return errorResponse;

  try {
    await connectDB();
    const users = await User.find().sort({ role: 1, createdAt: 1 }).lean();
    return NextResponse.json({ users: users.map(serializeUser) });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to load users.' },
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
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const role = ['admin', 'auditor', 'user'].includes(body.role)
      ? body.role
      : 'user';

    if (!name || !email || password.length < 6) {
      return NextResponse.json(
        { error: 'Name, email, and password (min 6 chars) are required.' },
        { status: 400 }
      );
    }

    await connectDB();
    const exists = await User.findOne({ email });
    if (exists) {
      return NextResponse.json(
        { error: 'A user with this email already exists.' },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const created = await User.create({
      name,
      email,
      passwordHash,
      role,
      phone: String(body.phone || '').trim(),
      dob: normalizeDobToIso(String(body.dob || '').trim()),
      designation: String(body.designation || '').trim(),
      address: String(body.address || '').trim(),
      shopName: String(body.shopName || 'GLORY BIBLE').trim(),
      gstin: String(body.gstin || '33AABCG4829K1Z7').trim().toUpperCase(),
      upiId: String(body.upiId || 'glorybible@okaxis').trim(),
      referenceId:
        String(body.referenceId || '').trim() ||
        `GB-${role.toUpperCase().slice(0, 3)}-${Math.floor(100 + Math.random() * 900)}`,
      emergencyContact: String(body.emergencyContact || '').trim(),
      notes: String(body.notes || '').trim(),
      avatarUrl: String(body.avatarUrl || '').trim(),
    });

    return NextResponse.json({ user: serializeUser(created) }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to create user.' },
      { status: 500 }
    );
  }
}
