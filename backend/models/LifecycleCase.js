const mongoose = require('mongoose');

const caseTaskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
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
    dueDate: {
      type: Date,
      default: null,
    },
    isRequired: {
      type: Boolean,
      default: true,
    },
    isCompleted: {
      type: Boolean,
      default: false,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    completedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'notes must be at most 500 characters'],
      default: '',
    },
  },
  { _id: true }
);

const lifecycleCaseSchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    template: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ChecklistTemplate',
      default: null,
    },
    templateName: {
      type: String,
      default: '',
    },
    type: {
      type: String,
      enum: ['onboarding', 'offboarding'],
      required: true,
    },
    status: {
      type: String,
      enum: ['in_progress', 'completed', 'cancelled'],
      default: 'in_progress',
    },
    startDate: {
      type: Date,
      default: Date.now,
    },
    targetDate: {
      type: Date,
      default: null,
    },
    exitReason: {
      type: String,
      trim: true,
      maxlength: [500, 'exitReason must be at most 500 characters'],
      default: '',
    },
    exitNotes: {
      type: String,
      trim: true,
      maxlength: [1000, 'exitNotes must be at most 1000 characters'],
      default: '',
    },
    tasks: {
      type: [caseTaskSchema],
      default: [],
    },
    startedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    completedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    userDeactivated: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

lifecycleCaseSchema.index({ employee: 1, type: 1, status: 1 });
lifecycleCaseSchema.index({ type: 1, status: 1, createdAt: -1 });

const LifecycleCase = mongoose.model('LifecycleCase', lifecycleCaseSchema);

module.exports = LifecycleCase;
