import { NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import ThemeSetting from '@/models/ThemeSetting';
import { requireAuth } from '@/lib/auth';
import { DEFAULT_THEME, isValidHexColor } from '@/lib/theme';

export async function GET() {
  try {
    await connectDB();
    const doc = await ThemeSetting.findOne({ key: 'domain-theme' }).lean();
    if (!doc) {
      return NextResponse.json({ theme: DEFAULT_THEME });
    }
    return NextResponse.json({
      theme: {
        presetName: doc.presetName || DEFAULT_THEME.presetName,
        primary60: doc.primary60 || DEFAULT_THEME.primary60,
        secondary30: doc.secondary30 || DEFAULT_THEME.secondary30,
        accent10: doc.accent10 || DEFAULT_THEME.accent10,
        updatedAt: doc.updatedAt,
      },
    });
  } catch {
    return NextResponse.json({ theme: DEFAULT_THEME });
  }
}

export async function PUT(request) {
  const { session, errorResponse } = await requireAuth(request, { adminOnly: true });
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const primary60 = String(body.primary60 || '').trim().toUpperCase();
    const secondary30 = String(body.secondary30 || '').trim().toUpperCase();
    const accent10 = String(body.accent10 || '').trim().toUpperCase();
    const presetName =
      String(body.presetName || '').trim() || 'Custom 60-30-10 Palette';

    if (
      !isValidHexColor(primary60) ||
      !isValidHexColor(secondary30) ||
      !isValidHexColor(accent10)
    ) {
      return NextResponse.json(
        { error: 'Invalid color hex format. Use #RRGGBB for all 3 colors.' },
        { status: 400 }
      );
    }

    await connectDB();
    const updated = await ThemeSetting.findOneAndUpdate(
      { key: 'domain-theme' },
      {
        key: 'domain-theme',
        presetName,
        primary60,
        secondary30,
        accent10,
        updatedBy: session.email,
      },
      { upsert: true, new: true }
    ).lean();

    return NextResponse.json({
      theme: {
        presetName: updated.presetName,
        primary60: updated.primary60,
        secondary30: updated.secondary30,
        accent10: updated.accent10,
        updatedAt: updated.updatedAt,
      },
      message: 'Domain theme updated across GLORY BIBLE!',
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to save theme.' },
      { status: 500 }
    );
  }
}
