import { NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Product from '@/models/Product';
import Category from '@/models/Category'; // ensure Category model registered for populate
import { requireAuth } from '@/lib/auth';

export async function GET(request) {
  const { errorResponse } = await requireAuth(request);
  if (errorResponse) return errorResponse;

  try {
    await connectDB();
    void Category;
    const { searchParams } = new URL(request.url);
    const categoryId = searchParams.get('categoryId');
    const search = String(searchParams.get('search') || '').trim();
    const pageParam = searchParams.get('page');
    const limitParam = searchParams.get('limit');

    const query = {};
    if (categoryId && categoryId !== 'all') {
      query.categoryId = categoryId;
    }
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { sku: { $regex: search, $options: 'i' } },
      ];
    }

    if (limitParam) {
      const limit = Math.min(100, Math.max(1, parseInt(limitParam, 10) || 20));
      const page = Math.max(1, parseInt(pageParam || '1', 10) || 1);
      const skip = (page - 1) * limit;

      const [products, total] = await Promise.all([
        Product.find(query)
          .populate('categoryId', 'name slug type')
          .sort({ stockQty: -1, name: 1, createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        Product.countDocuments(query),
      ]);

      return NextResponse.json({
        products,
        total,
        page,
        limit,
        hasMore: skip + products.length < total,
      });
    }

    const products = await Product.find(query)
      .populate('categoryId', 'name slug type')
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json({ products, total: products.length, hasMore: false });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to load products.' },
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
    const sku = String(body.sku || '').trim().toUpperCase();
    const categoryId = body.categoryId;
    const purchasePrice = Number(body.purchasePrice) || 0;
    const sellingPrice = Number(body.sellingPrice) || 0;
    const stockQty = Math.max(0, Number(body.stockQty) || 0);
    const lowStockThreshold = Math.max(0, Number(body.lowStockThreshold ?? 5));
    const imageUrl = String(body.imageUrl || '').trim();
    const cloudinaryPublicId = String(body.cloudinaryPublicId || '').trim();

    if (!name || !sku || !categoryId || sellingPrice <= 0) {
      return NextResponse.json(
        { error: 'Name, SKU, category, and selling price are required.' },
        { status: 400 }
      );
    }

    await connectDB();
    const duplicate = await Product.findOne({ sku });
    if (duplicate) {
      return NextResponse.json(
        { error: `SKU "${sku}" already exists.` },
        { status: 409 }
      );
    }

    const created = await Product.create({
      name,
      sku,
      categoryId,
      purchasePrice,
      sellingPrice,
      stockQty,
      lowStockThreshold,
      imageUrl,
      cloudinaryPublicId,
    });

    const product = await Product.findById(created._id)
      .populate('categoryId', 'name slug type')
      .lean();

    return NextResponse.json({ product }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to create product.' },
      { status: 500 }
    );
  }
}
