const mongoose = require('mongoose');

const templateItemSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'task title is required'],
      trim: true,
      maxlength: [160, 'task title must be at most 160 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'task description must be at most 500 characters'],
      default: '',
    },
    category: {
      type: String,
      enum: ['HR', 'IT', 'Finance', 'Admin', 'Manager', 'Employee'],
      default: 'HR',
    },
    assigneeType: {
      type: String,
      enum: ['HR', 'EMPLOYEE', 'MANAGER'],
      default: 'HR',
    },
    dueOffsetDays: {
      type: Number,
      default: 0,
    },
    isRequired: {
      type: Boolean,
      default: true,
    },
  },
  { _id: true }
);

const checklistTemplateSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'template name is required'],
      trim: true,
      maxlength: [100, 'template name must be at most 100 characters'],
    },
    type: {
      type: String,
      enum: ['onboarding', 'offboarding'],
      required: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: [400, 'description must be at most 400 characters'],
      default: '',
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    items: {
      type: [templateItemSchema],
      default: [],
    },
  },
  { timestamps: true }
);

checklistTemplateSchema.index({ type: 1, isDefault: 1 });

const ChecklistTemplate = mongoose.model('ChecklistTemplate', checklistTemplateSchema);

module.exports = ChecklistTemplate;
