import mongoose from 'mongoose';
import Invoice from '@/models/Invoice';

const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 },
});

const Counter =
  mongoose.models.Counter || mongoose.model('Counter', counterSchema);

/**
 * Generates sequential unique invoice numbers in format `GB-YYYY-0001`.
 * Seeds the counter from existing invoices if the counter doc doesn't exist yet.
 */
export async function generateNextInvoiceNo(date = new Date()) {
  const year = date.getFullYear();
  const counterId = `invoice_${year}`;
  const prefix = `GB-${year}-`;

  const existingCounter = await Counter.findById(counterId);
  if (!existingCounter) {
    const latestInvoice = await Invoice.findOne({
      invoiceNo: { $regex: `^${prefix}` },
    })
      .sort({ invoiceNo: -1 })
      .lean();

    let initialSeq = 0;
    if (latestInvoice?.invoiceNo) {
      const numericPart = Number(latestInvoice.invoiceNo.replace(prefix, ''));
      if (Number.isFinite(numericPart)) {
        initialSeq = numericPart;
      }
    }

    await Counter.findByIdAndUpdate(
      counterId,
      { $setOnInsert: { seq: initialSeq } },
      { upsert: true }
    );
  }

  const updated = await Counter.findByIdAndUpdate(
    counterId,
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );

  return `${prefix}${String(updated.seq).padStart(4, '0')}`;
}
