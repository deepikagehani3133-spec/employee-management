const mongoose = require('mongoose');
const env = require('../config/env');
const User = require('../models/User');
const Employee = require('../models/Employee');
const Holiday = require('../models/Holiday');
const roleService = require('../services/roleService');
const permissionService = require('../services/permissionService');
const leaveTypeService = require('../services/leaveTypeService');
const settingsService = require('../services/settingsService');
const { hash } = require('../utils/password');

async function seed() {
  try {
    await mongoose.connect(env.MONGO_URI);
    console.log('Connected to MongoDB for seeding...');

    // Ensure dynamic system defaults exist
    await permissionService.ensureDefaultPermissions();
    await roleService.ensureDefaultRoles();
    await leaveTypeService.ensureDefaultLeaveTypes();
    await settingsService.getSettings();

    // Seed sample holidays if none exist for current year
    const currentYear = new Date().getUTCFullYear();
    const existingHolidays = await Holiday.countDocuments({ year: currentYear });
    if (existingHolidays === 0) {
      await Holiday.insertMany([
        { date: `${currentYear}-01-01`, name: "New Year's Day", isPaid: true, year: currentYear },
        { date: `${currentYear}-01-26`, name: 'Republic Day', isPaid: true, year: currentYear },
        { date: `${currentYear}-08-15`, name: 'Independence Day', isPaid: true, year: currentYear },
        { date: `${currentYear}-10-02`, name: 'Gandhi Jayanti', isPaid: true, year: currentYear },
        { date: `${currentYear}-12-25`, name: 'Christmas Day', isPaid: true, year: currentYear },
      ]);
    }

    // Clear existing users & employees and seed sample accounts
    await User.deleteMany({});
    await Employee.deleteMany({});

    const adminPasswordHash = await hash('AdminPassword123');
    const hrPasswordHash = await hash('HrPassword123');
    const empPasswordHash = await hash('EmpPassword123');

    await User.create({
      name: 'Admin User',
      email: 'admin@example.com',
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
    });

    await User.create({
      name: 'HR Manager',
      email: 'hr@example.com',
      passwordHash: hrPasswordHash,
      role: 'HR',
    });

    await User.create({
      name: 'John Doe',
      email: 'john@example.com',
      passwordHash: empPasswordHash,
      role: 'EMPLOYEE',
    });

    const activeTypes = await leaveTypeService.listLeaveTypes({ activeOnly: true });
    const leaveBalances = new Map(activeTypes.map((lt) => [lt.code, lt.defaultAnnualQuota || 0]));

    await Employee.create({
      name: 'John Doe',
      email: 'john@example.com',
      position: 'Software Engineer',
      leaveBalances,
      compensation: {
        monthlySalary: 88000,
        hourlyRate: 0,
        otMultiplier: 1.5,
        weekendOtMultiplier: 2.0,
        currency: 'INR',
      },
    });

    console.log('Seeding completed successfully!');
    console.log(`Seeded roles: ADMIN, HR, EMPLOYEE
Seeded leave types: ${activeTypes.map((t) => `${t.code} (${t.defaultAnnualQuota}/yr)`).join(', ')}
Created users:
  - Admin: admin@example.com / AdminPassword123
  - HR: hr@example.com / HrPassword123
  - Employee: john@example.com / EmpPassword123`);

    process.exit(0);
  } catch (err) {
    console.error('Seeding failed:', err);
    process.exit(1);
  }
}

seed();
