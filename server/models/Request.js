import mongoose from 'mongoose';

export const REQUEST_STATUSES = [
  'PENDING',
  'APPROVED',
  'REJECTED',
  'CANCELLED',
  'BORROWED',
  'RETURN_SENT',
  'COMPLETED',
  'DISPUTED',
];

const requestSchema = new mongoose.Schema(
  {
    itemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Item',
      required: true,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    borrowerId: {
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
    kitId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    startDate: {
      type: String,
      required: true,
    },
    endDate: {
      type: String,
      required: true,
    },
    message: {
      type: String,
      default: '',
      trim: true,
    },
    status: {
      type: String,
      enum: REQUEST_STATUSES,
      default: 'PENDING',
    },
    returnedAt: {
      type: Date,
      default: null,
    },
    isPending: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

requestSchema.index(
  { itemId: 1, borrowerId: 1 },
  { unique: true, partialFilterExpression: { isPending: true } }
);
requestSchema.index({ itemId: 1, status: 1 });
requestSchema.index({ ownerId: 1, communityCode: 1, createdAt: -1 });
requestSchema.index({ borrowerId: 1, communityCode: 1, createdAt: -1 });

export default mongoose.model('Request', requestSchema);
