const ROOT_FOLDER_NAME = 'MariApp Archivio Referti';
const SCAN_INBOX_NAME = '_scan_inbox';
const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';

const TOKEN_KEY = 'mariapp_google_token';
const EXP_KEY = 'mariapp_google_token_exp';
const CONSENT_KEY = 'mariapp_google_consented';

let accessToken = loadSavedToken();
let tokenClient = null;

function loadSavedToken() {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const exp = Number(localStorage.getItem(EXP_KEY) || 0);
    if (token && Date.now() < exp) return token;
  } catch {
    // ignore
  }
  return null;
}

function saveToken(token, expiresInSec = 3500) {
  accessToken = token;
  try {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(EXP_KEY, String(Date.now() + Math.max(60, expiresInSec - 120) * 1000));
    localStorage.setItem(CONSENT_KEY, '1');
  } catch {
    // ignore
  }
}

export function getStoredClientId() {
  return (
    import.meta.env.VITE_GOOGLE_CLIENT_ID ||
    localStorage.getItem('mariapp_google_client_id') ||
    ''
  ).trim();
}

export function getDriveAccessToken() {
  if (!accessToken) accessToken = loadSavedToken();
  return accessToken;
}

export function isDriveConnected() {
  return Boolean(getDriveAccessToken());
}

export function initGoogleAuth(clientId, onToken) {
  if (!window.google?.accounts?.oauth2 || !clientId) return false;
  tokenClient = window.google.accounts.oauth2.initTokenClient({
    client_id: clientId,
    scope: 'https://www.googleapis.com/auth/drive.file email profile',
    callback: (resp) => {
      if (resp?.access_token) {
        saveToken(resp.access_token, Number(resp.expires_in || 3500));
        onToken(resp.access_token);
      }
    },
  });
  return true;
}

export function requestDriveToken() {
  if (!tokenClient) {
    throw new Error('Google Client ID non configurato nelle Impostazioni.');
  }
  const alreadyConsented = localStorage.getItem(CONSENT_KEY) === '1';
  tokenClient.requestAccessToken({ prompt: alreadyConsented ? '' : 'consent' });
}

async function driveFetch(url, options = {}) {
  const token = getDriveAccessToken();
  if (!token) throw new Error('Google Drive non connesso.');
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });
  if (res.status === 401) {
    accessToken = null;
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(EXP_KEY);
    throw new Error('Sessione Google scaduta. Clicca "Accedi con Google" per rinnovarla.');
  }
  if (!res.ok) {
    const msg = await res.text().catch(() => '');
    throw new Error(`Errore Google Drive (${res.status}): ${msg.slice(0, 140)}`);
  }
  return res;
}

export async function ensureFolder(name, parentId = null) {
  const parentFilter = parentId ? ` and '${parentId}' in parents` : '';
  const q = `name='${name}' and mimeType='application/vnd.google-apps.folder' and trashed=false${parentFilter}`;
  const res = await driveFetch(`${DRIVE_API}/files?q=${encodeURIComponent(q)}&fields=files(id,name)`);
  const data = await res.json();
  if (data.files?.length) return data.files[0].id;

  const createRes = await driveFetch(`${DRIVE_API}/files`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name,
      mimeType: 'application/vnd.google-apps.folder',
      ...(parentId ? { parents: [parentId] } : {}),
    }),
  });
  const created = await createRes.json();
  return created.id;
}

export async function ensureMariAppFolders() {
  const rootId = await ensureFolder(ROOT_FOLDER_NAME);
  const scanInboxId = await ensureFolder(SCAN_INBOX_NAME, rootId);
  return { rootId, scanInboxId };
}

async function findFileInFolder(fileName, folderId) {
  const q = `name='${fileName}' and '${folderId}' in parents and trashed=false`;
  const res = await driveFetch(`${DRIVE_API}/files?q=${encodeURIComponent(q)}&fields=files(id,name)`);
  const data = await res.json();
  return data.files?.[0]?.id || null;
}

export async function loadJsonFile(fileName) {
  const { rootId } = await ensureMariAppFolders();
  const fileId = await findFileInFolder(fileName, rootId);
  if (!fileId) return null;
  const res = await driveFetch(`${DRIVE_API}/files/${fileId}?alt=media`);
  return res.json();
}

export async function saveJsonFile(fileName, payload) {
  const { rootId } = await ensureMariAppFolders();
  const existingId = await findFileInFolder(fileName, rootId);
  const content = JSON.stringify(payload, null, 2);

  if (existingId) {
    await driveFetch(`${UPLOAD_API}/files/${existingId}?uploadType=media`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: content,
    });
    return existingId;
  }

  const boundary = 'mariapp_boundary_01';
  const metadata = JSON.stringify({ name: fileName, parents: [rootId] });
  const body =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n` +
    `--${boundary}\r\nContent-Type: application/json\r\n\r\n${content}\r\n--${boundary}--`;

  const res = await driveFetch(`${UPLOAD_API}/files?uploadType=multipart`, {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body,
  });
  const created = await res.json();
  return created.id;
}

export async function shareFileWithSecretary(fileId, secretaryEmail) {
  await driveFetch(`${DRIVE_API}/files/${fileId}/permissions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'user',
      role: 'writer',
      emailAddress: secretaryEmail.trim().toLowerCase(),
    }),
  });
}

export async function uploadBlobToFolder(fileName, blob, mimeType, folderId) {
  const boundary = 'mariapp_blob_boundary';
  const metadata = JSON.stringify({ name: fileName, parents: [folderId] });
  const headerPart =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n` +
    `--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`;
  const footerPart = `\r\n--${boundary}--`;

  const multipartBody = new Blob([headerPart, blob, footerPart], {
    type: `multipart/related; boundary=${boundary}`,
  });

  const res = await driveFetch(`${UPLOAD_API}/files?uploadType=multipart`, {
    method: 'POST',
    body: multipartBody,
  });
  return res.json();
}
