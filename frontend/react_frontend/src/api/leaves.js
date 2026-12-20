// Leave Management API — wraps backend endpoints under /api/leaves
import http from './http';

const RESOURCE = '/api/leaves';

// Fetch leaves for the current authenticated user
export async function getMyLeaves() {
  const { data } = await http.get(`${RESOURCE}/my`);
  return data.data;
}

// Fetch leave balances (and active leave types) for the current user's employee profile
export async function getMyBalances() {
  const { data } = await http.get(`${RESOURCE}/balances`);
  return data.data;
}

// Request new leave
export async function requestLeave(payload) {
  const { data } = await http.post(RESOURCE, payload);
  return data.data;
}

// Cancel a leave request (pending or approved with balance refund)
export async function cancelLeave(id) {
  const { data } = await http.patch(`${RESOURCE}/${id}/cancel`);
  return data.data;
}

// Fetch all leaves (leaves.approve)
export async function getAllLeaves() {
  const { data } = await http.get(RESOURCE);
  return data.data;
}

// Update status to 'approved' or 'rejected' (leaves.approve)
export async function updateLeaveStatus(id, status) {
  const { data } = await http.patch(`${RESOURCE}/${id}/status`, { status });
  return data.data;
}

// Balance management (leaves.balance.manage)
export async function getEmployeeBalances(employeeId) {
  const { data } = await http.get(`${RESOURCE}/balances/${employeeId}`);
  return data.data;
}

export async function adjustLeaveBalance(payload) {
  const { data } = await http.post(`${RESOURCE}/balances/adjust`, payload);
  return data.data;
}

export async function grantAnnualQuota(payload) {
  const { data } = await http.post(`${RESOURCE}/balances/grant-quota`, payload);
  return data.data;
}

export async function getBalanceHistory(params = {}) {
  const { data } = await http.get(`${RESOURCE}/balances/history`, { params });
  return data.data;
}
