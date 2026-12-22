import mongoose from 'mongoose';

const personSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Person name is required.'],
      trim: true,
      maxlength: [24, 'Person name must be 24 characters or fewer.'],
    },
    nameKey: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
  },
  { timestamps: true },
);

personSchema.pre('validate', function syncNameKey() {
  if (typeof this.name === 'string') {
    this.name = this.name.trim().replace(/\s+/g, ' ');
    this.nameKey = this.name.toLowerCase();
  }
});

export default mongoose.model('Person', personSchema);
