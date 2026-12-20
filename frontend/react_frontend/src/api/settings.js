// System Settings API — wraps /api/settings
import http from './http';

const RESOURCE = '/api/settings';

export async function getSystemSettings() {
  const { data } = await http.get(RESOURCE);
  return data.data;
}

export async function updateSystemSettings(payload) {
  const { data } = await http.patch(RESOURCE, payload);
  return data.data;
}
