import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import connectDB from '@/lib/mongodb';
import User from '@/models/User';
import Category from '@/models/Category';
import Student from '@/models/Student';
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

export async function POST(request) {
  try {
    await connectDB();

    const url = new URL(request.url);
    const force = url.searchParams.get('force') === 'true';

    const existingUsers = await User.countDocuments();
    const existingStudents = await Student.countDocuments();

    if (force && existingUsers > 0) {
      const { errorResponse } = await requireAuth(request, { adminOnly: true });
      if (errorResponse) return errorResponse;
    }

    // Always ensure demo admin & auditor users exist for first-time setup
    if (existingUsers === 0 || force) {
      const adminHash = await bcrypt.hash('Admin@123', 10);
      const auditorHash = await bcrypt.hash('Auditor@123', 10);

      await User.findOneAndUpdate(
        { email: 'admin@glorybible.com' },
        {
          name: 'Glory Admin',
          email: 'admin@glorybible.com',
          passwordHash: adminHash,
          role: 'admin',
        },
        { upsert: true, new: true }
      );

      await User.findOneAndUpdate(
        { email: 'auditor@glorybible.com' },
        {
          name: 'External Auditor',
          email: 'auditor@glorybible.com',
          passwordHash: auditorHash,
          role: 'auditor',
        },
        { upsert: true, new: true }
      );
    }

    // If database already has domain data and not forced, avoid duplicating records
    if (existingStudents > 0 && !force) {
      return NextResponse.json({
        message: 'Demo data is already loaded.',
        seeded: false,
      });
    }

    if (force) {
      await Promise.all([
        Category.deleteMany({}),
        Student.deleteMany({}),
        Product.deleteMany({}),
        Invoice.deleteMany({}),
        Expense.deleteMany({}),
        AuditLog.deleteMany({}),
      ]);
    }

    const categoriesData = [
      { name: 'Bibles', slug: 'bibles', type: 'shop' },
      { name: 'Study Materials', slug: 'study-materials', type: 'shop' },
      { name: 'Courses', slug: 'courses', type: 'course' },
      { name: 'Gift Items', slug: 'gift-items', type: 'shop' },
      { name: 'Stationery', slug: 'stationery', type: 'shop' },
      { name: 'Rent & Utilities', slug: 'rent-utilities', type: 'expense' },
      { name: 'Printing & Staff', slug: 'printing-staff', type: 'expense' },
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

    const studentsSeed = [
      {
        name: 'Samuel Rajkumar',
        phone: '+91 98401 11223',
        address: '14, Anna Nagar East, Chennai - 600102',
        course: 'Diploma in Biblical Studies (1 Year)',
        totalFees: 25000,
        discount: 2000,
        netPayable: 23000,
        totalPaid: 10000,
        balance: 13000,
      },
      {
        name: 'Grace Evangelin',
        phone: '+91 98405 44556',
        address: '28, Velachery Main Rd, Chennai - 600042',
        course: 'Certificate in Christian Counseling',
        totalFees: 15000,
        discount: 0,
        netPayable: 15000,
        totalPaid: 6000,
        balance: 9000,
      },
      {
        name: 'Daniel Jebakumar',
        phone: '+91 94431 77889',
        address: '7, Cross Cut Rd, Coimbatore - 641012',
        course: 'Biblical Greek & Hebrew Foundations',
        totalFees: 18000,
        discount: 1500,
        netPayable: 16500,
        totalPaid: 16500,
        balance: 0,
      },
      {
        name: 'Hannah Priscilla',
        phone: '+91 97890 33441',
        address: '92, KK Nagar, Madurai - 625020',
        course: 'Diploma in Biblical Studies (1 Year)',
        totalFees: 25000,
        discount: 3000,
        netPayable: 22000,
        totalPaid: 5000,
        balance: 17000,
      },
      {
        name: 'Joseph Immanuel',
        phone: '+91 90032 66778',
        address: '5, Cantonment, Trichy - 620001',
        course: 'Youth Ministry Leadership Track',
        totalFees: 12000,
        discount: 1000,
        netPayable: 11000,
        totalPaid: 1000,
        balance: 10000,
      },
    ];

    const students = await Student.insertMany(studentsSeed);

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

    const year = new Date().getFullYear();
    const gst1 = calculateInclusiveGst(10000);
    const gst2 = calculateInclusiveGst(6000);
    const gst3 = calculateInclusiveGst(16500);
    const gst4 = calculateInclusiveGst(5000);
    const gst5 = calculateInclusiveGst(1000);
    const shopAmt1 = 1650 * 2 + 220; // 3520
    const gst6 = calculateInclusiveGst(shopAmt1);
    const shopAmt2 = 990 + 750; // 1740
    const gst7 = calculateInclusiveGst(shopAmt2);

    const invoicesSeed = [
      {
        invoiceNo: `GB-${year}-0001`,
        billType: 'student',
        studentId: students[2]._id,
        customerName: students[2].name,
        phone: students[2].phone,
        address: students[2].address,
        courseOrItems: students[2].course,
        referenceId: 'UTR4290188271',
        paymentMode: 'UPI',
        ...gst3,
        balanceAfterPayment: 0,
        totalFeesSnapshot: students[2].totalFees,
        discountSnapshot: students[2].discount,
        createdAt: daysAgo(45),
      },
      {
        invoiceNo: `GB-${year}-0002`,
        billType: 'student',
        studentId: students[0]._id,
        customerName: students[0].name,
        phone: students[0].phone,
        address: students[0].address,
        courseOrItems: students[0].course,
        referenceId: 'NEFT-772819',
        paymentMode: 'Bank Transfer',
        ...gst1,
        balanceAfterPayment: 13000,
        totalFeesSnapshot: students[0].totalFees,
        discountSnapshot: students[0].discount,
        createdAt: daysAgo(20),
      },
      {
        invoiceNo: `GB-${year}-0003`,
        billType: 'student',
        studentId: students[1]._id,
        customerName: students[1].name,
        phone: students[1].phone,
        address: students[1].address,
        courseOrItems: students[1].course,
        referenceId: '',
        paymentMode: 'Cash',
        ...gst2,
        balanceAfterPayment: 9000,
        totalFeesSnapshot: students[1].totalFees,
        discountSnapshot: students[1].discount,
        createdAt: daysAgo(12),
      },
      {
        invoiceNo: `GB-${year}-0004`,
        billType: 'shop',
        studentId: null,
        customerName: 'Bethel Fellowship Bookroom',
        phone: '+91 98410 99001',
        address: 'Kilpauk, Chennai',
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
        ...gst6,
        balanceAfterPayment: 0,
        createdAt: daysAgo(5),
      },
      {
        invoiceNo: `GB-${year}-0005`,
        billType: 'student',
        studentId: students[3]._id,
        customerName: students[3].name,
        phone: students[3].phone,
        address: students[3].address,
        courseOrItems: students[3].course,
        referenceId: 'UPI-552019283',
        paymentMode: 'UPI',
        ...gst4,
        balanceAfterPayment: 17000,
        totalFeesSnapshot: students[3].totalFees,
        discountSnapshot: students[3].discount,
        createdAt: daysAgo(2),
      },
      {
        invoiceNo: `GB-${year}-0006`,
        billType: 'student',
        studentId: students[4]._id,
        customerName: students[4].name,
        phone: students[4].phone,
        address: students[4].address,
        courseOrItems: students[4].course,
        referenceId: '',
        paymentMode: 'Cash',
        ...gst5,
        balanceAfterPayment: 10000,
        totalFeesSnapshot: students[4].totalFees,
        discountSnapshot: students[4].discount,
        createdAt: daysAgo(0),
      },
      {
        invoiceNo: `GB-${year}-0007`,
        billType: 'shop',
        studentId: null,
        customerName: 'Walk-in Customer (Rev. Thomas)',
        phone: '+91 98409 22110',
        address: 'T. Nagar, Chennai',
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
        referenceId: '',
        paymentMode: 'Cash',
        ...gst7,
        balanceAfterPayment: 0,
        createdAt: daysAgo(0),
      },
    ];

    await Invoice.insertMany(invoicesSeed);

    const expensesSeed = [
      {
        title: 'Bookshop & Classroom Monthly Rent',
        category: 'Rent & Utilities',
        amount: 12000,
        date: daysAgo(35),
        notes: 'Previous month premises lease payment',
      },
      {
        title: 'Course Study Notes Printing',
        category: 'Printing & Staff',
        amount: 4200,
        date: daysAgo(18),
        notes: 'Printed 60 copies of Biblical Studies modules',
      },
      {
        title: 'Electricity & Internet Fiber Bill',
        category: 'Rent & Utilities',
        amount: 2650,
        date: daysAgo(7),
        notes: 'Shop & billing desk utilities',
      },
      {
        title: 'Part-time Assistant Stipend',
        category: 'Printing & Staff',
        amount: 6500,
        date: daysAgo(3),
        notes: 'Monthly bookstore counter support',
      },
    ];

    await Expense.insertMany(expensesSeed);

    await AuditLog.create({
      periodLabel: 'Last Month GST & Expense Pack',
      startDate: daysAgo(45),
      endDate: daysAgo(15),
      totalTaxable: gst3.netAmount + gst1.netAmount,
      totalCgst: Number((gst3.cgst + gst1.cgst).toFixed(2)),
      totalSgst: Number((gst3.sgst + gst1.sgst).toFixed(2)),
      totalExpenses: 16200,
      status: 'Sent to Auditor',
      sharedAt: daysAgo(14),
      notes: 'Shared monthly GSTR-1 summary and printed rent voucher.',
    });

    return NextResponse.json({
      message: 'GLORY BIBLE demo data seeded successfully.',
      seeded: true,
      credentials: {
        admin: 'admin@glorybible.com / Admin@123',
        auditor: 'auditor@glorybible.com / Auditor@123',
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to seed database.' },
      { status: 500 }
    );
  }
}
