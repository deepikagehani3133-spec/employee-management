const mongoose = require('mongoose');
const env = require('../config/env');
const User = require('../models/User');
const Employee = require('../models/Employee');
const Holiday = require('../models/Holiday');
const Leave = require('../models/Leave');
const LeaveType = require('../models/LeaveType');
const LeaveBalanceAdjustment = require('../models/LeaveBalanceAdjustment');
const Attendance = require('../models/Attendance');
const Overtime = require('../models/Overtime');
const PayrollRun = require('../models/PayrollRun');
const PayrollItem = require('../models/PayrollItem');
const Role = require('../models/Role');
const Asset = require('../models/Asset');
const LifecycleCase = require('../models/LifecycleCase');
const { DEFAULT_ROLES } = require('../config/permissions');
const roleService = require('../services/roleService');
const permissionService = require('../services/permissionService');
const leaveTypeService = require('../services/leaveTypeService');
const settingsService = require('../services/settingsService');
const lifecycleService = require('../services/lifecycleService');
const { hash } = require('../utils/password');

const pad = (n) => String(n).padStart(2, '0');
const toDateKey = (year, monthIndex, day) => `${year}-${pad(monthIndex + 1)}-${pad(day)}`;

async function seed() {
  try {
    await mongoose.connect(env.MONGO_URI);
    console.log('Connected to MongoDB for seeding...');

    // 1. Ensure permissions, default roles, leave types, checklist templates, and settings exist
    await permissionService.ensureDefaultPermissions();
    await roleService.ensureDefaultRoles();
    await leaveTypeService.ensureDefaultLeaveTypes();
    await lifecycleService.ensureDefaultTemplates();

    // Sync any newly added system permissions onto existing HR/EMPLOYEE roles
    for (const def of DEFAULT_ROLES) {
      if (def.name === 'ADMIN') continue;
      const existingRole = await Role.findOne({ name: def.name });
      if (existingRole) {
        const merged = [...new Set([...(existingRole.permissions || []), ...def.permissions])];
        if (merged.length !== (existingRole.permissions || []).length) {
          existingRole.permissions = merged;
          await existingRole.save();
        }
      }
    }

    const settings = await settingsService.getSettings();
    settings.companyName = 'WorkForce HR';
    await settings.save();

    // Ensure an example custom role exists
    const existingLeadRole = await Role.findOne({ name: 'TEAM_LEAD' });
    if (!existingLeadRole) {
      await Role.create({
        name: 'TEAM_LEAD',
        label: 'Team Lead',
        description: 'Can view employees, approve leaves, verify attendance, and approve overtime.',
        permissions: [
          'employees.read',
          'leaves.request',
          'leaves.approve',
          'attendance.self',
          'attendance.verify',
          'overtime.self',
          'overtime.approve',
          'payroll.self',
        ],
        isSystem: false,
      });
    }

    // Ensure an example unpaid leave type exists
    const existingUnpaid = await LeaveType.findOne({ code: 'unpaid' });
    if (!existingUnpaid) {
      await LeaveType.create({
        code: 'unpaid',
        label: 'Unpaid Leave',
        description: 'Leave without pay (excluded from payroll payable days).',
        color: 'secondary',
        defaultAnnualQuota: 30,
        isPaid: false,
        isActive: true,
        allowCarryForward: false,
        maxDaysPerRequest: 0,
      });
    }

    // 2. Seed sample holidays for the current year
    const now = new Date();
    const currentYear = now.getUTCFullYear();
    const currentMonthIdx = now.getUTCMonth();
    const monthKey = `${currentYear}-${pad(currentMonthIdx + 1)}`;

    await Holiday.deleteMany({ year: currentYear });
    await Holiday.insertMany([
      { date: `${currentYear}-01-01`, name: "New Year's Day", isPaid: true, year: currentYear },
      { date: `${currentYear}-01-26`, name: 'Republic Day', isPaid: true, year: currentYear },
      { date: `${currentYear}-08-15`, name: 'Independence Day', isPaid: true, year: currentYear },
      { date: `${currentYear}-10-02`, name: 'Gandhi Jayanti', isPaid: true, year: currentYear },
      { date: `${currentYear}-12-25`, name: 'Christmas Day', isPaid: true, year: currentYear },
    ]);

    // 3. Reset sample transactional collections
    await Promise.all([
      User.deleteMany({}),
      Employee.deleteMany({}),
      Leave.deleteMany({}),
      LeaveBalanceAdjustment.deleteMany({}),
      Attendance.deleteMany({}),
      Overtime.deleteMany({}),
      PayrollRun.deleteMany({}),
      PayrollItem.deleteMany({}),
      Asset.deleteMany({}),
      LifecycleCase.deleteMany({}),
    ]);

    const activeTypes = await leaveTypeService.listLeaveTypes({ activeOnly: true });
    const makeDefaultBalances = () => new Map(activeTypes.map((lt) => [lt.code, lt.defaultAnnualQuota || 0]));

    // 4. Create users & linked employee profiles
    const [adminHash, hrHash, leadHash, empHash] = await Promise.all([
      hash('AdminPassword123'),
      hash('HrPassword123'),
      hash('LeadPassword123'),
      hash('EmpPassword123'),
    ]);

    const adminUser = await User.create({
      name: 'Admin User',
      email: 'admin@example.com',
      passwordHash: adminHash,
      role: 'ADMIN',
    });
    const hrUser = await User.create({
      name: 'HR Manager',
      email: 'hr@example.com',
      passwordHash: hrHash,
      role: 'HR',
    });
    const leadUser = await User.create({
      name: 'Aarav Mehta',
      email: 'lead@example.com',
      passwordHash: leadHash,
      role: 'TEAM_LEAD',
    });
    const johnUser = await User.create({
      name: 'John Doe',
      email: 'john@example.com',
      passwordHash: empHash,
      role: 'EMPLOYEE',
    });
    const priyaUser = await User.create({
      name: 'Priya Sharma',
      email: 'priya@example.com',
      passwordHash: empHash,
      role: 'EMPLOYEE',
    });
    const rahulUser = await User.create({
      name: 'Rahul Verma',
      email: 'rahul@example.com',
      passwordHash: empHash,
      role: 'EMPLOYEE',
    });

    const empSpecs = [
      { user: adminUser, name: 'Admin User', email: 'admin@example.com', position: 'System Administrator', salary: 120000 },
      { user: hrUser, name: 'HR Manager', email: 'hr@example.com', position: 'HR Manager', salary: 95000 },
      { user: leadUser, name: 'Aarav Mehta', email: 'lead@example.com', position: 'Engineering Lead', salary: 110000 },
      { user: johnUser, name: 'John Doe', email: 'john@example.com', position: 'Software Engineer', salary: 88000 },
      { user: priyaUser, name: 'Priya Sharma', email: 'priya@example.com', position: 'Product Designer', salary: 75000 },
      { user: rahulUser, name: 'Rahul Verma', email: 'rahul@example.com', position: 'QA Engineer', salary: 65000 },
    ];

    const empDocs = {};
    const initLogs = [];
    for (const spec of empSpecs) {
      const emp = await Employee.create({
        name: spec.name,
        email: spec.email,
        position: spec.position,
        leaveBalances: makeDefaultBalances(),
        compensation: {
          monthlySalary: spec.salary,
          hourlyRate: 0,
          otMultiplier: 1.5,
          weekendOtMultiplier: 2.0,
          currency: 'INR',
        },
      });
      empDocs[spec.email] = emp;

      for (const lt of activeTypes) {
        if (lt.defaultAnnualQuota > 0) {
          initLogs.push({
            employee: emp._id,
            leaveTypeCode: lt.code,
            action: 'init',
            delta: lt.defaultAnnualQuota,
            previousBalance: 0,
            newBalance: lt.defaultAnnualQuota,
            reason: 'Initial annual quota assigned on seed',
            adjustedBy: adminUser._id,
          });
        }
      }
    }
    await LeaveBalanceAdjustment.insertMany(initLogs);

    // 5. Seed sample leave requests
    const johnEmp = empDocs['john@example.com'];
    const priyaEmp = empDocs['priya@example.com'];
    const rahulEmp = empDocs['rahul@example.com'];

    const johnApprovedLeave = await Leave.create({
      employee: johnEmp._id,
      user: johnUser._id,
      type: 'vacation',
      startDate: new Date(Date.UTC(currentYear, currentMonthIdx, 10)),
      endDate: new Date(Date.UTC(currentYear, currentMonthIdx, 11)),
      reason: 'Family trip',
      status: 'approved',
    });
    johnEmp.leaveBalances.set('vacation', 13);
    await johnEmp.save();
    await LeaveBalanceAdjustment.create({
      employee: johnEmp._id,
      leaveTypeCode: 'vacation',
      action: 'leave-approved',
      delta: -2,
      previousBalance: 15,
      newBalance: 13,
      reason: `Leave approved (${toDateKey(currentYear, currentMonthIdx, 10)} to ${toDateKey(currentYear, currentMonthIdx, 11)})`,
      adjustedBy: hrUser._id,
      leave: johnApprovedLeave._id,
    });

    await Leave.create([
      {
        employee: priyaEmp._id,
        user: priyaUser._id,
        type: 'sick',
        startDate: new Date(Date.UTC(currentYear, currentMonthIdx, 16)),
        endDate: new Date(Date.UTC(currentYear, currentMonthIdx, 16)),
        reason: 'Doctor appointment',
        status: 'pending',
      },
      {
        employee: rahulEmp._id,
        user: rahulUser._id,
        type: 'personal',
        startDate: new Date(Date.UTC(currentYear, currentMonthIdx, 18)),
        endDate: new Date(Date.UTC(currentYear, currentMonthIdx, 19)),
        reason: 'Personal errand',
        status: 'pending',
      },
    ]);

    // 6. Seed sample attendance & overtime for the current month
    const d1 = toDateKey(currentYear, currentMonthIdx, 2);
    const d2 = toDateKey(currentYear, currentMonthIdx, 3);
    const d3 = toDateKey(currentYear, currentMonthIdx, 4);
    const d4 = toDateKey(currentYear, currentMonthIdx, 7);

    const johnAtt1 = await Attendance.create({
      employee: johnEmp._id,
      user: johnUser._id,
      date: d1,
      checkIn: new Date(`${d1}T09:00:00.000Z`),
      checkOut: new Date(`${d1}T19:00:00.000Z`), // 10h => 8h reg + 2h OT
      status: 'present',
      isWeekend: false,
      workedMinutes: 600,
      regularMinutes: 480,
      overtimeMinutes: 120,
      verificationStatus: 'verified',
      verifiedBy: hrUser._id,
      verifiedAt: new Date(),
      source: 'self',
      notes: 'Release deployment support',
    });

    const priyaAtt1 = await Attendance.create({
      employee: priyaEmp._id,
      user: priyaUser._id,
      date: d2,
      checkIn: new Date(`${d2}T09:00:00.000Z`),
      checkOut: new Date(`${d2}T18:30:00.000Z`), // 9.5h => 8h reg + 1.5h OT
      status: 'present',
      isWeekend: false,
      workedMinutes: 570,
      regularMinutes: 480,
      overtimeMinutes: 90,
      verificationStatus: 'verified',
      verifiedBy: hrUser._id,
      verifiedAt: new Date(),
      source: 'self',
      notes: 'Design sprint deadline',
    });

    await Attendance.create([
      {
        employee: johnEmp._id,
        user: johnUser._id,
        date: d3,
        checkIn: new Date(`${d3}T09:00:00.000Z`),
        checkOut: new Date(`${d3}T17:00:00.000Z`),
        status: 'present',
        isWeekend: false,
        workedMinutes: 480,
        regularMinutes: 480,
        overtimeMinutes: 0,
        verificationStatus: 'pending',
        source: 'self',
      },
      {
        employee: rahulEmp._id,
        user: rahulUser._id,
        date: d4,
        checkIn: new Date(`${d4}T09:30:00.000Z`),
        checkOut: new Date(`${d4}T17:30:00.000Z`),
        status: 'present',
        isWeekend: false,
        workedMinutes: 480,
        regularMinutes: 480,
        overtimeMinutes: 0,
        verificationStatus: 'pending',
        source: 'self',
      },
    ]);

    await Overtime.create([
      {
        attendance: johnAtt1._id,
        employee: johnEmp._id,
        user: johnUser._id,
        date: d1,
        month: monthKey,
        isWeekend: false,
        isHoliday: false,
        overtimeMinutes: 120,
        overtimeHours: 2,
        rateMultiplier: 1.5,
        status: 'approved',
        reviewedBy: hrUser._id,
        reviewedAt: new Date(),
        reviewNote: 'Approved for release support',
      },
      {
        attendance: priyaAtt1._id,
        employee: priyaEmp._id,
        user: priyaUser._id,
        date: d2,
        month: monthKey,
        isWeekend: false,
        isHoliday: false,
        overtimeMinutes: 90,
        overtimeHours: 1.5,
        rateMultiplier: 1.5,
        status: 'pending',
      },
    ]);

    // 7. Seed sample company assets
    await Asset.insertMany([
      {
        assetTag: 'LAP-101',
        name: 'MacBook Pro 14"',
        category: 'laptop',
        serialNumber: 'MBP-2026-0101',
        condition: 'good',
        status: 'assigned',
        assignedTo: johnEmp._id,
        assignedAt: new Date(Date.UTC(currentYear, currentMonthIdx, 1)),
        notes: 'Primary dev machine',
      },
      {
        assetTag: 'IDC-101',
        name: 'Office Access Badge',
        category: 'id_card',
        serialNumber: 'BADGE-0101',
        condition: 'good',
        status: 'assigned',
        assignedTo: johnEmp._id,
        assignedAt: new Date(Date.UTC(currentYear, currentMonthIdx, 1)),
      },
      {
        assetTag: 'MON-201',
        name: 'Dell UltraSharp 27" Monitor',
        category: 'monitor',
        serialNumber: 'DELL-2026-0201',
        condition: 'new',
        status: 'available',
        notes: 'Spare workstation monitor in IT room',
      },
    ]);

    // 8. Seed an in-progress onboarding case for Rahul Verma
    const onboardingCase = await lifecycleService.startOnboarding(
      rahulEmp._id,
      { startDate: new Date(Date.UTC(currentYear, currentMonthIdx, 5)) },
      hrUser._id
    );
    if (onboardingCase && onboardingCase.tasks?.length >= 2) {
      await lifecycleService.toggleTask(
        onboardingCase._id,
        onboardingCase.tasks[0]._id,
        { isCompleted: true },
        rahulUser._id,
        ['lifecycle.self']
      );
      await lifecycleService.toggleTask(
        onboardingCase._id,
        onboardingCase.tasks[2]._id,
        { isCompleted: true },
        hrUser._id,
        ['lifecycle.manage']
      );
    }

    console.log('Seeding completed successfully!');
    console.log(`
Database populated (${monthKey}):
  - Roles: ADMIN, HR, TEAM_LEAD (custom), EMPLOYEE
  - Leave Types: ${activeTypes.map((t) => `${t.code} (${t.defaultAnnualQuota}/yr${t.isPaid ? '' : ', unpaid'})`).join(', ')}
  - Holidays (${currentYear}): 5 paid holidays
  - Employees: 6 profiles with balances & compensation (Rahul Verma in onboarding)
  - Leaves: 1 approved, 2 pending (plus balance audit trail)
  - Attendance: 2 verified, 2 pending
  - Overtime: 1 approved (2h), 1 pending (1.5h)
  - Assets: 2 assigned to John Doe, 1 available monitor
  - Lifecycle: 1 active onboarding case (Rahul Verma, 2 tasks done)

Login accounts:
  - Admin:     admin@example.com / AdminPassword123
  - HR:        hr@example.com    / HrPassword123
  - Team Lead: lead@example.com  / LeadPassword123
  - Employee:  john@example.com  / EmpPassword123
  - Employee:  priya@example.com / EmpPassword123
  - Employee:  rahul@example.com / EmpPassword123`);

    process.exit(0);
  } catch (err) {
    console.error('Seeding failed:', err);
    process.exit(1);
  }
}

seed();
