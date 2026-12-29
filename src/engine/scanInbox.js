import {
  ensureMariAppFolders,
  getDriveAccessToken,
  uploadBlobToFolder,
} from './googleDrive.js';

const DRIVE_API = 'https://www.googleapis.com/drive/v3';

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      resolve(result.split(',')[1] || '');
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export async function sendScanPdfToDesktop(pdfBlob, fileName = null) {
  const { scanInboxId } = await ensureMariAppFolders();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const name = fileName || `Referto_Scansionato_${stamp}.pdf`;
  await uploadBlobToFolder(name, pdfBlob, 'application/pdf', scanInboxId);
  return name;
}

export async function pullScansFromDesktopInbox() {
  const token = getDriveAccessToken();
  if (!token) return [];

  const { scanInboxId } = await ensureMariAppFolders();
  const q = `'${scanInboxId}' in parents and trashed=false`;
  const listRes = await fetch(
    `${DRIVE_API}/files?q=${encodeURIComponent(q)}&fields=files(id,name,mimeType)&orderBy=createdTime`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!listRes.ok) return [];
  const data = await listRes.json();
  const files = data.files || [];
  if (!files.length) return [];

  const imported = [];
  for (const file of files) {
    const dlRes = await fetch(`${DRIVE_API}/files/${file.id}?alt=media`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!dlRes.ok) continue;
    const blob = await dlRes.blob();
    const base64 = await blobToBase64(blob);
    imported.push({
      id: `inbox-${file.id}`,
      name: file.name,
      mimeType: file.mimeType || 'application/pdf',
      base64,
    });

    // Pulizia immediata del file temporaneo da _scan_inbox
    await fetch(`${DRIVE_API}/files/${file.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => {});
  }

  return imported;
}
