// Route tree. Two top-level branches share the URL space via different
// parent layouts:
//   - AdminLayout (gated by RequireAuth): the dashboard, employees CRUD,
//     icons, typography, sample page, and a 404 catch-all.
//   - GuestLayout (gated by RedirectIfAuthed): /login and /register.
// The previous version duplicated this layout structure but didn't actually
// gate it — `/employees` was reachable without a token. RequireAuth now
// enforces auth on every admin route at the layout level.
import { lazy } from 'react';

import AdminLayout from 'layouts/AdminLayout';
import GuestLayout from 'layouts/GuestLayout';

import RequireAuth from 'components/RequireAuth';
import RedirectIfAuthed from 'components/RedirectIfAuthed';

const DashboardSales = lazy(() => import('../views/dashboard/DashSales/index'));

const Typography = lazy(() => import('../views/ui-elements/basic/BasicTypography'));
const Color = lazy(() => import('../views/ui-elements/basic/BasicColor'));

const FeatherIcon = lazy(() => import('../views/ui-elements/icons/Feather'));
const FontAwesome = lazy(() => import('../views/ui-elements/icons/FontAwesome'));
const MaterialIcon = lazy(() => import('../views/ui-elements/icons/Material'));

const Login = lazy(() => import('../views/auth/login'));
const Register = lazy(() => import('../views/auth/register'));

const Sample = lazy(() => import('../views/sample'));

const EmployeeList = lazy(() => import('../views/employees/EmployeeList'));
const EmployeeCreate = lazy(() => import('../views/employees/EmployeeCreate'));
const EmployeeEdit = lazy(() => import('../views/employees/EmployeeEdit'));

const LeaveManagement = lazy(() => import('../views/leaves/LeaveManagement'));
const AttendanceManagement = lazy(() => import('../views/attendance/AttendanceManagement'));
const AdminSettings = lazy(() => import('../views/settings/AdminSettings'));

const MainRoutes = {
  path: '/',
  children: [
    // Guest layout — auth screens. Wrapped in RedirectIfAuthed so a logged-in
    // user visiting /login or /register gets pushed to the dashboard.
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
    // Admin layout — gated. Every page under here requires a token.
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
              element: <DashboardSales />
            },
            {
              path: '/dashboard/sales',
              element: <DashboardSales />
            },
            {
              path: '/employees',
              element: <EmployeeList />
            },
            {
              path: '/employees/new',
              element: <EmployeeCreate />
            },
            {
              path: '/employees/:id/edit',
              element: <EmployeeEdit />
            },
            {
              path: '/leaves',
              element: <LeaveManagement />
            },
            {
              path: '/attendance',
              element: <AttendanceManagement />
            },
            {
              path: '/settings',
              element: <AdminSettings />
            },
            {
              path: '/typography',
              element: <Typography />
            },
            {
              path: '/color',
              element: <Color />
            },
            {
              path: '/icons/Feather',
              element: <FeatherIcon />
            },
            {
              path: '/icons/font-awesome-5',
              element: <FontAwesome />
            },
            {
              path: '/icons/material',
              element: <MaterialIcon />
            },

            {
              path: '/sample-page',
              element: <Sample />
            },
            {
              path: '*',
              element: <h1>Not Found</h1>
            }
          ]
        }
      ]
    }
  ]
};

export default MainRoutes;
