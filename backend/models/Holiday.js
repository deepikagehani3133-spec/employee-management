const mongoose = require('mongoose');

const holidaySchema = new mongoose.Schema(
  {
    date: {
      type: String,
      required: [true, 'date is required'],
      unique: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'date must be in YYYY-MM-DD format'],
    },
    name: {
      type: String,
      required: [true, 'name is required'],
      trim: true,
      maxlength: [100, 'name must be at most 100 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [300, 'description must be at most 300 characters'],
      default: '',
    },
    isPaid: {
      type: Boolean,
      default: true,
    },
    year: {
      type: Number,
      required: true,
    },
  },
  { timestamps: true }
);

holidaySchema.index({ year: 1, date: 1 });

const Holiday = mongoose.model('Holiday', holidaySchema);

module.exports = Holiday;
