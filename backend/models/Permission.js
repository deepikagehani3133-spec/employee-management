const mongoose = require('mongoose');

const permissionSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: [true, 'permission key is required'],
      unique: true,
      trim: true,
      lowercase: true,
      match: [/^[a-z][a-z0-9_.-]{1,63}$/, 'key must be 2-64 lowercase letters, numbers, dots, underscores, or hyphens'],
    },
    group: {
      type: String,
      required: [true, 'permission group is required'],
      trim: true,
      maxlength: [60, 'group must be at most 60 characters'],
    },
    label: {
      type: String,
      required: [true, 'permission label is required'],
      trim: true,
      maxlength: [120, 'label must be at most 120 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [300, 'description must be at most 300 characters'],
      default: '',
    },
    isSystem: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

permissionSchema.index({ group: 1, key: 1 });

const Permission = mongoose.model('Permission', permissionSchema);

module.exports = Permission;
