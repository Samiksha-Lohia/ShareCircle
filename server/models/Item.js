import mongoose from 'mongoose';
import { CATEGORIES, CONDITIONS } from '../utils/constants.js';

const itemSchema = new mongoose.Schema(
  {
    ownerId: {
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
    name: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      enum: CATEGORIES,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    condition: {
      type: String,
      required: true,
      enum: CONDITIONS,
    },
    imageUrl: {
      type: String,
      default: '',
      trim: true,
    },
    location: {
      type: String,
      default: '',
      trim: true,
    },
    maxDays: {
      type: Number,
      default: 7,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: 'maxDays must be an integer',
      },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lockedUntil: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

itemSchema.index({ communityCode: 1, isActive: 1 });
itemSchema.index({ ownerId: 1, isActive: 1 });

export default mongoose.model('Item', itemSchema);
