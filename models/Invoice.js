import mongoose from 'mongoose';

const invoiceItemSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      default: null,
    },
    name: { type: String, required: true },
    sku: { type: String, default: '' },
    qty: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const invoiceSchema = new mongoose.Schema(
  {
    invoiceNo: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    billType: {
      type: String,
      enum: ['shop', 'customer', 'student'],
      required: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      default: null,
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      default: null,
    },
    customerName: {
      type: String,
      required: true,
      trim: true,
    },
    phone: {
      type: String,
      default: '',
      trim: true,
    },
    address: {
      type: String,
      default: '',
      trim: true,
    },
    courseOrItems: {
      type: String,
      required: true,
      trim: true,
    },
    items: {
      type: [invoiceItemSchema],
      default: [],
    },
    referenceId: {
      type: String,
      default: '',
      trim: true,
    },
    paymentMode: {
      type: String,
      enum: ['Cash', 'UPI', 'Card', 'Bank Transfer'],
      default: 'Cash',
      required: true,
    },
    paidAmount: {
      type: Number,
      required: true,
      min: 0.01,
    },
    netAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    cgst: {
      type: Number,
      required: true,
      min: 0,
    },
    sgst: {
      type: Number,
      required: true,
      min: 0,
    },
    totalGst: {
      type: Number,
      required: true,
      min: 0,
    },
    balanceAfterPayment: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalFeesSnapshot: {
      type: Number,
      default: null,
    },
    discountSnapshot: {
      type: Number,
      default: null,
    },
  },
  { timestamps: true }
);

export default mongoose.models.Invoice ||
  mongoose.model('Invoice', invoiceSchema);
