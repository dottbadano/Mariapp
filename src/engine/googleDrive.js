const ROOT_FOLDER_NAME = 'MariApp Archivio Referti';
const SCAN_INBOX_NAME = '_scan_inbox';
const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';

let accessToken = null;
let tokenClient = null;

export function getStoredClientId() {
  return (
    import.meta.env.VITE_GOOGLE_CLIENT_ID ||
    localStorage.getItem('mariapp_google_client_id') ||
    ''
  ).trim();
}

export function getDriveAccessToken() {
  return accessToken;
}

export function initGoogleAuth(clientId, onToken) {
  if (!window.google?.accounts?.oauth2 || !clientId) return false;
  tokenClient = window.google.accounts.oauth2.initTokenClient({
    client_id: clientId,
    scope: 'https://www.googleapis.com/auth/drive.file email profile',
    callback: (resp) => {
      if (resp?.access_token) {
        accessToken = resp.access_token;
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
  tokenClient.requestAccessToken({ prompt: 'consent' });
}

export function isDriveConnected() {
  return Boolean(accessToken);
}

async function driveFetch(url, options = {}) {
  if (!accessToken) throw new Error('Google Drive non connesso.');
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(options.headers || {}),
    },
  });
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
