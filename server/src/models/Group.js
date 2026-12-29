import mongoose from 'mongoose';

export const ALLOWED_THEMES = ['trip', 'hostel', 'flat', 'party'];

const groupSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Group name is required.'],
      trim: true,
      maxlength: [40, 'Group name must be 40 characters or fewer.'],
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Owner is required.'],
      index: true,
    },
    members: {
      type: [String],
      required: [true, 'Members are required.'],
      validate: {
        validator(list) {
          if (!Array.isArray(list) || list.length < 2 || list.length > 6) {
            return false;
          }
          const seen = new Set();
          for (const entry of list) {
            if (typeof entry !== 'string') return false;
            const trimmed = entry.trim();
            if (!trimmed || trimmed.length > 24) return false;
            const key = trimmed.toLowerCase();
            if (seen.has(key)) return false;
            seen.add(key);
          }
          return true;
        },
        message: 'A group must have between 2 and 6 unique members (max 24 chars each).',
      },
    },
    theme: {
      type: String,
      enum: ALLOWED_THEMES,
      default: 'trip',
    },
  },
  { timestamps: true },
);

export default mongoose.model('Group', groupSchema);
