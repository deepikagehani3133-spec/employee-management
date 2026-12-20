const mongoose = require('mongoose');

const roleSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'role name is required'],
      unique: true,
      trim: true,
      uppercase: true,
      match: [/^[A-Z][A-Z0-9_]{1,39}$/, 'role name must be 2-40 uppercase letters, numbers, or underscores'],
    },
    label: {
      type: String,
      required: [true, 'role label is required'],
      trim: true,
      maxlength: [80, 'label must be at most 80 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [300, 'description must be at most 300 characters'],
      default: '',
    },
    permissions: {
      type: [String],
      default: [],
    },
    isSystem: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

const Role = mongoose.model('Role', roleSchema);

module.exports = Role;
