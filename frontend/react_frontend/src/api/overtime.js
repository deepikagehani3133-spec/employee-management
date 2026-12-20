// Overtime API — wraps backend endpoints under /api/overtime
import http from './http';

const RESOURCE = '/api/overtime';

// Employee endpoint
export async function getMyOvertime(month) {
  const { data } = await http.get(`${RESOURCE}/my`, { params: month ? { month } : {} });
  return data.data;
}

// HR / ADMIN endpoints
export async function listOvertime(params = {}) {
  const { data } = await http.get(RESOURCE, { params });
  return data.data;
}

export async function updateOvertimeStatus(id, status, reviewNote = '') {
  const { data } = await http.patch(`${RESOURCE}/${id}/status`, { status, reviewNote });
  return data.data;
}
