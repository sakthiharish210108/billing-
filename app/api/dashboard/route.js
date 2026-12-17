import { NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';
import Invoice from '@/models/Invoice';
import Customer from '@/models/Customer';
import Product from '@/models/Product';
import Expense from '@/models/Expense';
import Category from '@/models/Category';
import { requireAuth } from '@/lib/auth';
import { getBirthdayAlerts } from '@/lib/birthday';

export async function GET(request) {
  const { errorResponse } = await requireAuth(request);
  if (errorResponse) return errorResponse;

  try {
    await connectDB();
    void Category;

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const [
      customerCount,
      productCount,
      allInvoices,
      allExpenses,
      customers,
      products,
    ] = await Promise.all([
      Customer.countDocuments(),
      Product.countDocuments(),
      Invoice.find({ createdAt: { $gte: sixMonthsAgo } })
        .sort({ createdAt: -1 })
        .lean(),
      Expense.find({ date: { $gte: sixMonthsAgo } }).lean(),
      Customer.find().lean(),
      Product.find().populate('categoryId', 'name').lean(),
    ]);

    const recentInvoices = await Invoice.find()
      .sort({ createdAt: -1 })
      .limit(8)
      .lean();

    let todaysCollection = 0;
    let monthlyCollection = 0;
    let monthlyGstLiability = 0;

    for (const inv of allInvoices) {
      const created = new Date(inv.createdAt);
      if (created >= startOfToday) {
        todaysCollection += inv.paidAmount || 0;
      }
      if (created >= startOfMonth) {
        monthlyCollection += inv.paidAmount || 0;
        monthlyGstLiability += inv.totalGst || 0;
      }
    }

    let monthlyExpenses = 0;
    const expenseCategoryMap = new Map();
    for (const exp of allExpenses) {
      const amt = exp.amount || 0;
      if (new Date(exp.date) >= startOfMonth) {
        monthlyExpenses += amt;
      }
      const cat = exp.category || 'General';
      expenseCategoryMap.set(cat, Number(((expenseCategoryMap.get(cat) || 0) + amt).toFixed(2)));
    }

    const expenseBreakdown = Array.from(expenseCategoryMap.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);

    const birthdayAlerts = getBirthdayAlerts(customers, 14);
    const lowStockItems = products.filter(
      (p) => (p.stockQty ?? 0) <= (p.lowStockThreshold ?? 5)
    );

    // Build 6-month Income vs Expense chart series
    const monthBuckets = [];
    for (let offset = 5; offset >= 0; offset -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = new Intl.DateTimeFormat('en-IN', {
        month: 'short',
        year: '2-digit',
      }).format(d);
      monthBuckets.push({ key, month: label, income: 0, expenses: 0 });
    }

    const bucketMap = new Map(monthBuckets.map((b) => [b.key, b]));

    for (const inv of allInvoices) {
      const d = new Date(inv.createdAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const bucket = bucketMap.get(key);
      if (bucket) {
        bucket.income = Number((bucket.income + (inv.paidAmount || 0)).toFixed(2));
      }
    }

    for (const exp of allExpenses) {
      const d = new Date(exp.date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const bucket = bucketMap.get(key);
      if (bucket) {
        bucket.expenses = Number((bucket.expenses + (exp.amount || 0)).toFixed(2));
      }
    }

    return NextResponse.json({
      needsSeed:
        customerCount === 0 && productCount === 0 && recentInvoices.length === 0,
      kpis: {
        todaysCollection: Number(todaysCollection.toFixed(2)),
        monthlyGstLiability: Number(monthlyGstLiability.toFixed(2)),
        totalCustomers: customerCount,
        todaysBirthdayCount: birthdayAlerts.today.length,
        lowStockCount: lowStockItems.length,
        monthlyNetProfit: Number((monthlyCollection - monthlyExpenses).toFixed(2)),
        monthlyCollection: Number(monthlyCollection.toFixed(2)),
        monthlyExpenses: Number(monthlyExpenses.toFixed(2)),
      },
      birthdayAlerts,
      expenseBreakdown,
      chartData: monthBuckets,
      recentInvoices,
      lowStockItems,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to load dashboard analytics.' },
      { status: 500 }
    );
  }
}
