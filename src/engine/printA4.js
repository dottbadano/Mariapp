import { jsPDF } from 'jspdf';
import { computePsadt, getLatestPsa } from '../components/tools/PsaTrackerTool.jsx';
import { computeProstateMetrics } from '../components/tools/PsaDensityTool.jsx';

function formatDateIt(iso) {
  if (!iso || !iso.includes('-')) return iso || '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function calcAge(birthIso, visitIso) {
  if (!birthIso) return null;
  const b = new Date(birthIso);
  const v = visitIso ? new Date(visitIso) : new Date();
  if (Number.isNaN(b.getTime()) || Number.isNaN(v.getTime())) return null;
  let age = v.getFullYear() - b.getFullYear();
  const mDiff = v.getMonth() - b.getMonth();
  if (mDiff < 0 || (mDiff === 0 && v.getDate() < b.getDate())) age -= 1;
  return age >= 0 ? age : null;
}

function drawGmbVectorLogo(doc, x, y, scale = 0.11) {
  const px = (vx) => x + vx * scale;
  const py = (vy) => y + vy * scale;

  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(1.25);
  doc.setLineCap('square');
  doc.setLineJoin('miter');

  // G stilizzata (arco sinistro + rientro)
  doc.line(px(74), py(58), px(46), py(58));
  doc.line(px(46), py(58), px(46), py(124));
  doc.line(px(46), py(124), px(74), py(124));
  doc.line(px(74), py(124), px(74), py(92));

  // Barra centrale continua G -> B
  doc.line(px(52), py(92), px(188), py(92));

  // Elemento M/Sigma superiore
  doc.line(px(104), py(92), px(132), py(64));
  doc.line(px(132), py(64), px(104), py(36));
  doc.line(px(104), py(36), px(160), py(36));

  // Elemento inferiore
  doc.line(px(156), py(92), px(156), py(146));
  doc.line(px(156), py(146), px(104), py(146));

  // B geometrica a destra
  doc.line(px(188), py(60), px(188), py(124));
  doc.line(px(188), py(60), px(222), py(60));
  doc.line(px(222), py(60), px(222), py(92));
  doc.line(px(222), py(92), px(188), py(92));
  doc.line(px(188), py(92), px(226), py(92));
  doc.line(px(226), py(92), px(226), py(124));
  doc.line(px(226), py(124), px(188), py(124));
}

function buildExamsText(report) {
  const parts = [];
  if (report.esamiStrumentali?.trim()) parts.push(report.esamiStrumentali.trim());

  const validPsa = (report.psaRows || []).filter((r) => r.date?.trim() && r.value?.trim());
  if (validPsa.length > 0) {
    const psaLine = validPsa.map((r) => `${r.value} ng/ml (${r.date})`).join(' · ');
    parts.push(`PSA totale: ${psaLine}.`);
  }

  if (report.includePsadt && report.patient.sex === 'M') {
    const psadt = computePsadt(report.psaRows);
    if (psadt.status === 'ok') {
      const est = psadt.estimated ? ' (stima)' : '';
      parts.push(`PSADT calcolato: ${psadt.months.toFixed(1).replace('.', ',')} mesi${est}.`);
    }
  }

  if (report.patient.sex === 'M') {
    const latest = getLatestPsa(report.psaRows);
    const { volume, psad } = computeProstateMetrics(report.prostate, latest?.value ?? null);
    if (volume || psad) {
      const src = report.prostate?.source === 'rmn' ? 'RMN' : 'Eco FAST';
      const chunks = [];
      if (volume) chunks.push(`Volume prostatico (${src}): ${volume.toFixed(1).replace('.', ',')} cc`);
      if (psad) chunks.push(`PSAD: ${psad.toFixed(3).replace('.', ',')} ng/ml/cc`);
      parts.push(`${chunks.join(' — ')}.`);
    }
  }

  return parts.join('\n');
}

export function buildReportFileName(report) {
  const last = (report.patient.lastName || 'Paziente').trim().replace(/\s+/g, '_');
  const first = (report.patient.firstName || '').trim().replace(/\s+/g, '_');
  const date = report.patient.visitDate || new Date().toISOString().slice(0, 10);
  return `Referto_${last}${first ? '_' + first : ''}_${date}.pdf`;
}

