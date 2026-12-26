const mongoose = require('mongoose');

// We store `passwordHash`, not `password`. The plaintext password never
// touches the database — only the bcrypt digest does. `select: false` keeps
// it out of default query results, so a `findById` won't accidentally leak
// the hash. Login uses `.select('+passwordHash')` to opt back in.
//
// bcrypt cost is 10 — chosen by authService.js because it's the 2026 sweet
// spot (~50-100ms per hash on commodity hardware) without forcing users to
// wait noticeably. Raise it if you have GPU-bound attackers to slow down.
const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'name is required'],
      trim: true,
      minlength: [2, 'name must be at least 2 characters'],
      maxlength: [100, 'name must be at most 100 characters']
    },
    email: {
      type: String,
      required: [true, 'email is required'],
      trim: true,
      lowercase: true,
      unique: true,
      match: [/^\S+@\S+\.\S+$/, 'email is not a valid email address']
    },
    passwordHash: {
      type: String,
      required: [true, 'password is required'],
      select: false
    },
    role: {
      type: String,
      trim: true,
      uppercase: true,
      default: 'EMPLOYEE'
    },
    isActive: {
      type: Boolean,
      default: true
    },
    deactivatedAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

const User = mongoose.model('User', userSchema);

module.exports = User;