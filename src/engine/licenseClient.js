import { getDriveAccessToken } from './googleDrive.js';

async function apiCall(path, options = {}) {
  const token = getDriveAccessToken();
  if (!token) throw new Error('Accesso Google richiesto.');

  const res = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Errore licenze (${res.status})`);
  }
  return data;
}

export function fetchMyLicense() {
  return apiCall('/api/licenses?action=me');
}

export async function listAllLicenses() {
  const data = await apiCall('/api/licenses?action=list');
  return data.licenses || [];
}

export function saveDoctorLicense(payload) {
  return apiCall('/api/licenses', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateDoctorLicense(payload) {
  return apiCall('/api/licenses', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteDoctorLicense(id) {
  return apiCall(`/api/licenses?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}
