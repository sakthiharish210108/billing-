import { NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Invoice from '@/models/Invoice';
import Expense from '@/models/Expense';
import AuditLog from '@/models/AuditLog';
import { requireAuth } from '@/lib/auth';

export async function GET(request) {
  const { errorResponse } = await requireAuth(request);
  if (errorResponse) return errorResponse;

  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const startDateStr = searchParams.get('startDate');
    const endDateStr = searchParams.get('endDate');

    const invoiceQuery = {};
    const expenseQuery = {};

    if (startDateStr || endDateStr) {
      invoiceQuery.createdAt = {};
      expenseQuery.date = {};
      if (startDateStr) {
        const s = new Date(startDateStr);
        invoiceQuery.createdAt.$gte = s;
        expenseQuery.date.$gte = s;
      }
      if (endDateStr) {
        const e = new Date(endDateStr);
        e.setHours(23, 59, 59, 999);
        invoiceQuery.createdAt.$lte = e;
        expenseQuery.date.$lte = e;
      }
    }

    const [invoices, expenses, auditLogs] = await Promise.all([
      Invoice.find(invoiceQuery).sort({ createdAt: -1 }).lean(),
      Expense.find(expenseQuery).sort({ date: -1 }).lean(),
      AuditLog.find().sort({ sharedAt: -1 }).limit(50).lean(),
    ]);

    const summary = invoices.reduce(
      (acc, inv) => {
        acc.totalTaxable += inv.netAmount || 0;
        acc.totalCgst += inv.cgst || 0;
        acc.totalSgst += inv.sgst || 0;
        acc.totalGst += inv.totalGst || 0;
        acc.totalCollections += inv.paidAmount || 0;
        return acc;
      },
      {
        totalTaxable: 0,
        totalCgst: 0,
        totalSgst: 0,
        totalGst: 0,
        totalCollections: 0,
      }
    );

    const totalExpenses = expenses.reduce((sum, exp) => sum + (exp.amount || 0), 0);

    return NextResponse.json({
      invoices,
      expenses,
      auditLogs,
      summary: {
        totalTaxable: Number(summary.totalTaxable.toFixed(2)),
        totalCgst: Number(summary.totalCgst.toFixed(2)),
        totalSgst: Number(summary.totalSgst.toFixed(2)),
        totalGst: Number(summary.totalGst.toFixed(2)),
        totalCollections: Number(summary.totalCollections.toFixed(2)),
        totalExpenses: Number(totalExpenses.toFixed(2)),
        netProfit: Number((summary.totalCollections - totalExpenses).toFixed(2)),
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to load auditor report.' },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  const { errorResponse } = await requireAuth(request, { adminOnly: true });
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const periodLabel = String(body.periodLabel || '').trim();
    const startDate = body.startDate ? new Date(body.startDate) : new Date();
    const endDate = body.endDate ? new Date(body.endDate) : new Date();

    if (!periodLabel) {
      return NextResponse.json(
        { error: 'Period label is required.' },
        { status: 400 }
      );
    }

    await connectDB();
    const log = await AuditLog.create({
      periodLabel,
      startDate,
      endDate,
      totalTaxable: Number(body.totalTaxable || 0),
      totalCgst: Number(body.totalCgst || 0),
      totalSgst: Number(body.totalSgst || 0),
      totalExpenses: Number(body.totalExpenses || 0),
      status: 'Sent to Auditor',
      sharedAt: new Date(),
      notes: String(body.notes || '').trim(),
    });

    return NextResponse.json({ auditLog: log }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to record auditor sync.' },
      { status: 500 }
    );
  }
}
