// Employees API. The backend's error shape is `{ error: { code, message, details? } }`;
// `http.js` re-throws with `code`, `message`, `details`, and `status` on the
// error object so views can branch on them (e.g. show field errors for 400).
import http from './http';

const RESOURCE = '/api/employees';

// `listEmployees` accepts `{ page, limit }` and returns the pagination
// envelope `{ items, page, limit, total, hasMore }` from the backend.
// Callers default to page=1, limit=20 if not provided; the backend clamps
// `limit` to [1, 100] and `page` to >= 1 server-side.
export async function listEmployees({ page = 1, limit = 20 } = {}) {
  const { data } = await http.get(RESOURCE, { params: { page, limit } });
  return data;
}

export async function getEmployee(id) {
  const { data } = await http.get(`${RESOURCE}/${id}`);
  return data;
}

export async function createEmployee(payload) {
  const { data } = await http.post(RESOURCE, payload);
  return data;
}

export async function updateEmployee(id, payload) {
  const { data } = await http.put(`${RESOURCE}/${id}`, payload);
  return data;
}

export async function deleteEmployee(id) {
  await http.delete(`${RESOURCE}/${id}`);
}
