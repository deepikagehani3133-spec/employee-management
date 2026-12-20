// Tiny axios wrapper. In dev, the Vite proxy at vite.config.mjs forwards
// `/api` and `/health` to the Express backend, so we always use a relative
// base URL here. In production, set VITE_API_BASE_URL to the deployed
// backend (e.g. https://api.example.com) and the proxy is skipped.
//
// Auth flow:
//   - AuthContext.jsx calls `setTokenGetter(() => token)` after the user
//     logs in, so every outgoing request picks up the bearer token via the
//     request interceptor below.
//   - On any 401 the response interceptor drops the token and dispatches
//     `auth:logout` so AuthContext can react (it listens for that event and
//     redirects to /login).
//
// We deliberately use a module-level getter rather than a closure inside
// the interceptor: that way http.js doesn't import AuthContext.jsx, which
// would create a require cycle (AuthContext -> api/auth.js -> http.js -> AuthContext).
import axios from 'axios';

const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '',
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' }
});

// Token getter — defaults to no token. AuthProvider swaps this for a real
// function returning the current token once the user is authenticated.
let getToken = () => null;
export const setTokenGetter = (fn) => {
  getToken = typeof fn === 'function' ? fn : () => null;
};

http.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Normalize backend error responses into a single shape the UI can render.
// Backend always replies with `{ error: { code, message, details? } }` for
// non-2xx; we keep `details` (e.g. Zod field errors) and surface them.
http.interceptors.response.use(
  (response) => response,
  (error) => {
    const data = error.response?.data;
    const wrapped = new Error(data?.error?.message || error.message || 'Request failed');
    wrapped.code = data?.error?.code;
    wrapped.details = data?.error?.details;
    wrapped.status = error.response?.status;

    // Any 401 means the token is bad/expired/revoked — blow it away so the
    // UI doesn't keep trying requests with a dead credential. The
    // `auth:logout` window event lets AuthContext react synchronously
    // without us needing to import it here.
    if (error.response?.status === 401) {
      try {
        localStorage.removeItem('token');
      } catch {
        // localStorage can throw in private-mode browsers; not fatal.
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('auth:logout'));
      }
    }

    throw wrapped;
  }
);

export default http;
