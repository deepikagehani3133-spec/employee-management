// Leave Types API — wraps /api/leave-types
import http from './http';

const RESOURCE = '/api/leave-types';

export async function listLeaveTypes({ activeOnly = false } = {}) {
  const { data } = await http.get(RESOURCE, { params: activeOnly ? { activeOnly: 'true' } : {} });
  return data.data;
}

export async function createLeaveType(payload) {
  const { data } = await http.post(RESOURCE, payload);
  return data.data;
}

export async function updateLeaveType(id, payload) {
  const { data } = await http.patch(`${RESOURCE}/${id}`, payload);
  return data.data;
}

export async function deleteLeaveType(id) {
  const { data } = await http.delete(`${RESOURCE}/${id}`);
  return data.data;
}
