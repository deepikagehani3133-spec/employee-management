// RedirectIfAuthed — symmetric to RequireAuth. Wraps /login and /register
// so an already-authenticated user doesn't see the auth screens again.
// They get pushed to the dashboard (or `state.from` if login.jsx set it).
import PropTypes from 'prop-types';
import { Navigate, Outlet, useLocation } from 'react-router-dom';

import { AuthContext } from 'contexts/AuthContext';
import { useContext } from 'react';

function RedirectIfAuthed() {
  const { token, loading } = useContext(AuthContext);
  const location = useLocation();
  // Skip redirect while we're still figuring out if the stored token is
  // valid; otherwise an unauthenticated visitor would briefly see the
  // dashboard flash before being sent back to /login.
  if (loading) return null;
  if (token) {
    const dest = location.state?.from?.pathname || '/dashboard/sales';
    return <Navigate to={dest} replace />;
  }
  return <Outlet />;
}

export default RedirectIfAuthed;

RedirectIfAuthed.propTypes = { children: PropTypes.any };
