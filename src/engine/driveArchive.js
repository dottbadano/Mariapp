import { ensureMariAppFolders, getDriveAccessToken } from './googleDrive.js';

const DRIVE_API = 'https://www.googleapis.com/drive/v3';

async function authFetch(url) {
  const token = getDriveAccessToken();
  if (!token) throw new Error('Google Drive non connesso.');
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`Errore Drive (${res.status}): ${txt.slice(0, 120)}`);
  }
  return res;
}

export async function listPatientFolders() {
  const { rootId } = await ensureMariAppFolders();
  const q = `'${rootId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`;
  const res = await authFetch(
    `${DRIVE_API}/files?q=${encodeURIComponent(q)}&fields=files(id,name,modifiedTime)&orderBy=name&pageSize=200`
  );
  const data = await res.json();
  return (data.files || []).filter((f) => f.name !== '_scan_inbox');
}

export async function listPatientPdfs(folderId) {
  const q = `'${folderId}' in parents and mimeType='application/pdf' and trashed=false`;
  const res = await authFetch(
    `${DRIVE_API}/files?q=${encodeURIComponent(q)}&fields=files(id,name,createdTime,size)&orderBy=createdTime desc&pageSize=100`
  );
  const data = await res.json();
  return data.files || [];
}

export async function openDrivePdf(fileId, fileName = 'referto.pdf', download = false) {
  const res = await authFetch(`${DRIVE_API}/files/${fileId}?alt=media`);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);

  if (download) {
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
  } else {
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
