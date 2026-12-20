// RequireAuth — wraps any subtree that should only be reachable when the
// user has a valid auth token. Reads `token` from AuthContext (the source
// of truth on the client). If there's no token we send them to /login with
// `state.from` populated so login.jsx can bounce them back after auth.
//
// We deliberately don't try to validate the token ourselves; AuthContext
// fires `auth.me()` on mount and clears the token on 401, so by the time
// RequireAuth sees "no token" it's already known-bad.
import PropTypes from 'prop-types';
import { Navigate, Outlet, useLocation } from 'react-router-dom';

import { AuthContext } from 'contexts/AuthContext';
import { useContext } from 'react';

function RequireAuth() {
  const { token, loading } = useContext(AuthContext);
  const location = useLocation();

  // During the boot-time /me probe, render nothing (the parent layout
  // shows a blank page for a frame). We don't want to bounce to /login
  // while the token is still being validated.
  if (loading) return null;

  if (!token) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  return <Outlet />;
}

export default RequireAuth;

RequireAuth.propTypes = { children: PropTypes.any };
