import { NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Product from '@/models/Product';
import Category from '@/models/Category';
import { requireAuth } from '@/lib/auth';
import { deleteFromCloudinary } from '@/lib/cloudinary';

export async function PUT(request, context) {
  const { errorResponse } = await requireAuth(request, { adminOnly: true });
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const body = await request.json();
    await connectDB();
    void Category;

    const product = await Product.findById(id);
    if (!product) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }

    // Quick Stock In / Stock Out delta update
    if (body.stockDelta !== undefined) {
      const delta = Number(body.stockDelta);
      if (!Number.isFinite(delta)) {
        return NextResponse.json(
          { error: 'Invalid stock adjustment value.' },
          { status: 400 }
        );
      }
      const nextQty = product.stockQty + delta;
      if (nextQty < 0) {
        return NextResponse.json(
          { error: 'Stock quantity cannot drop below zero.' },
          { status: 400 }
        );
      }
      product.stockQty = nextQty;
      await product.save();
      const populated = await Product.findById(id)
        .populate('categoryId', 'name slug type')
        .lean();
      return NextResponse.json({ product: populated });
    }

    if (body.name) product.name = String(body.name).trim();
    if (body.sku) product.sku = String(body.sku).trim().toUpperCase();
    if (body.categoryId) product.categoryId = body.categoryId;
    if (body.purchasePrice !== undefined)
      product.purchasePrice = Math.max(0, Number(body.purchasePrice));
    if (body.sellingPrice !== undefined)
      product.sellingPrice = Math.max(0, Number(body.sellingPrice));
    if (body.stockQty !== undefined)
      product.stockQty = Math.max(0, Number(body.stockQty));
    if (body.lowStockThreshold !== undefined)
      product.lowStockThreshold = Math.max(0, Number(body.lowStockThreshold));
    if (body.imageUrl !== undefined)
      product.imageUrl = String(body.imageUrl).trim();
    if (body.cloudinaryPublicId !== undefined)
      product.cloudinaryPublicId = String(body.cloudinaryPublicId).trim();

    await product.save();
    const populated = await Product.findById(id)
      .populate('categoryId', 'name slug type')
      .lean();

    return NextResponse.json({ product: populated });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to update product.' },
      { status: 500 }
    );
  }
}

export async function DELETE(request, context) {
  const { errorResponse } = await requireAuth(request, { adminOnly: true });
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    await connectDB();
    const product = await Product.findByIdAndDelete(id);
    if (!product) {
      return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    }

    if (product.cloudinaryPublicId) {
      await deleteFromCloudinary(product.cloudinaryPublicId).catch(() => {});
    }

    return NextResponse.json({ message: 'Product deleted.' });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to delete product.' },
      { status: 500 }
    );
  }
}
