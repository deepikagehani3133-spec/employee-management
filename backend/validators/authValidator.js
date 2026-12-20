// Zod schemas for the auth API. Field rules mirror the User model in
// `models/User.js` — keep them in sync.
const { z } = require('zod');

const emailRegex = /^\S+@\S+\.\S+$/;

const emailField = z
  .string({ required_error: 'email is required', invalid_type_error: 'email must be a string' })
  .trim()
  .toLowerCase()
  .regex(emailRegex, 'email is not a valid email address');

const nameField = z
  .string({ required_error: 'name is required', invalid_type_error: 'name must be a string' })
  .trim()
  .min(2, 'name must be at least 2 characters')
  .max(100, 'name must be at most 100 characters');

const passwordField = z
  .string({ required_error: 'password is required', invalid_type_error: 'password must be a string' })
  .min(8, 'password must be at least 8 characters')
  .max(128, 'password must be at most 128 characters');

const registerSchema = z
  .object({
    name: nameField,
    email: emailField,
    password: passwordField
  })
  .strict();

const loginSchema = z
  .object({
    email: emailField,
    password: passwordField
  })
  .strict();

module.exports = { registerSchema, loginSchema };