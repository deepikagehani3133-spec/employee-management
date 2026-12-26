// Route tree for Employee Management Portal
import { lazy } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Button, Card } from 'react-bootstrap';

import AdminLayout from 'layouts/AdminLayout';
import GuestLayout from 'layouts/GuestLayout';

import RequireAuth from 'components/RequireAuth';
import RequirePermission from 'components/RequirePermission';
import RedirectIfAuthed from 'components/RedirectIfAuthed';

const Dashboard = lazy(() => import('../views/dashboard'));

const Login = lazy(() => import('../views/auth/login'));
const Register = lazy(() => import('../views/auth/register'));

const EmployeeList = lazy(() => import('../views/employees/EmployeeList'));
const EmployeeCreate = lazy(() => import('../views/employees/EmployeeCreate'));
const EmployeeEdit = lazy(() => import('../views/employees/EmployeeEdit'));

const LeaveManagement = lazy(() => import('../views/leaves/LeaveManagement'));
const AttendanceManagement = lazy(() => import('../views/attendance/AttendanceManagement'));
const LifecycleManagement = lazy(() => import('../views/lifecycle/LifecycleManagement'));
const AdminSettings = lazy(() => import('../views/settings/AdminSettings'));

const MainRoutes = {
  path: '/',
  children: [
    // Guest layout — auth screens
    {
      path: '/',
      element: <RedirectIfAuthed />,
      children: [
        {
          path: '/',
          element: <GuestLayout />,
          children: [
            {
              path: '/login',
              element: <Login />
            },
            {
              path: '/register',
              element: <Register />
            }
          ]
        }
      ]
    },
    // Admin layout — requires authentication + route-level RBAC permission checks
    {
      path: '/',
      element: <RequireAuth />,
      children: [
        {
          path: '/',
          element: <AdminLayout />,
          children: [
            {
              index: true,
              element: <Dashboard />
            },
            {
              path: '/dashboard',
              element: <Dashboard />
            },
            {
              path: '/dashboard/sales',
              element: <Navigate to="/dashboard" replace />
            },
            {
              path: '/employees',
              element: (
                <RequirePermission permissions={['employees.read']}>
                  <EmployeeList />
                </RequirePermission>
              )
            },
            {
              path: '/employees/new',
              element: (
                <RequirePermission permissions={['employees.write']}>
                  <EmployeeCreate />
                </RequirePermission>
              )
            },
            {
              path: '/employees/:id/edit',
              element: (
                <RequirePermission permissions={['employees.write']}>
                  <EmployeeEdit />
                </RequirePermission>
              )
            },
            {
              path: '/leaves',
              element: (
                <RequirePermission permissions={['leaves.request', 'leaves.approve', 'leaves.balance.manage']}>
                  <LeaveManagement />
                </RequirePermission>
              )
            },
            {
              path: '/attendance',
              element: (
                <RequirePermission
                  permissions={[
                    'attendance.self',
                    'attendance.verify',
                    'attendance.manage',
                    'overtime.self',
                    'overtime.approve',
                    'payroll.self',
                    'payroll.manage',
                    'payroll.finalize',
                    'payroll.export'
                  ]}
                >
                  <AttendanceManagement />
                </RequirePermission>
              )
            },
            {
              path: '/onboarding',
              element: (
                <RequirePermission permissions={['lifecycle.self', 'lifecycle.manage', 'assets.manage']}>
                  <LifecycleManagement />
                </RequirePermission>
              )
            },
            {
              path: '/settings',
              element: (
                <RequirePermission
                  permissions={[
                    'settings.manage',
                    'leaves.types.manage',
                    'holidays.manage',
                    'lifecycle.templates.manage',
                    'roles.manage',
                    'users.manage'
                  ]}
                >
                  <AdminSettings />
                </RequirePermission>
              )
            },
            {
              path: '*',
              element: (
                <Card className="border-0 shadow-sm text-center py-5">
                  <Card.Body>
                    <h2 className="fw-bold mb-2">404 — Page Not Found</h2>
                    <p className="text-muted mb-3">The page you&apos;re looking for doesn&apos;t exist.</p>
                    <Button as={Link} to="/dashboard" variant="primary">
                      Back to Dashboard
                    </Button>
                  </Card.Body>
                </Card>
              )
            }
          ]
        }
      ]
    }
  ]
};

export default MainRoutes;
