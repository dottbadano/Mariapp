import { getDriveAccessToken, getStoredClientId } from './googleDrive.js';

const SEC_SESSION_KEY = 'mariapp_secretary_session';

export function loadSecretarySession() {
  try {
    const raw = localStorage.getItem(SEC_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveSecretarySession(session) {
  localStorage.setItem(SEC_SESSION_KEY, JSON.stringify(session));
}

export function clearSecretarySession() {
  localStorage.removeItem(SEC_SESSION_KEY);
}

async function doctorApi(path, options = {}) {
  const token = getDriveAccessToken();
  if (!token) throw new Error('Connetti prima Google Drive.');
  const res = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Errore (${res.status})`);
  return data;
}

export function getDoctorDelegationStatus() {
  return doctorApi('/api/secretary?action=doctor-status');
}

export function requestDriveDelegationCode() {
  return new Promise((resolve, reject) => {
    const clientId = getStoredClientId();
    if (!window.google?.accounts?.oauth2 || !clientId) {
      reject(new Error('Google Auth non pronto o Client ID mancante.'));
      return;
    }
    const client = window.google.accounts.oauth2.initCodeClient({
      client_id: clientId,
      scope: 'https://www.googleapis.com/auth/drive.file email profile',
      ux_mode: 'popup',
      access_type: 'offline',
      prompt: 'consent',
      callback: (resp) => {
        if (resp?.code) resolve(resp.code);
        else reject(new Error(resp?.error || 'Autorizzazione delega annullata.'));
      },
    });
    client.requestCode();
  });
}

export function saveDriveDelegation({ code, doctorName, locations }) {
  return doctorApi('/api/secretary?action=delegate', {
    method: 'POST',
    body: JSON.stringify({ code, doctorName, locations }),
  });
}

export function addSecretaryAccount({ secretaryEmail, locationName }) {
  return doctorApi('/api/secretary?action=add-secretary', {
    method: 'POST',
    body: JSON.stringify({ secretaryEmail, locationName }),
  });
}

export function removeSecretaryAccount(id) {
  return doctorApi(`/api/secretary?action=remove-secretary&id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function loginAsSecretary({ secretaryEmail, doctorEmail, accessCode }) {
  const res = await fetch('/api/secretary?action=login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secretaryEmail, doctorEmail, accessCode }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Accesso segreteria non riuscito.');
  saveSecretarySession(data);
  return data;
}

export async function fetchSecretaryAgenda(sessionToken) {
  const res = await fetch('/api/secretary?action=agenda', {
    headers: { Authorization: `Bearer ${sessionToken}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Errore lettura agenda.');
  return data;
}

export async function saveSecretaryAgenda(sessionToken, visits) {
  const res = await fetch('/api/secretary?action=agenda', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${sessionToken}`,
    },
    body: JSON.stringify({ visits }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Errore salvataggio agenda.');
  return data;
}
