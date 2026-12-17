import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import Category from '@/models/Category';
import Customer from '@/models/Customer';
import Product from '@/models/Product';
import Invoice from '@/models/Invoice';
import Expense from '@/models/Expense';
import AuditLog from '@/models/AuditLog';
import { calculateInclusiveGst } from '@/lib/gst';
import { requireAuth } from '@/lib/auth';

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}

function getTodayIsoMonthDayWithYear(year) {
  const istNow = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  return `${year}-${istNow}`; // e.g. 1999-12-17
}

function getUpcomingIsoDateWithYear(year, addDays) {
  const target = new Date();
  target.setDate(target.getDate() + addDays);
  const mmdd = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    month: '2-digit',
    day: '2-digit',
  }).format(target);
  return `${year}-${mmdd}`;
}

export async function POST(request) {
  try {
    await connectDB();

    const url = new URL(request.url);
    const force = url.searchParams.get('force') === 'true';

    const existingUsers = await User.countDocuments();
    const existingCustomers = await Customer.countDocuments();

    if (force && existingUsers > 0) {
      const { errorResponse } = await requireAuth(request, { adminOnly: true });
      if (errorResponse) return errorResponse;
    }

    // Ensure 3 distinct role accounts (admin, auditor, user) always exist
    if (existingUsers < 3 || force) {
      const adminHash = await bcrypt.hash('Admin@Glory2026', 10);
      const auditorHash = await bcrypt.hash('Audit@Glory2026', 10);
      const userHash = await bcrypt.hash('User@Glory2026', 10);

      await User.deleteMany({
        email: { $in: ['admin@glorybibbls.com', 'auditor@glorybibbls.com'] },
      });

      await User.findOneAndUpdate(
        { email: 'admin@glorybible.com' },
        {
          name: 'Sakthi Harish',
          email: 'admin@glorybible.com',
          passwordHash: adminHash,
          role: 'admin',
          phone: '7904081930',
          dob: '2002-03-31',
          designation: 'Founder & Chief Administrator',
          address: '14, Anna Nagar East, Chennai - 600102',
          shopName: 'GLORY BIBLE',
          gstin: '33AABCG4829K1Z7',
          upiId: 'glorybible@okaxis',
          referenceId: 'GB-ADM-REF-001',
          emergencyContact: '6382724913',
          notes: 'Primary owner account with full billing, stock, customer, and theme control.',
        },
        { upsert: true, new: true }
      );

      await User.findOneAndUpdate(
        { email: 'auditor@glorybible.com' },
        {
          name: 'Prakash Rao',
          email: 'auditor@glorybible.com',
          passwordHash: auditorHash,
          role: 'auditor',
          phone: '9444123456',
          dob: '1986-08-15',
          designation: 'Chartered GST Auditor',
          address: '42, Nungambakkam High Rd, Chennai - 600034',
          shopName: 'GLORY BIBLE',
          gstin: '33AABCG4829K1Z7',
          upiId: 'glorybible@okaxis',
          referenceId: 'GB-AUD-REF-002',
          emergencyContact: '9444123400',
          notes: 'Read-only GST audit, receipts verification, and Excel/PDF export account.',
        },
        { upsert: true, new: true }
      );

      await User.findOneAndUpdate(
        { email: 'user@glorybible.com' },
        {
          name: 'Blessy Sharon',
          email: 'user@glorybible.com',
          passwordHash: userHash,
          role: 'user',
          phone: '6374205258',
          dob: '2007-01-03',
          designation: 'Customer & Counter Executive',
          address: '21, Cathedral Rd, Gopalapuram, Chennai - 600086',
          shopName: 'GLORY BIBLE',
          gstin: '33AABCG4829K1Z7',
          upiId: 'glorybible@okaxis',
          referenceId: 'GB-USR-REF-003',
          emergencyContact: '7904081930',
          notes: 'Counter staff & customer billing desk login.',
        },
        { upsert: true, new: true }
      );
    }

    if (existingCustomers > 0 && !force) {
      return NextResponse.json({
        message: 'Demo data is already loaded.',
        seeded: false,
      });
    }

    if (force) {
      await Promise.all([
        Category.deleteMany({}),
        Customer.deleteMany({}),
        Product.deleteMany({}),
        Invoice.deleteMany({}),
        Expense.deleteMany({}),
        AuditLog.deleteMany({}),
      ]);
    }

    const categoriesData = [
      { name: 'Bibles', slug: 'bibles', type: 'shop' },
      { name: 'Study Materials', slug: 'study-materials', type: 'shop' },
      { name: 'Gift Items', slug: 'gift-items', type: 'shop' },
      { name: 'Stationery', slug: 'stationery', type: 'shop' },
      { name: 'Rent & Utilities', slug: 'rent-utilities', type: 'expense' },
      { name: 'Printing & Staff', slug: 'printing-staff', type: 'expense' },
      { name: 'Book Purchase', slug: 'book-purchase', type: 'expense' },
      { name: 'Electricity & Internet', slug: 'electricity-internet', type: 'expense' },
    ];

    const categoryMap = {};
    for (const cat of categoriesData) {
      const doc = await Category.findOneAndUpdate(
        { slug: cat.slug },
        cat,
        { upsert: true, new: true }
      );
      categoryMap[cat.slug] = doc._id;
    }

    const productsSeed = [
      {
        name: 'ESV Study Bible (Hardcover)',
        sku: 'GB-BIB-001',
        categoryId: categoryMap['bibles'],
        purchasePrice: 1100,
        sellingPrice: 1650,
        stockQty: 18,
        lowStockThreshold: 5,
        imageUrl: '/images/products/esv-study-bible.jpg',
      },
      {
        name: 'Tamil Large Print Reference Bible (Leather)',
        sku: 'GB-BIB-002',
        categoryId: categoryMap['bibles'],
        purchasePrice: 680,
        sellingPrice: 990,
        stockQty: 3,
        lowStockThreshold: 5,
        imageUrl: '/images/products/tamil-reference-bible.jpg',
      },
      {
        name: 'Strong’s Exhaustive Concordance',
        sku: 'GB-STU-001',
        categoryId: categoryMap['study-materials'],
        purchasePrice: 950,
        sellingPrice: 1450,
        stockQty: 9,
        lowStockThreshold: 4,
        imageUrl: '/images/products/strongs-concordance.svg',
      },
      {
        name: 'New Testament Greek Workbook',
        sku: 'GB-STU-002',
        categoryId: categoryMap['study-materials'],
        purchasePrice: 280,
        sellingPrice: 450,
        stockQty: 2,
        lowStockThreshold: 5,
        imageUrl: '/images/products/greek-workbook.svg',
      },
      {
        name: 'Olive Wood Cross Tabletop Frame',
        sku: 'GB-GFT-001',
        categoryId: categoryMap['gift-items'],
        purchasePrice: 420,
        sellingPrice: 750,
        stockQty: 14,
        lowStockThreshold: 4,
        imageUrl: '/images/products/olive-wood-cross.svg',
      },
      {
        name: 'Scripture Verse Spiral Journal (A5)',
        sku: 'GB-STA-001',
        categoryId: categoryMap['stationery'],
        purchasePrice: 110,
        sellingPrice: 220,
        stockQty: 4,
        lowStockThreshold: 8,
        imageUrl: '/images/products/scripture-journal.svg',
      },
    ];

    const products = await Product.insertMany(productsSeed);

    const customersSeed = [
      {
        name: 'Arun Kumar',
        phone: '7904081930',
        email: 'arun.kumar@glorybible.com',
        address: '14, Anna Nagar East, Chennai - 600102',
        dob: '2002-03-31',
        gender: 'Male',
        churchOrOrg: 'Grace Assembly Fellowship',
        referenceId: 'CUST-REF-101',
        notes: 'Prefers hardcover ESV editions and ministry study books.',
        totalOrders: 2,
        totalSpent: 5170,
        lastPurchaseAt: daysAgo(5),
      },
      {
        name: 'Kavya Darshini',
        phone: '6382724913',
        email: 'kavya.d@glorybible.com',
        address: '28, Velachery Main Rd, Chennai - 600042',
        dob: '2008-01-21',
        gender: 'Female',
        churchOrOrg: 'New Life Youth Choir',
        referenceId: 'CUST-REF-102',
        notes: 'Regular buyer of Tamil Bibles and Scripture journals.',
        totalOrders: 1,
        totalSpent: 1740,
        lastPurchaseAt: daysAgo(10),
      },
      {
        name: 'Praveen Joel',
        phone: '6374205258',
        email: 'praveen.joel@glorybible.com',
        address: '7, Cross Cut Rd, Coimbatore - 641012',
        dob: '2007-01-03',
        gender: 'Male',
        churchOrOrg: 'Zion Gospel Hall',
        referenceId: 'CUST-REF-103',
        notes: 'Purchased Greek Workbook & Strong’s Concordance.',
        totalOrders: 1,
        totalSpent: 1900,
        lastPurchaseAt: daysAgo(18),
      },
      {
        name: 'Hannah Priscilla',
        phone: '9789033441',
        email: 'hannah.p@glorybible.com',
        address: '92, KK Nagar, Madurai - 625020',
        dob: getTodayIsoMonthDayWithYear(1999),
        gender: 'Female',
        churchOrOrg: 'Bethel Bookroom',
        referenceId: 'CUST-REF-104',
        notes: 'Orders Christian gifts & church fellowship sets.',
        totalOrders: 1,
        totalSpent: 2400,
        lastPurchaseAt: daysAgo(2),
      },
      {
        name: 'Joseph Immanuel',
        phone: '9003266778',
        email: 'joseph.i@glorybible.com',
        address: '5, Cantonment, Trichy - 620001',
        dob: getUpcomingIsoDateWithYear(1996, 3),
        gender: 'Male',
        churchOrOrg: 'Calvary Chapel',
        referenceId: 'CUST-REF-105',
        notes: 'Youth fellowship coordinator.',
        totalOrders: 1,
        totalSpent: 1650,
        lastPurchaseAt: daysAgo(0),
      },
    ];

    const customers = await Customer.insertMany(customersSeed);

    const year = new Date().getFullYear();
    const gst1 = calculateInclusiveGst(3520);
    const gst2 = calculateInclusiveGst(1650);
    const gst3 = calculateInclusiveGst(1740);
    const gst4 = calculateInclusiveGst(1900);
    const gst5 = calculateInclusiveGst(2400);
    const gst6 = calculateInclusiveGst(1650);

    const invoicesSeed = [
      {
        invoiceNo: `GB-${year}-0001`,
        billType: 'shop',
        customerId: customers[2]._id,
        customerName: customers[2].name,
        phone: customers[2].phone,
        address: customers[2].address,
        courseOrItems: 'Strong’s Exhaustive Concordance x1, New Testament Greek Workbook x1',
        items: [
          {
            productId: products[2]._id,
            name: products[2].name,
            sku: products[2].sku,
            qty: 1,
            unitPrice: 1450,
            lineTotal: 1450,
          },
          {
            productId: products[3]._id,
            name: products[3].name,
            sku: products[3].sku,
            qty: 1,
            unitPrice: 450,
            lineTotal: 450,
          },
        ],
        referenceId: 'UTR4290188271',
        paymentMode: 'UPI',
        ...gst4,
        balanceAfterPayment: 0,
        createdAt: daysAgo(18),
      },
      {
        invoiceNo: `GB-${year}-0002`,
        billType: 'shop',
        customerId: customers[1]._id,
        customerName: customers[1].name,
        phone: customers[1].phone,
        address: customers[1].address,
        courseOrItems: 'Tamil Large Print Reference Bible (Leather) x1, Olive Wood Cross Tabletop Frame x1',
        items: [
          {
            productId: products[1]._id,
            name: products[1].name,
            sku: products[1].sku,
            qty: 1,
            unitPrice: 990,
            lineTotal: 990,
          },
          {
            productId: products[4]._id,
            name: products[4].name,
            sku: products[4].sku,
            qty: 1,
            unitPrice: 750,
            lineTotal: 750,
          },
        ],
        referenceId: 'UPI-63827249',
        paymentMode: 'UPI',
        ...gst3,
        balanceAfterPayment: 0,
        createdAt: daysAgo(10),
      },
      {
        invoiceNo: `GB-${year}-0003`,
        billType: 'shop',
        customerId: customers[0]._id,
        customerName: customers[0].name,
        phone: customers[0].phone,
        address: customers[0].address,
        courseOrItems: 'ESV Study Bible (Hardcover) x2, Scripture Verse Spiral Journal (A5) x1',
        items: [
          {
            productId: products[0]._id,
            name: products[0].name,
            sku: products[0].sku,
            qty: 2,
            unitPrice: 1650,
            lineTotal: 3300,
          },
          {
            productId: products[5]._id,
            name: products[5].name,
            sku: products[5].sku,
            qty: 1,
            unitPrice: 220,
            lineTotal: 220,
          },
        ],
        referenceId: 'POS-991042',
        paymentMode: 'Card',
        ...gst1,
        balanceAfterPayment: 0,
        createdAt: daysAgo(5),
      },
      {
        invoiceNo: `GB-${year}-0004`,
        billType: 'shop',
        customerId: customers[0]._id,
        customerName: customers[0].name,
        phone: customers[0].phone,
        address: customers[0].address,
        courseOrItems: 'ESV Study Bible (Hardcover) x1',
        items: [
          {
            productId: products[0]._id,
            name: products[0].name,
            sku: products[0].sku,
            qty: 1,
            unitPrice: 1650,
            lineTotal: 1650,
          },
        ],
        referenceId: 'UPI-79040819',
        paymentMode: 'UPI',
        ...gst2,
        balanceAfterPayment: 0,
        createdAt: daysAgo(3),
      },
      {
        invoiceNo: `GB-${year}-0005`,
        billType: 'shop',
        customerId: customers[3]._id,
        customerName: customers[3].name,
        phone: customers[3].phone,
        address: customers[3].address,
        courseOrItems: 'Olive Wood Cross Tabletop Frame x2, New Testament Greek Workbook x2',
        items: [
          {
            productId: products[4]._id,
            name: products[4].name,
            sku: products[4].sku,
            qty: 2,
            unitPrice: 750,
            lineTotal: 1500,
          },
          {
            productId: products[3]._id,
            name: products[3].name,
            sku: products[3].sku,
            qty: 2,
            unitPrice: 450,
            lineTotal: 900,
          },
        ],
        referenceId: 'NEFT-5520192',
        paymentMode: 'Bank Transfer',
        ...gst5,
        balanceAfterPayment: 0,
        createdAt: daysAgo(2),
      },
      {
        invoiceNo: `GB-${year}-0006`,
        billType: 'shop',
        customerId: customers[4]._id,
        customerName: customers[4].name,
        phone: customers[4].phone,
        address: customers[4].address,
        courseOrItems: 'ESV Study Bible (Hardcover) x1',
        items: [
          {
            productId: products[0]._id,
            name: products[0].name,
            sku: products[0].sku,
            qty: 1,
            unitPrice: 1650,
            lineTotal: 1650,
          },
        ],
        referenceId: '',
        paymentMode: 'Cash',
        ...gst6,
        balanceAfterPayment: 0,
        createdAt: daysAgo(0),
      },
    ];

    await Invoice.insertMany(invoicesSeed);

    const expensesSeed = [
      {
        title: 'Bookshop Monthly Rent',
        category: 'Rent & Utilities',
        amount: 12000,
        date: daysAgo(35),
        notes: 'Premises lease payment',
      },
      {
        title: 'Wholesale ESV & Tamil Bible Restock',
        category: 'Book Purchase',
        amount: 14500,
        date: daysAgo(22),
        notes: 'Distributor bulk stock invoice',
      },
      {
        title: 'Gospel Tracts & Bookmarks Printing',
        category: 'Printing & Staff',
        amount: 4200,
        date: daysAgo(14),
        notes: 'Promotional bookmarks for Bible shop customers',
      },
      {
        title: 'Electricity & Fiber Internet Bill',
        category: 'Electricity & Internet',
        amount: 2650,
        date: daysAgo(7),
        notes: 'Shop & billing desk utilities',
      },
      {
        title: 'Counter Assistant Stipend',
        category: 'Printing & Staff',
        amount: 6500,
        date: daysAgo(3),
        notes: 'Monthly bookstore counter support',
      },
      {
        title: 'Packaging Boxes & Carry Bags',
        category: 'General Shop Expense',
        amount: 1850,
        date: daysAgo(1),
        notes: 'Gift wrapping and kraft bags',
      },
    ];

    await Expense.insertMany(expensesSeed);

    await AuditLog.create({
      periodLabel: 'Current Month GST & Expense Pack',
      startDate: daysAgo(30),
      endDate: daysAgo(0),
      totalTaxable: Number((gst1.netAmount + gst3.netAmount + gst4.netAmount).toFixed(2)),
      totalCgst: Number((gst1.cgst + gst3.cgst + gst4.cgst).toFixed(2)),
      totalSgst: Number((gst1.sgst + gst3.sgst + gst4.sgst).toFixed(2)),
      totalExpenses: 29700,
      status: 'Sent to Auditor',
      sharedAt: daysAgo(2),
      notes: 'Monthly GSTR-1 summary and shop expense ledger.',
    });

    return NextResponse.json({
      message: 'GLORY BIBLE demo data seeded successfully.',
      seeded: true,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to seed database.' },
      { status: 500 }
    );
  }
}
