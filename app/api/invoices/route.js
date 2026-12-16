import { NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Invoice from '@/models/Invoice';
import Student from '@/models/Student';
import Product from '@/models/Product';
import { requireAuth } from '@/lib/auth';
import { calculateInclusiveGst } from '@/lib/gst';
import { generateNextInvoiceNo } from '@/lib/invoiceNumber';

const ALLOWED_PAYMENT_MODES = ['Cash', 'UPI', 'Card', 'Bank Transfer'];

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
    if (billType && ['student', 'shop'].includes(billType)) {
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
  const { errorResponse } = await requireAuth(request, { adminOnly: true });
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const billType = body.billType;
    const paymentMode = ALLOWED_PAYMENT_MODES.includes(body.paymentMode)
      ? body.paymentMode
      : 'Cash';
    const referenceId = String(body.referenceId || '').trim();

    await connectDB();

    if (billType === 'student') {
      const studentId = body.studentId;
      const gst = calculateInclusiveGst(body.paidAmount);

      if (!studentId || gst.paidAmount <= 0) {
        return NextResponse.json(
          { error: 'Please select a student and enter a positive payment amount.' },
          { status: 400 }
        );
      }

      const studentBefore = await Student.findById(studentId).lean();
      if (!studentBefore) {
        return NextResponse.json({ error: 'Student not found.' }, { status: 404 });
      }

      if (gst.paidAmount > Number(studentBefore.balance.toFixed(2))) {
        return NextResponse.json(
          {
            error: `Payment exceeds remaining student balance (₹${studentBefore.balance.toFixed(
              2
            )}).`,
          },
          { status: 400 }
        );
      }

      const updatedStudent = await Student.findOneAndUpdate(
        { _id: studentId, balance: { $gte: gst.paidAmount } },
        {
          $inc: {
            totalPaid: gst.paidAmount,
            balance: -gst.paidAmount,
          },
        },
        { new: true }
      );

      if (!updatedStudent) {
        return NextResponse.json(
          { error: 'Insufficient remaining fee balance for this installment.' },
          { status: 409 }
        );
      }

      // Normalize 2-decimal precision on student running totals
      updatedStudent.totalPaid = Number(updatedStudent.totalPaid.toFixed(2));
      updatedStudent.balance = Math.max(
        0,
        Number(updatedStudent.balance.toFixed(2))
      );
      await updatedStudent.save();

      try {
        const invoiceNo = await generateNextInvoiceNo();
        const invoice = await Invoice.create({
          invoiceNo,
          billType: 'student',
          studentId: updatedStudent._id,
          customerName: updatedStudent.name,
          phone: updatedStudent.phone,
          address: updatedStudent.address,
          courseOrItems: updatedStudent.course,
          referenceId,
          paymentMode,
          paidAmount: gst.paidAmount,
          netAmount: gst.netAmount,
          cgst: gst.cgst,
          sgst: gst.sgst,
          totalGst: gst.totalGst,
          balanceAfterPayment: updatedStudent.balance,
          totalFeesSnapshot: updatedStudent.totalFees,
          discountSnapshot: updatedStudent.discount,
        });

        return NextResponse.json(
          { invoice, student: updatedStudent },
          { status: 201 }
        );
      } catch (err) {
        await Student.findByIdAndUpdate(studentId, {
          $inc: { totalPaid: -gst.paidAmount, balance: gst.paidAmount },
        });
        throw err;
      }
    }

    if (billType === 'shop') {
      const customerName = String(body.customerName || '').trim() || 'Walk-in Customer';
      const phone = String(body.phone || '').trim();
      const address = String(body.address || '').trim();
      const requestedItems = Array.isArray(body.items) ? body.items : [];

      if (requestedItems.length === 0) {
        return NextResponse.json(
          { error: 'Please add at least one product to generate a shop bill.' },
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
              error: `Insufficient stock for "${product.name}". Available: ${product.stockQty}.`,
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

        return NextResponse.json({ invoice }, { status: 201 });
      } catch (err) {
        // Roll back any deducted stock items
        await Promise.all(
          deducted.map((item) =>
            Product.findByIdAndUpdate(item.productId, {
              $inc: { stockQty: item.qty },
            })
          )
        );
        throw err;
      }
    }

    return NextResponse.json(
      { error: 'Invalid billType. Expected "student" or "shop".' },
      { status: 400 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to create invoice.' },
      { status: 500 }
    );
  }
}
