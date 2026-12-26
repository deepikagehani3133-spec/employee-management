// Assets API — wraps /api/assets
import http from './http';

const RESOURCE = '/api/assets';

export async function getMyAssets() {
  const { data } = await http.get(`${RESOURCE}/my`);
  return data.data;
}

export async function listAssets(params = {}) {
  const { data } = await http.get(RESOURCE, { params });
  return data.data;
}

export async function createAsset(payload) {
  const { data } = await http.post(RESOURCE, payload);
  return data.data;
}

export async function updateAsset(id, payload) {
  const { data } = await http.patch(`${RESOURCE}/${id}`, payload);
  return data.data;
}

export async function assignAsset(id, payload) {
  const { data } = await http.post(`${RESOURCE}/${id}/assign`, payload);
  return data.data;
}

export async function returnAsset(id, payload) {
  const { data } = await http.post(`${RESOURCE}/${id}/return`, payload);
  return data.data;
}

export async function deleteAsset(id) {
  const { data } = await http.delete(`${RESOURCE}/${id}`);
  return data.data;
}
