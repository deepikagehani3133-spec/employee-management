// Roles & Permissions API — wraps /api/roles
import http from './http';

const RESOURCE = '/api/roles';

export async function getPermissionCatalog() {
  const { data } = await http.get(`${RESOURCE}/permissions`);
  return data.data;
}

export async function createPermission(payload) {
  const { data } = await http.post(`${RESOURCE}/permissions`, payload);
  return data.data;
}

export async function updatePermission(id, payload) {
  const { data } = await http.patch(`${RESOURCE}/permissions/${id}`, payload);
  return data.data;
}

export async function deletePermission(id) {
  const { data } = await http.delete(`${RESOURCE}/permissions/${id}`);
  return data.data;
}

export async function listRoles() {
  const { data } = await http.get(RESOURCE);
  return data.data;
}

export async function createRole(payload) {
  const { data } = await http.post(RESOURCE, payload);
  return data.data;
}

export async function updateRole(id, payload) {
  const { data } = await http.patch(`${RESOURCE}/${id}`, payload);
  return data.data;
}

export async function deleteRole(id) {
  const { data } = await http.delete(`${RESOURCE}/${id}`);
  return data.data;
}
