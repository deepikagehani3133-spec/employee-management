// AuthContext — single source of truth for "who is logged in" on the client.
//
// Responsibilities:
//   - On mount: if a token exists in localStorage, validate it by calling
//     GET /api/auth/me. If the request fails (401, network error, etc.), the
//     http interceptor already cleared the token and dispatched
//     `auth:logout`; we mirror that into local state so the rest of the
//     app re-renders.
//   - login(email, password): POST /api/auth/login → store token + user.
//   - register(name, email, password): POST /api/auth/register → same.
//   - logout(): clear state + token, fire the same event the http layer
//     fires so any other subscribers stay consistent.
//   - Register the token getter against http.js in an effect so every
//     subsequent request carries Authorization: Bearer <token>.
//
// The `loading` flag is true during the boot-time /me probe so guarded
// routes can show a spinner instead of redirecting to /login for the few
// hundred milliseconds the network round-trip takes.
import PropTypes from 'prop-types';
import { createContext, useCallback, useEffect, useMemo, useState } from 'react';

import { login as loginApi, me as meApi, register as registerApi } from 'api/auth';
import { setTokenGetter } from 'api/http';

const TOKEN_KEY = 'token';
const USER_KEY = 'user';

const readStoredToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};
const writeStoredToken = (token) => {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore — private-mode browsers
  }
};
const readStoredUser = () => {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};
const writeStoredUser = (user) => {
  try {
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
    else localStorage.removeItem(USER_KEY);
  } catch {
    // ignore
  }
};

const AuthContext = createContext({});
const { Provider } = AuthContext;

function AuthProvider({ children }) {
  const [token, setToken] = useState(() => readStoredToken());
  const [user, setUser] = useState(() => readStoredUser());
  const [loading, setLoading] = useState(Boolean(readStoredToken()));
  const [error, setError] = useState(null);

  // Wire the http interceptor's token getter to our current state. Whenever
  // `token` changes (login/logout/refresh) the closure updates so every
  // outgoing request picks up the latest value without re-importing this
  // module from http.js (avoiding the import cycle).
  useEffect(() => {
    setTokenGetter(() => token);
  }, [token]);

  // Listen for forced logouts coming from the http 401 handler. We update
  // local state to match the cleared token so gated routes re-render and
  // redirect to /login.
  useEffect(() => {
    const onForcedLogout = () => {
      setToken(null);
      setUser(null);
      setLoading(false);
    };
    window.addEventListener('auth:logout', onForcedLogout);
    return () => window.removeEventListener('auth:logout', onForcedLogout);
  }, []);

  // On mount: if a token was in localStorage, validate it. If validation
  // fails, the http interceptor already cleared it; we just need to flip
  // out of the loading state.
  useEffect(() => {
    let cancelled = false;
    const validate = async () => {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const fresh = await meApi();
        if (!cancelled) {
          setUser(fresh);
          writeStoredUser(fresh);
          setLoading(false);
        }
      } catch {
        if (!cancelled) {
          // http interceptor already cleared the token and fired the event;
          // just sync state.
          setToken(null);
          setUser(null);
          setLoading(false);
        }
      }
    };
    validate();
    return () => {
      cancelled = true;
    };
  }, []); // run once on mount only

  const login = useCallback(async ({ email, password }) => {
    setError(null);
    try {
      const { user: u, token: t } = await loginApi({ email, password });
      writeStoredToken(t);
      writeStoredUser(u);
      setToken(t);
      setUser(u);
      return u;
    } catch (err) {
      setError(err.message || 'Login failed');
      throw err;
    }
  }, []);

  const register = useCallback(async ({ name, email, password }) => {
    setError(null);
    try {
      const { user: u, token: t } = await registerApi({ name, email, password });
      writeStoredToken(t);
      writeStoredUser(u);
      setToken(t);
      setUser(u);
      return u;
    } catch (err) {
      setError(err.message || 'Registration failed');
      throw err;
    }
  }, []);

  const logout = useCallback(() => {
    writeStoredToken(null);
    writeStoredUser(null);
    setToken(null);
    setUser(null);
    setLoading(false);
    // Also fire the window event so any other subscribers stay consistent.
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('auth:logout'));
    }
  }, []);

  const hasPermission = useCallback(
    (...required) => {
      const perms = user?.permissions;
      if (!Array.isArray(perms)) return false;
      if (perms.includes('*')) return true;
      if (required.length === 0) return true;
      return required.some((p) => perms.includes(p));
    },
    [user]
  );

  const value = useMemo(
    () => ({ token, user, loading, error, login, register, logout, hasPermission }),
    [token, user, loading, error, login, register, logout, hasPermission]
  );

  return <Provider value={value}>{children}</Provider>;
}

export { AuthContext, AuthProvider };

AuthProvider.propTypes = { children: PropTypes.any };
