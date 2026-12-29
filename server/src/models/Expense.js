import mongoose from 'mongoose';

const expenseSchema = new mongoose.Schema(
  {
    group: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Group',
      required: [true, 'Group is required.'],
      index: true,
    },
    description: {
      type: String,
      required: [true, 'Description is required.'],
      trim: true,
      maxlength: [60, 'Description must be 60 characters or fewer.'],
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required.'],
      min: [0.01, 'Amount must be greater than 0.'],
    },
    paidBy: {
      type: String,
      required: [true, 'paidBy is required.'],
      trim: true,
    },
    // Optional field for custom participant splits within the group.
    splitAmong: {
      type: [String],
      default: undefined,
    },
    date: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true },
);

export default mongoose.model('Expense', expenseSchema);
