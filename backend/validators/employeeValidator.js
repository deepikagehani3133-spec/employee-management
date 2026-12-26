// Zod schemas for the employees API. Field rules mirror the Mongoose model in
// `models/Employee.js` — keep them in sync. Reject unknown fields so a typo
// (e.g. `emial`) fails loudly instead of silently being dropped.
const { z } = require('zod');

const emailRegex = /^\S+@\S+\.\S+$/;

const nameField = z
  .string({ required_error: 'name is required', invalid_type_error: 'name must be a string' })
  .trim()
  .min(2, 'name must be at least 2 characters')
  .max(100, 'name must be at most 100 characters');

const emailField = z
  .string({ required_error: 'email is required', invalid_type_error: 'email must be a string' })
  .trim()
  .toLowerCase()
  .regex(emailRegex, 'email is not a valid email address');

const positionField = z
  .string({ required_error: 'position is required', invalid_type_error: 'position must be a string' })
  .trim()
  .min(2, 'position must be at least 2 characters')
  .max(100, 'position must be at most 100 characters');

const compensationSchema = z
  .object({
    monthlySalary: z.number().min(0, 'monthlySalary cannot be negative').optional(),
    hourlyRate: z.number().min(0, 'hourlyRate cannot be negative').optional(),
    otMultiplier: z.number().min(1, 'otMultiplier must be at least 1').optional(),
    weekendOtMultiplier: z.number().min(1, 'weekendOtMultiplier must be at least 1').optional(),
    currency: z.string().trim().min(2).max(10).optional(),
  })
  .strict();

const createEmployeeSchema = z
  .object({
    name: nameField,
    email: emailField,
    position: positionField,
    compensation: compensationSchema.optional(),
    joiningDate: z.string().optional(),
  })
  .strict();

const updateEmployeeSchema = z
  .object({
    name: nameField.optional(),
    email: emailField.optional(),
    position: positionField.optional(),
    compensation: compensationSchema.optional(),
    joiningDate: z.string().optional(),
    employmentStatus: z.enum(['onboarding', 'active', 'notice_period', 'offboarded']).optional(),
  })
  .strict()
  // Reject empty updates so PUT /api/employees/:id with `{}` returns 400
  // instead of a successful no-op.
  .refine((data) => Object.keys(data).length > 0, {
    message: 'update body must include at least one field',
  });

module.exports = {
  createEmployeeSchema,
  updateEmployeeSchema,
};
