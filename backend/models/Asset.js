const mongoose = require('mongoose');

const assetSchema = new mongoose.Schema(
  {
    assetTag: {
      type: String,
      required: [true, 'assetTag is required'],
      unique: true,
      trim: true,
      uppercase: true,
      maxlength: [40, 'assetTag must be at most 40 characters'],
    },
    name: {
      type: String,
      required: [true, 'name is required'],
      trim: true,
      maxlength: [120, 'name must be at most 120 characters'],
    },
    category: {
      type: String,
      enum: ['laptop', 'phone', 'id_card', 'access_key', 'monitor', 'other'],
      default: 'other',
    },
    serialNumber: {
      type: String,
      trim: true,
      maxlength: [100, 'serialNumber must be at most 100 characters'],
      default: '',
    },
    condition: {
      type: String,
      enum: ['new', 'good', 'fair', 'damaged'],
      default: 'good',
    },
    status: {
      type: String,
      enum: ['available', 'assigned', 'returned', 'retired'],
      default: 'available',
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      default: null,
    },
    assignedAt: {
      type: Date,
      default: null,
    },
    returnedAt: {
      type: Date,
      default: null,
    },
    returnCondition: {
      type: String,
      enum: ['new', 'good', 'fair', 'damaged', ''],
      default: '',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'notes must be at most 500 characters'],
      default: '',
    },
  },
  { timestamps: true }
);

assetSchema.index({ status: 1, assignedTo: 1 });

const Asset = mongoose.model('Asset', assetSchema);

module.exports = Asset;
