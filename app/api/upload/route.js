import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { uploadBufferToCloudinary } from '@/lib/cloudinary';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export async function POST(request) {
  const { session, errorResponse } = await requireAuth(request);
  if (errorResponse) return errorResponse;

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    const folder = String(formData.get('folder') || 'glory-bibbls').trim();

    if (
      session.role !== 'admin' &&
      !folder.includes('avatars') &&
      !folder.includes('branding')
    ) {
      return NextResponse.json(
        { error: 'Admin access is required for shop/receipt uploads.' },
        { status: 403 }
      );
    }

    if (!file || typeof file.arrayBuffer !== 'function') {
      return NextResponse.json(
        { error: 'Please select a valid image or receipt file.' },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: 'File size must be 10 MB or less.' },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const result = await uploadBufferToCloudinary(buffer, folder);

    return NextResponse.json({
      url: result.secure_url,
      publicId: result.public_id,
      resourceType: result.resource_type,
      bytes: result.bytes,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Cloudinary upload failed.' },
      { status: 500 }
    );
  }
}
