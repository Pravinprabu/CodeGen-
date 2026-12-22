import mongoose from 'mongoose';

const expenseSchema = new mongoose.Schema(
  {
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
    // Preserved optional field for Week 1/Week 3 custom participant splits.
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
