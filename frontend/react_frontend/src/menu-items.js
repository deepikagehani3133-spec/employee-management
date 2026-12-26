// Menu configuration for Employee Management Portal
const menuItems = {
  items: [
    {
      id: 'overview',
      title: 'Overview',
      type: 'group',
      icon: 'icon-navigation',
      children: [
        {
          id: 'dashboard',
          title: 'Dashboard',
          type: 'item',
          icon: 'material-icons-two-tone',
          iconname: 'dashboard',
          url: '/dashboard'
        }
      ]
    },
    {
      id: 'workforce',
      title: 'Workforce',
      subtitle: 'Core HR Modules',
      type: 'group',
      icon: 'icon-pages',
      children: [
        {
          id: 'employees',
          title: 'Employees',
          type: 'item',
          icon: 'material-icons-two-tone',
          iconname: 'groups',
          url: '/employees',
          permissions: ['employees.read']
        },
        {
          id: 'leaves',
          title: 'Leave Management',
          type: 'item',
          icon: 'material-icons-two-tone',
          iconname: 'date_range',
          url: '/leaves',
          permissions: ['leaves.request', 'leaves.approve', 'leaves.balance.manage']
        },
        {
          id: 'attendance',
          title: 'Attendance & Payroll',
          type: 'item',
          icon: 'material-icons-two-tone',
          iconname: 'schedule',
          url: '/attendance',
          permissions: [
            'attendance.self',
            'attendance.verify',
            'attendance.manage',
            'overtime.self',
            'overtime.approve',
            'payroll.self',
            'payroll.manage',
            'payroll.finalize',
            'payroll.export'
          ]
        },
        {
          id: 'onboarding',
          title: 'Onboarding & Exit',
          type: 'item',
          icon: 'material-icons-two-tone',
          iconname: 'badge',
          url: '/onboarding',
          permissions: ['lifecycle.self', 'lifecycle.manage', 'assets.manage']
        }
      ]
    },
    {
      id: 'administration',
      title: 'Administration',
      subtitle: 'Settings & Access',
      type: 'group',
      icon: 'icon-support',
      children: [
        {
          id: 'settings',
          title: 'Admin Settings',
          type: 'item',
          icon: 'material-icons-two-tone',
          iconname: 'settings',
          url: '/settings',
          permissions: [
            'settings.manage',
            'leaves.types.manage',
            'holidays.manage',
            'lifecycle.templates.manage',
            'roles.manage',
            'users.manage'
          ]
        }
      ]
    }
  ]
};

export default menuItems;
