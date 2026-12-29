import { jsPDF } from 'jspdf';

function applyBwDocumentFilter(ctx, w, h) {
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  // Rende bianco puro lo sfondo del foglio e nero nitido il testo stampato/scritto
  const low = 68;
  const high = 188;
  const span = high - low;

  for (let i = 0; i < d.length; i += 4) {
    const gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    let val;
    if (gray >= high) val = 255;
    else if (gray <= low) val = 0;
    else val = Math.round(((gray - low) / span) * 255);

    d[i] = val;
    d[i + 1] = val;
    d[i + 2] = val;
  }

  ctx.putImageData(imgData, 0, 0);
}

export function processDocumentPage(
  file,
  { filterMode = 'bw', rotation = 0, privacyTopPercent = 0 } = {}
) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
      const maxDim = 1650;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const baseW = Math.round(img.width * scale);
      const baseH = Math.round(img.height * scale);

      const rotated = rotation % 180 !== 0;
      const canvasW = rotated ? baseH : baseW;
      const canvasH = rotated ? baseW : baseH;

      const canvas = document.createElement('canvas');
      canvas.width = canvasW;
      canvas.height = canvasH;
      const ctx = canvas.getContext('2d');

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvasW, canvasH);

      ctx.save();
      ctx.translate(canvasW / 2, canvasH / 2);
      ctx.rotate((rotation * Math.PI) / 180);

      if (filterMode === 'color') {
        ctx.filter = 'contrast(1.22) brightness(1.06) saturate(1.12)';
      }

      ctx.drawImage(img, -baseW / 2, -baseH / 2, baseW, baseH);
      ctx.restore();
      ctx.filter = 'none';

      if (filterMode === 'bw') {
        applyBwDocumentFilter(ctx, canvasW, canvasH);
      }

      if (privacyTopPercent > 0) {
        const maskH = Math.round((canvasH * privacyTopPercent) / 100);
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, canvasW, maskH);
      }

      URL.revokeObjectURL(url);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
      resolve({ dataUrl, width: canvasW, height: canvasH });
    };

    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };

    img.src = url;
  });
}

export function buildScannedPdfBlob(pages = []) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageW = 210;
  const pageH = 297;
  const margin = 6;
  const maxW = pageW - margin * 2;
  const maxH = pageH - margin * 2;

  pages.forEach((p, idx) => {
    if (idx > 0) doc.addPage();
    const ratio = Math.min(maxW / p.width, maxH / p.height);
    const drawW = p.width * ratio;
    const drawH = p.height * ratio;
    const x = (pageW - drawW) / 2;
    const y = (pageH - drawH) / 2;
    doc.addImage(p.dataUrl, 'JPEG', x, y, drawW, drawH, undefined, 'FAST');
  });

  return doc.output('blob');
}
