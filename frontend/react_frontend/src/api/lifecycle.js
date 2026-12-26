// Lifecycle API — wraps /api/lifecycle for onboarding, offboarding & templates
import http from './http';

const RESOURCE = '/api/lifecycle';

// Templates
export async function listLifecycleTemplates(params = {}) {
  const { data } = await http.get(`${RESOURCE}/templates`, { params });
  return data.data;
}

export async function createLifecycleTemplate(payload) {
  const { data } = await http.post(`${RESOURCE}/templates`, payload);
  return data.data;
}

export async function updateLifecycleTemplate(id, payload) {
  const { data } = await http.patch(`${RESOURCE}/templates/${id}`, payload);
  return data.data;
}

export async function deleteLifecycleTemplate(id) {
  const { data } = await http.delete(`${RESOURCE}/templates/${id}`);
  return data.data;
}

// Cases
export async function getMyLifecycle() {
  const { data } = await http.get(`${RESOURCE}/my`);
  return data.data;
}

export async function listLifecycleCases(params = {}) {
  const { data } = await http.get(`${RESOURCE}/cases`, { params });
  return data.data;
}

export async function getLifecycleCase(id) {
  const { data } = await http.get(`${RESOURCE}/cases/${id}`);
  return data.data;
}

export async function startOnboardingCase(payload) {
  const { data } = await http.post(`${RESOURCE}/cases/onboarding`, payload);
  return data.data;
}

export async function startOffboardingCase(payload) {
  const { data } = await http.post(`${RESOURCE}/cases/offboarding`, payload);
  return data.data;
}

export async function addLifecycleTask(caseId, payload) {
  const { data } = await http.post(`${RESOURCE}/cases/${caseId}/tasks`, payload);
  return data.data;
}

export async function toggleLifecycleTask(caseId, taskId, payload) {
  const { data } = await http.patch(`${RESOURCE}/cases/${caseId}/tasks/${taskId}`, payload);
  return data.data;
}

export async function getSettlementPreview(caseId) {
  const { data } = await http.get(`${RESOURCE}/cases/${caseId}/settlement-preview`);
  return data.data;
}

export async function completeLifecycleCase(caseId, payload = {}) {
  const { data } = await http.post(`${RESOURCE}/cases/${caseId}/complete`, payload);
  return data.data;
}

export async function cancelLifecycleCase(caseId) {
  const { data } = await http.post(`${RESOURCE}/cases/${caseId}/cancel`);
  return data.data;
}
