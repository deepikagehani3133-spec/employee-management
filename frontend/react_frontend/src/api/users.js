// Users API — wraps /api/users for admin role assignment
import http from './http';

const RESOURCE = '/api/users';

export async function listUsers() {
  const { data } = await http.get(RESOURCE);
  return data.data;
}

export async function assignUserRole(userId, role) {
  const { data } = await http.patch(`${RESOURCE}/${userId}/role`, { role });
  return data.data;
}
