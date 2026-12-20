// Attendance API — wraps backend endpoints under /api/attendance
import http from './http';

const RESOURCE = '/api/attendance';

// Employee endpoints
export async function checkIn(payload = {}) {
  const { data } = await http.post(`${RESOURCE}/check-in`, payload);
  return data.data;
}

export async function checkOut(payload = {}) {
  const { data } = await http.post(`${RESOURCE}/check-out`, payload);
  return data.data;
}

export async function getMyAttendance(month) {
  const { data } = await http.get(`${RESOURCE}/my`, { params: month ? { month } : {} });
  return data.data;
}

export async function requestCorrection(id, payload) {
  const { data } = await http.post(`${RESOURCE}/${id}/correction`, payload);
  return data.data;
}

// HR / ADMIN endpoints
export async function listAttendance(params = {}) {
  const { data } = await http.get(RESOURCE, { params });
  return data.data;
}

export async function upsertManualAttendance(payload) {
  const { data } = await http.post(RESOURCE, payload);
  return data.data;
}

export async function verifyAttendance(id, status, note = '') {
  const { data } = await http.patch(`${RESOURCE}/${id}/verify`, { status, note });
  return data.data;
}

export async function reviewCorrection(id, status, reviewNote = '') {
  const { data } = await http.patch(`${RESOURCE}/${id}/correction`, { status, reviewNote });
  return data.data;
}
