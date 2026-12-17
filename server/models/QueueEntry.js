import mongoose from 'mongoose';

export const QUEUE_STATUSES = [
  'WAITING',
  'OFFERED',
  'ACCEPTED',
  'EXPIRED',
  'LEFT',
];

const queueEntrySchema = new mongoose.Schema(
  {
    itemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Item',
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    communityCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    status: {
      type: String,
      enum: QUEUE_STATUSES,
      default: 'WAITING',
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
    offerExpiresAt: {
      type: Date,
      default: null,
    },
    isOpen: {
      type: Boolean,
      default: true,
    },
    reason: {
      type: String,
      default: '',
      trim: true,
    },
  },
  { timestamps: true }
);

queueEntrySchema.index(
  { itemId: 1, userId: 1 },
  { unique: true, partialFilterExpression: { isOpen: true } }
);
queueEntrySchema.index(
  { itemId: 1 },
  { unique: true, partialFilterExpression: { status: 'OFFERED' } }
);
queueEntrySchema.index({ itemId: 1, isOpen: 1, joinedAt: 1, _id: 1 });
queueEntrySchema.index({ userId: 1, communityCode: 1, createdAt: -1 });

export default mongoose.model('QueueEntry', queueEntrySchema);
