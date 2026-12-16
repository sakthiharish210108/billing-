import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema(
  {
    periodLabel: {
      type: String,
      required: true,
      trim: true,
    },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
    },
    totalTaxable: {
      type: Number,
      required: true,
      default: 0,
    },
    totalCgst: {
      type: Number,
      required: true,
      default: 0,
    },
    totalSgst: {
      type: Number,
      required: true,
      default: 0,
    },
    totalExpenses: {
      type: Number,
      required: true,
      default: 0,
    },
    status: {
      type: String,
      enum: ['Sent to Auditor', 'Reviewed'],
      default: 'Sent to Auditor',
    },
    sharedAt: {
      type: Date,
      default: Date.now,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
    },
  },
  { timestamps: true }
);

export default mongoose.models.AuditLog ||
  mongoose.model('AuditLog', auditLogSchema);
