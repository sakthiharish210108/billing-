import { NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Invoice from '@/models/Invoice';
import Customer from '@/models/Customer';
import Product from '@/models/Product';
import { requireAuth } from '@/lib/auth';
import { calculateInclusiveGst } from '@/lib/gst';
import { generateNextInvoiceNo } from '@/lib/invoiceNumber';

const ALLOWED_PAYMENT_MODES = ['Cash', 'UPI', 'Card', 'Bank Transfer'];

function normalizePhone(p) {
  return String(p || '').replace(/\D/g, '').slice(-10);
}

export async function GET(request) {
  const { errorResponse } = await requireAuth(request);
  if (errorResponse) return errorResponse;

  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const billType = searchParams.get('billType');
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');

    const query = {};
    if (billType && ['shop', 'customer', 'student'].includes(billType)) {
      query.billType = billType;
    }
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.createdAt.$lte = end;
      }
    }

    const invoices = await Invoice.find(query)
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();

    return NextResponse.json({ invoices });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to load invoices.' },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  const { errorResponse } = await requireAuth(request, {
    roles: ['admin', 'user'],
  });
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const paymentMode = ALLOWED_PAYMENT_MODES.includes(body.paymentMode)
      ? body.paymentMode
      : 'Cash';
    const referenceId = String(body.referenceId || '').trim();

    await connectDB();

    let customerDoc = null;
    if (body.customerId) {
      customerDoc = await Customer.findById(body.customerId).lean();
    } else if (body.phone) {
      const last10 = normalizePhone(body.phone);
      if (last10) {
        customerDoc = await Customer.findOne({
          phone: { $regex: `${last10}$` },
        }).lean();
      }
    }

    const customerName =
      String(body.customerName || '').trim() ||
      customerDoc?.name ||
      'Walk-in Customer';
    const phone = String(body.phone || '').trim() || customerDoc?.phone || '';
    const address =
      String(body.address || '').trim() || customerDoc?.address || '';
    const requestedItems = Array.isArray(body.items) ? body.items : [];

    if (requestedItems.length === 0) {
      return NextResponse.json(
        { error: 'Please add at least one product to generate a GST bill.' },
        { status: 400 }
      );
    }

    const normalizedItems = [];
    let grossTotal = 0;

    for (const entry of requestedItems) {
      const qty = Math.floor(Number(entry.qty));
      if (!entry.productId || !Number.isFinite(qty) || qty <= 0) {
        return NextResponse.json(
          { error: 'Each line item requires a valid product and positive quantity.' },
          { status: 400 }
        );
      }

      const product = await Product.findById(entry.productId).lean();
      if (!product) {
        return NextResponse.json(
          { error: 'One of the selected products no longer exists.' },
          { status: 404 }
        );
      }

      if (product.stockQty < qty) {
        return NextResponse.json(
          {
            error: `Insufficient stock for "${product.name}". Available: ${product.stockQty} counts.`,
          },
          { status: 400 }
        );
      }

      const lineTotal = Number((product.sellingPrice * qty).toFixed(2));
      grossTotal += lineTotal;
      normalizedItems.push({
        productId: product._id,
        name: product.name,
        sku: product.sku,
        qty,
        unitPrice: product.sellingPrice,
        lineTotal,
      });
    }

    const deducted = [];
    try {
      for (const item of normalizedItems) {
        const updatedProduct = await Product.findOneAndUpdate(
          { _id: item.productId, stockQty: { $gte: item.qty } },
          { $inc: { stockQty: -item.qty } },
          { new: true }
        );

        if (!updatedProduct) {
          throw new Error(
            `Stock changed concurrently for "${item.name}". Please retry.`
          );
        }
        deducted.push(item);
      }

      const gst = calculateInclusiveGst(grossTotal);
      const invoiceNo = await generateNextInvoiceNo();
      const courseOrItems = normalizedItems
        .map((item) => `${item.name} x${item.qty}`)
        .join(', ');

      const invoice = await Invoice.create({
        invoiceNo,
        billType: 'shop',
        customerId: customerDoc?._id || null,
        studentId: null,
        customerName,
        phone,
        address,
        courseOrItems,
        items: normalizedItems,
        referenceId,
        paymentMode,
        paidAmount: gst.paidAmount,
        netAmount: gst.netAmount,
        cgst: gst.cgst,
        sgst: gst.sgst,
        totalGst: gst.totalGst,
        balanceAfterPayment: 0,
      });

      if (customerDoc?._id) {
        await Customer.findByIdAndUpdate(customerDoc._id, {
          $inc: { totalOrders: 1, totalSpent: gst.paidAmount },
          $set: { lastPurchaseAt: new Date() },
        });
      }

      return NextResponse.json({ invoice }, { status: 201 });
    } catch (err) {
      await Promise.all(
        deducted.map((item) =>
          Product.findByIdAndUpdate(item.productId, {
            $inc: { stockQty: item.qty },
          })
        )
      );
      throw err;
    }
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to create invoice.' },
      { status: 500 }
    );
  }
}
