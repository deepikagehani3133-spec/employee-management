const PERMISSION_CATALOG = [
  // Employees
  { key: 'employees.read', group: 'Employees', label: 'View employees' },
  { key: 'employees.write', group: 'Employees', label: 'Create and edit employees' },
  { key: 'employees.delete', group: 'Employees', label: 'Delete employees' },

  // Leaves
  { key: 'leaves.request', group: 'Leaves', label: 'Request and view own leaves' },
  { key: 'leaves.approve', group: 'Leaves', label: 'View all leaves and approve/reject' },
  { key: 'leaves.balance.manage', group: 'Leaves', label: 'Add, deduct, set, and grant leave balances' },
  { key: 'leaves.types.manage', group: 'Leaves', label: 'Manage dynamic leave types' },

  // Attendance
  { key: 'attendance.self', group: 'Attendance', label: 'Check in/out and request corrections' },
  { key: 'attendance.manage', group: 'Attendance', label: 'Create and edit manual attendance entries' },
  { key: 'attendance.verify', group: 'Attendance', label: 'Verify attendance and review corrections' },

  // Overtime
  { key: 'overtime.self', group: 'Overtime', label: 'View own overtime records' },
  { key: 'overtime.approve', group: 'Overtime', label: 'Approve or reject overtime records' },

  // Payroll
  { key: 'payroll.self', group: 'Payroll', label: 'View own finalized payslips' },
  { key: 'payroll.manage', group: 'Payroll', label: 'Generate and adjust draft payroll runs' },
  { key: 'payroll.finalize', group: 'Payroll', label: 'Finalize and lock payroll runs' },
  { key: 'payroll.export', group: 'Payroll', label: 'Export payroll CSV reports' },

  // System & Admin
  { key: 'holidays.manage', group: 'Settings', label: 'Manage company holiday calendar' },
  { key: 'settings.manage', group: 'Settings', label: 'Manage work hours, weekends, and OT defaults' },
  { key: 'roles.manage', group: 'Access Control', label: 'Create, edit, and delete roles & permissions' },
  { key: 'users.manage', group: 'Access Control', label: 'View users and assign roles' },

  // Onboarding, Offboarding & Assets
  { key: 'lifecycle.self', group: 'Lifecycle', label: 'View own onboarding/offboarding tasks and assigned assets' },
  { key: 'lifecycle.manage', group: 'Lifecycle', label: 'Manage onboarding/offboarding cases and F&F previews' },
  { key: 'lifecycle.templates.manage', group: 'Lifecycle', label: 'Manage onboarding & offboarding checklist templates' },
  { key: 'assets.manage', group: 'Lifecycle', label: 'Manage, assign, and return company assets' },
];

const PERMISSION_KEYS = PERMISSION_CATALOG.map((p) => p.key);

const DEFAULT_ROLES = [
  {
    name: 'ADMIN',
    label: 'Administrator',
    description: 'Full unrestricted access to all modules and system settings.',
    permissions: ['*'],
    isSystem: true,
  },
  {
    name: 'HR',
    label: 'Human Resources',
    description: 'Manages employees, leaves, attendance, overtime, holidays, and payroll.',
    permissions: [
      'employees.read',
      'employees.write',
      'employees.delete',
      'leaves.request',
      'leaves.approve',
      'leaves.balance.manage',
      'leaves.types.manage',
      'attendance.self',
      'attendance.manage',
      'attendance.verify',
      'overtime.self',
      'overtime.approve',
      'payroll.self',
      'payroll.manage',
      'payroll.finalize',
      'payroll.export',
      'holidays.manage',
      'lifecycle.self',
      'lifecycle.manage',
      'lifecycle.templates.manage',
      'assets.manage',
    ],
    isSystem: true,
  },
  {
    name: 'EMPLOYEE',
    label: 'Employee',
    description: 'Standard self-service access for leaves, attendance, overtime, and payslips.',
    permissions: ['leaves.request', 'attendance.self', 'overtime.self', 'payroll.self', 'lifecycle.self'],
    isSystem: true,
  },
];

const DEFAULT_ROLE_MAP = new Map(DEFAULT_ROLES.map((r) => [r.name, r.permissions]));

const hasPermission = (userPermissions = [], required = []) => {
  if (!Array.isArray(userPermissions)) return false;
  if (userPermissions.includes('*')) return true;
  if (required.length === 0) return true;
  return required.some((perm) => userPermissions.includes(perm));
};

module.exports = {
  PERMISSION_CATALOG,
  PERMISSION_KEYS,
  DEFAULT_ROLES,
  DEFAULT_ROLE_MAP,
  hasPermission,
};
