// Holidays API — wraps /api/holidays
import http from './http';

const RESOURCE = '/api/holidays';

export async function listHolidays(params = {}) {
  const { data } = await http.get(RESOURCE, { params });
  return data.data;
}

export async function createHoliday(payload) {
  const { data } = await http.post(RESOURCE, payload);
  return data.data;
}

export async function updateHoliday(id, payload) {
  const { data } = await http.patch(`${RESOURCE}/${id}`, payload);
  return data.data;
}

export async function deleteHoliday(id) {
  const { data } = await http.delete(`${RESOURCE}/${id}`);
  return data.data;
}
