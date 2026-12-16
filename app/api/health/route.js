import { NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import { isCloudinaryConfigured } from '@/lib/cloudinary';

export async function GET() {
  let dbConnected = false;
  let dbError = null;

  try {
    await connectDB();
    dbConnected = true;
  } catch (err) {
    dbError = err.message;
  }

  return NextResponse.json(
    {
      ok: dbConnected,
      mongodb: { connected: dbConnected, error: dbError },
      cloudinary: { configured: isCloudinaryConfigured() },
    },
    { status: dbConnected ? 200 : 503 }
  );
}
