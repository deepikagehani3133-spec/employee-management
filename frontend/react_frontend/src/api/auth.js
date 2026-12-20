// Auth API — thin wrappers around the /api/auth endpoints. Mirrors the
// shape of src/api/employees.js so callers don't need to know axios is
// involved.
//
// The backend contract:
//   POST /api/auth/register  → 201 { user, token }
//   POST /api/auth/login     → 200 { user, token }
//   GET  /api/auth/me        → 200 public user (id, name, email)
import http from './http';

const RESOURCE = '/api/auth';

export const register = async ({ name, email, password }) => {
  const res = await http.post(`${RESOURCE}/register`, { name, email, password });
  return res.data; // { user, token }
};

export const login = async ({ email, password }) => {
  const res = await http.post(`${RESOURCE}/login`, { email, password });
  return res.data; // { user, token }
};

export const me = async () => {
  const res = await http.get(`${RESOURCE}/me`);
  return res.data; // { id, name, email }
};
