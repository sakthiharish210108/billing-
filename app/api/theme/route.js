import { NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import ThemeSetting from '@/models/ThemeSetting';
import { requireAuth } from '@/lib/auth';
import { DEFAULT_THEME, isValidHexColor } from '@/lib/theme';

const ALLOWED_SHAPES = ['circle', 'rounded', 'square'];
const ALLOWED_FITS = ['cover', 'contain'];

function serializeTheme(doc) {
  if (!doc) return DEFAULT_THEME;
  return {
    presetName: doc.presetName || DEFAULT_THEME.presetName,
    primary60: doc.primary60 || DEFAULT_THEME.primary60,
    secondary30: doc.secondary30 || DEFAULT_THEME.secondary30,
    accent10: doc.accent10 || DEFAULT_THEME.accent10,
    logoUrl: doc.logoUrl || DEFAULT_THEME.logoUrl,
    logoShape: ALLOWED_SHAPES.includes(doc.logoShape)
      ? doc.logoShape
      : DEFAULT_THEME.logoShape,
    logoFit: ALLOWED_FITS.includes(doc.logoFit)
      ? doc.logoFit
      : DEFAULT_THEME.logoFit,
    updatedAt: doc.updatedAt,
  };
}

export async function GET() {
  try {
    await connectDB();
    const doc = await ThemeSetting.findOne({ key: 'domain-theme' }).lean();
    return NextResponse.json({ theme: serializeTheme(doc) });
  } catch {
    return NextResponse.json({ theme: DEFAULT_THEME });
  }
}

export async function PUT(request) {
  const { session, errorResponse } = await requireAuth(request);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    await connectDB();

    const existing = await ThemeSetting.findOne({ key: 'domain-theme' }).lean();
    const baseTheme = serializeTheme(existing);
    const isAdmin = session.role === 'admin';

    const logoUrl =
      body.logoUrl !== undefined
        ? String(body.logoUrl || '').trim() || DEFAULT_THEME.logoUrl
        : baseTheme.logoUrl;
    const logoShape = ALLOWED_SHAPES.includes(body.logoShape)
      ? body.logoShape
      : baseTheme.logoShape;
    const logoFit = ALLOWED_FITS.includes(body.logoFit)
      ? body.logoFit
      : baseTheme.logoFit;

    const primary60 = isAdmin && body.primary60
      ? String(body.primary60).trim().toUpperCase()
      : baseTheme.primary60;
    const secondary30 = isAdmin && body.secondary30
      ? String(body.secondary30).trim().toUpperCase()
      : baseTheme.secondary30;
    const accent10 = isAdmin && body.accent10
      ? String(body.accent10).trim().toUpperCase()
      : baseTheme.accent10;
    const presetName = isAdmin && body.presetName
      ? String(body.presetName).trim()
      : baseTheme.presetName;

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

    const updated = await ThemeSetting.findOneAndUpdate(
      { key: 'domain-theme' },
      {
        key: 'domain-theme',
        presetName,
        primary60,
        secondary30,
        accent10,
        logoUrl,
        logoShape,
        logoFit,
        updatedBy: session.email,
      },
      { upsert: true, new: true }
    ).lean();

    return NextResponse.json({
      theme: serializeTheme(updated),
      message: isAdmin
        ? 'Domain theme & web logo updated across GLORY BIBLE!'
        : 'Web logo updated across GLORY BIBLE!',
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to save theme.' },
      { status: 500 }
    );
  }
}
