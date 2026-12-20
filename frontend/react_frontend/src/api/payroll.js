// Payroll API — wraps backend endpoints under /api/payroll
import http from './http';

const RESOURCE = '/api/payroll';

// Employee endpoint — finalized payslips only
export async function getMyPayslips() {
  const { data } = await http.get(`${RESOURCE}/my`);
  return data.data;
}

// HR / ADMIN endpoints
export async function listPayrollRuns() {
  const { data } = await http.get(`${RESOURCE}/runs`);
  return data.data;
}

export async function generatePayrollRun(month) {
  const { data } = await http.post(`${RESOURCE}/runs/generate`, { month });
  return data.data;
}

export async function getPayrollRunDetails(id) {
  const { data } = await http.get(`${RESOURCE}/runs/${id}`);
  return data.data;
}

export async function updatePayrollItem(id, payload) {
  const { data } = await http.patch(`${RESOURCE}/items/${id}`, payload);
  return data.data;
}

export async function finalizePayrollRun(id) {
  const { data } = await http.post(`${RESOURCE}/runs/${id}/finalize`);
  return data.data;
}

export async function exportPayrollCsv(id) {
  const response = await http.get(`${RESOURCE}/runs/${id}/export`, { responseType: 'blob' });
  const disposition = response.headers?.['content-disposition'] || '';
  const match = disposition.match(/filename="?([^"]+)"?/);
  const filename = match ? match[1] : `payroll-${id}.csv`;
  const url = window.URL.createObjectURL(new Blob([response.data], { type: 'text/csv;charset=utf-8;' }));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}