export function buildReportPdfBlob(report, studioSettings) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageW = 210;
  const pageH = 297;
  const marginX = 16;
  const contentW = pageW - marginX * 2;
  const printMode = studioSettings.printMode || 'digital_header';

  let y = 16;

  // 1. Intestazione
  if (printMode === 'preprinted') {
    y = Number(studioSettings.preprintedMarginsMm?.top || 38);
  } else {
    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text(studioSettings.doctorName || 'Dott. Gian Maria Badano', marginX, y);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(
      `${studioSettings.specialty || 'Specialista Urologo'} — ${studioSettings.affiliation || 'AOM LIGURIA'}`,
      marginX,
      y + 5
    );
    doc.text(
      `Tel: ${studioSettings.phone || ''} · Email: ${studioSettings.email || ''}`,
      marginX,
      y + 9.5
    );
    if (report.patient.locationName) {
      const locObj = (studioSettings.locations || []).find((l) => l.name === report.patient.locationName);
      const locLine = locObj?.address ? `${locObj.name} — ${locObj.address}` : report.patient.locationName;
      doc.text(`Sede: ${locLine}`, marginX, y + 14);
    }

    if (printMode === 'digital_header' && studioSettings.useGmbLogo !== false) {
      drawGmbVectorLogo(doc, pageW - marginX - 28, y - 5, 0.11);
    }

    y += 18;
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.4);
    doc.line(marginX, y, pageW - marginX, y);
    y += 6;
  }

  // 2. Barra anagrafica paziente
  const prefix = report.patient.sex === 'F' ? 'Sig.ra' : 'Sig.';
  const fullName = `${prefix} ${(report.patient.lastName || '').toUpperCase()} ${report.patient.firstName || ''}`.trim();
  const age = calcAge(report.patient.birthDate, report.patient.visitDate);
  const birthStr = report.patient.birthDate
    ? `${formatDateIt(report.patient.birthDate)}${age !== null ? ` (${age} anni)` : ''}`
    : '-';

  doc.setFillColor(245, 246, 248);
  doc.setDrawColor(200, 204, 210);
  doc.setLineWidth(0.25);
  doc.rect(marginX, y, contentW, 13, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(`PAZIENTE: ${fullName || '-'}`, marginX + 3, y + 5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(
    `Nato/a il: ${birthStr}   |   Tel: ${report.patient.phone || '-'}   |   Data visita: ${formatDateIt(report.patient.visitDate)}`,
    marginX + 3,
    y + 10
  );
  y += 18;

  const ensureSpace = (needed = 14) => {
    if (y + needed > pageH - 26) {
      doc.addPage();
      y = 18;
    }
  };

  const addSection = (title, bodyText) => {
    if (!bodyText || !bodyText.trim()) return;
    ensureSpace(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(title, marginX, y);
    y += 4.2;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    const lines = doc.splitTextToSize(bodyText.trim(), contentW);
    for (const line of lines) {
      ensureSpace(5);
      doc.text(line, marginX, y);
      y += 4.2;
    }
    y += 3;
  };

  // 3. Sezioni cliniche stile Ghisolfi
  addSection('ANAMNESI PATOLOGICA REMOTA', report.anamnesiRemota);

  // 4. Tabella farmaci
  ensureSpace(14);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('ANAMNESI FARMACOLOGICA', marginX, y);
  y += 4.5;

  const validDrugs = (report.drugs || []).filter((d) => d.name?.trim());
  if (validDrugs.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text('Nessuna terapia farmacologica domiciliare in atto.', marginX, y);
    y += 6;
  } else {
    doc.setDrawColor(180, 184, 190);
    doc.setLineWidth(0.2);
    const col1W = contentW * 0.55;
    doc.setFillColor(245, 246, 248);
    doc.rect(marginX, y - 3.2, contentW, 5.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.text('Farmaco e dosaggio', marginX + 2, y + 0.5);
    doc.text('Orario / Posologia', marginX + col1W + 2, y + 0.5);
    y += 5.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    for (const d of validDrugs) {
      ensureSpace(6);
      doc.rect(marginX, y - 3.2, col1W, 5.5);
      doc.rect(marginX + col1W, y - 3.2, contentW - col1W, 5.5);
      doc.text(String(d.name || '').slice(0, 52), marginX + 2, y + 0.5);
      doc.text(String(d.schedule || '').slice(0, 44), marginX + col1W + 2, y + 0.5);
      y += 5.5;
    }
    y += 3;
  }

  addSection('ANAMNESI UROLOGICA', report.anamnesiUrologica);
  addSection('ESAME OBIETTIVO', report.esameObiettivo);
  addSection('ESAMI STRUMENTALI ED EMATOCHIMICI', buildExamsText(report));
  addSection('ECOGRAFIA FAST', report.ecografiaFast);

  // 5. Riquadro Conclusioni e Terapia
  const conclBlocks = [];
  if (report.conclusioni?.trim()) conclBlocks.push({ label: '', text: report.conclusioni.trim() });
  if (report.terapia?.trim()) conclBlocks.push({ label: 'Terapia: ', text: report.terapia.trim() });
  if (report.controlli?.trim()) conclBlocks.push({ label: 'Controlli: ', text: report.controlli.trim() });
  if (report.notaSicurezza?.trim()) conclBlocks.push({ label: 'Nota di sicurezza: ', text: report.notaSicurezza.trim() });

  if (conclBlocks.length > 0) {
    const wrappedBlocks = conclBlocks.map((b) =>
      doc.splitTextToSize(`${b.label}${b.text}`, contentW - 6)
    );
    const totalLines = wrappedBlocks.reduce((acc, lines) => acc + lines.length, 0);
    const boxH = 8 + totalLines * 4.2 + (conclBlocks.length - 1) * 1.8;

    ensureSpace(boxH + 4);
    doc.setFillColor(248, 249, 250);
    doc.setDrawColor(60, 65, 75);
    doc.setLineWidth(0.35);
    doc.rect(marginX, y, contentW, boxH, 'FD');

    let by = y + 5.2;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.text('CONCLUSIONI E TERAPIA', marginX + 3, by);
    by += 4.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    for (const lines of wrappedBlocks) {
      for (const line of lines) {
        doc.text(line, marginX + 3, by);
        by += 4.2;
      }
      by += 1.6;
    }
    y += boxH + 4;
  }

  // 6. Piè di pagina fisso
  if (printMode !== 'preprinted') {
    const footY = pageH - 20;
    doc.setDrawColor(180, 184, 190);
    doc.setLineWidth(0.25);
    doc.line(marginX, footY, pageW - marginX, footY);

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.5);
    const noteLines = doc.splitTextToSize(studioSettings.footerNote || '', contentW * 0.68);
    doc.text(noteLines, marginX, footY + 4);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(
      `${studioSettings.doctorName || 'Dott. Gian Maria Badano'} — ${studioSettings.orderCode || 'OMGE 15162'}`,
      pageW - marginX,
      footY + 6,
      { align: 'right' }
    );
  }

  return doc.output('blob');
}

export function downloadReportPdf(report, studioSettings) {
  const blob = buildReportPdfBlob(report, studioSettings);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = buildReportFileName(report);
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return blob;
}
