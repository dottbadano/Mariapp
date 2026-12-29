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

function hexToRgb(hex = '#111827') {
  const clean = String(hex).replace('#', '');
  if (clean.length !== 6) return [17, 24, 39];
  return [
    parseInt(clean.slice(0, 2), 16) || 17,
    parseInt(clean.slice(2, 4), 16) || 24,
    parseInt(clean.slice(4, 6), 16) || 39,
  ];
}

function getImgFormat(dataUrl = '') {
  return dataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
}

function drawGmbVectorLogo(doc, x, y, scale = 0.11, rgb = [0, 0, 0]) {
  const px = (vx) => x + vx * scale;
  const py = (vy) => y + vy * scale;

  doc.setDrawColor(rgb[0], rgb[1], rgb[2]);
  doc.setLineWidth(1.25);
  doc.setLineCap('square');
  doc.setLineJoin('miter');

  doc.line(px(74), py(58), px(46), py(58));
  doc.line(px(46), py(58), px(46), py(124));
  doc.line(px(46), py(124), px(74), py(124));
  doc.line(px(74), py(124), px(74), py(92));

  doc.line(px(52), py(92), px(188), py(92));

  doc.line(px(104), py(92), px(132), py(64));
  doc.line(px(132), py(64), px(104), py(36));
  doc.line(px(104), py(36), px(160), py(36));

  doc.line(px(156), py(92), px(156), py(146));
  doc.line(px(156), py(146), px(104), py(146));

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
  const fontName = studioSettings.fontFamily === 'times' ? 'times' : 'helvetica';
  const accentRgb = hexToRgb(studioSettings.accentColor || '#111827');
  const bottomMargin =
    printMode === 'preprinted' || printMode === 'custom_background'
      ? Number(studioSettings.preprintedMarginsMm?.bottom || 22)
      : 22;

  const drawBackgroundIfNeeded = () => {
    if (printMode === 'custom_background' && studioSettings.backgroundDataUrl) {
      try {
        doc.addImage(
          studioSettings.backgroundDataUrl,
          getImgFormat(studioSettings.backgroundDataUrl),
          0,
          0,
          pageW,
          pageH,
          undefined,
          'FAST'
        );
      } catch {
        // ignora se immagine non valida
      }
    }
  };

  drawBackgroundIfNeeded();
  let y = 16;

  // 1. Intestazione
  if (printMode === 'preprinted' || printMode === 'custom_background') {
    y = Number(studioSettings.preprintedMarginsMm?.top || 38);
  } else {
    const layout = studioSettings.headerLayout || 'left_logo_right';
    const hasCustomLogo = Boolean(studioSettings.customLogoDataUrl);
    const hasGmbLogo = !hasCustomLogo && studioSettings.useGmbLogo !== false;

    const specLine = [studioSettings.specialty, studioSettings.affiliation].filter(Boolean).join(' — ');
    const contactLine = [
      studioSettings.phone ? `Tel: ${studioSettings.phone}` : '',
      studioSettings.email ? `Email: ${studioSettings.email}` : '',
    ]
      .filter(Boolean)
      .join(' · ');

    let locLine = '';
    if (report.patient.locationName) {
      const locObj = (studioSettings.locations || []).find((l) => l.name === report.patient.locationName);
      locLine = locObj?.address ? `Sede: ${locObj.name} — ${locObj.address}` : `Sede: ${report.patient.locationName}`;
    }

    const drawLogoAt = (lx, ly) => {
      if (hasCustomLogo) {
        try {
          doc.addImage(
            studioSettings.customLogoDataUrl,
            getImgFormat(studioSettings.customLogoDataUrl),
            lx,
            ly,
            26,
            16,
            undefined,
            'FAST'
          );
        } catch {
          // ignora
        }
      } else if (hasGmbLogo) {
        drawGmbVectorLogo(doc, lx, ly - 1, 0.11, accentRgb);
      }
    };

    if (layout === 'centered') {
      if (hasCustomLogo || hasGmbLogo) {
        drawLogoAt(pageW / 2 - 13, y - 4);
        y += 16;
      }
      doc.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
      doc.setFont(fontName, 'bold');
      doc.setFontSize(12.5);
      doc.text(studioSettings.doctorName || 'Dott. Gian Maria Badano', pageW / 2, y, { align: 'center' });

      doc.setTextColor(25, 25, 25);
      doc.setFont(fontName, 'normal');
      doc.setFontSize(9);
      if (specLine) doc.text(specLine, pageW / 2, y + 4.8, { align: 'center' });
      if (contactLine) doc.text(contactLine, pageW / 2, y + 9.2, { align: 'center' });
      if (locLine) doc.text(locLine, pageW / 2, y + 13.6, { align: 'center' });
      y += locLine ? 17 : 13;
    } else {
      const logoOnLeft = layout === 'logo_left_text_right' && (hasCustomLogo || hasGmbLogo);
      const textX = logoOnLeft ? marginX + 32 : marginX;
      if (logoOnLeft) {
        drawLogoAt(marginX, y - 4);
      } else if (hasCustomLogo || hasGmbLogo) {
        drawLogoAt(pageW - marginX - 28, y - 4);
      }

      doc.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
      doc.setFont(fontName, 'bold');
      doc.setFontSize(12);
      doc.text(studioSettings.doctorName || 'Dott. Gian Maria Badano', textX, y);

      doc.setTextColor(25, 25, 25);
      doc.setFont(fontName, 'normal');
      doc.setFontSize(9);
      if (specLine) doc.text(specLine, textX, y + 5);
      if (contactLine) doc.text(contactLine, textX, y + 9.5);
      if (locLine) doc.text(locLine, textX, y + 14);
      y += 18;
    }

    doc.setDrawColor(accentRgb[0], accentRgb[1], accentRgb[2]);
    doc.setLineWidth(0.45);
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

  doc.setTextColor(15, 23, 42);
  doc.setFillColor(245, 246, 248);
  doc.setDrawColor(200, 204, 210);
  doc.setLineWidth(0.25);
  doc.rect(marginX, y, contentW, 13, 'FD');

  doc.setFont(fontName, 'bold');
  doc.setFontSize(9.5);
  doc.text(`PAZIENTE: ${fullName || '-'}`, marginX + 3, y + 5);
  doc.setFont(fontName, 'normal');
  doc.setFontSize(8.5);
  doc.text(
    `Nato/a il: ${birthStr}   |   Tel: ${report.patient.phone || '-'}   |   Data visita: ${formatDateIt(report.patient.visitDate)}`,
    marginX + 3,
    y + 10
  );
  y += 18;

  const ensureSpace = (needed = 14) => {
    if (y + needed > pageH - bottomMargin - 4) {
      doc.addPage();
      drawBackgroundIfNeeded();
      y =
        printMode === 'preprinted' || printMode === 'custom_background'
          ? Number(studioSettings.preprintedMarginsMm?.top || 38)
          : 18;
    }
  };

  const addSection = (title, bodyText) => {
    if (!bodyText || !bodyText.trim()) return;
    ensureSpace(14);
    doc.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
    doc.setFont(fontName, 'bold');
    doc.setFontSize(9);
    doc.text(title, marginX, y);
    y += 4.2;

    doc.setTextColor(15, 23, 42);
    doc.setFont(fontName, 'normal');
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
  doc.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
  doc.setFont(fontName, 'bold');
  doc.setFontSize(9);
  doc.text('ANAMNESI FARMACOLOGICA', marginX, y);
  y += 4.5;

  doc.setTextColor(15, 23, 42);
  const validDrugs = (report.drugs || []).filter((d) => d.name?.trim());
  if (validDrugs.length === 0) {
    doc.setFont(fontName, 'normal');
    doc.setFontSize(9);
    doc.text('Nessuna terapia farmacologica domiciliare in atto.', marginX, y);
    y += 6;
  } else {
    doc.setDrawColor(180, 184, 190);
    doc.setLineWidth(0.2);
    const col1W = contentW * 0.55;
    doc.setFillColor(245, 246, 248);
    doc.rect(marginX, y - 3.2, contentW, 5.5, 'FD');
    doc.setFont(fontName, 'bold');
    doc.setFontSize(8.2);
    doc.text('Farmaco e dosaggio', marginX + 2, y + 0.5);
    doc.text('Orario / Posologia', marginX + col1W + 2, y + 0.5);
    y += 5.5;

    doc.setFont(fontName, 'normal');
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
    doc.setDrawColor(accentRgb[0], accentRgb[1], accentRgb[2]);
    doc.setLineWidth(0.35);
    doc.rect(marginX, y, contentW, boxH, 'FD');

    let by = y + 5.2;
    doc.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
    doc.setFont(fontName, 'bold');
    doc.setFontSize(9.2);
    doc.text('CONCLUSIONI E TERAPIA', marginX + 3, by);
    by += 4.5;

    doc.setTextColor(15, 23, 42);
    doc.setFont(fontName, 'normal');
    doc.setFontSize(8.8);
    for (const lines of wrappedBlocks) {
      for (const line of lines) {
        doc.text(line, marginX + 3, by);
        by += 4.2;
      }
      by += 1.6;
    }
    y += boxH + 6;
  }

  // 6. Blocco Timbro Medico + Spazio Firma (subito sotto la fine della visita, allineato a destra)
  ensureSpace(30);
  const stampCenterX = pageW - marginX - 34;
  y += 4;

  doc.setTextColor(15, 23, 42);
  doc.setFont(fontName, 'bold');
  doc.setFontSize(9.5);
  doc.text(studioSettings.doctorName || 'Dott. Gian Maria Badano', stampCenterX, y, { align: 'center' });
  y += 4.3;

  doc.setFont(fontName, 'normal');
  doc.setFontSize(8.8);
  const orderText = studioSettings.orderCode || 'OMGE 15136';
  doc.text(orderText, stampCenterX, y, { align: 'center' });
  y += 3;

  if (studioSettings.signatureDataUrl) {
    try {
      doc.addImage(
        studioSettings.signatureDataUrl,
        getImgFormat(studioSettings.signatureDataUrl),
        stampCenterX - 20,
        y,
        40,
        14,
        undefined,
        'FAST'
      );
      y += 16;
    } catch {
      y += 14;
    }
  } else {
    // Spazio pulito per firma manoscritta sotto il timbro
    y += 13;
    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.25);
    doc.line(stampCenterX - 26, y, stampCenterX + 26, y);
  }

  // 7. Piè di pagina fisso (solo nota di conservazione, senza duplicare nome/ordine)
  if (printMode === 'digital_header' && studioSettings.footerNote?.trim()) {
    const footY = pageH - 16;
    doc.setDrawColor(200, 204, 210);
    doc.setLineWidth(0.25);
    doc.line(marginX, footY, pageW - marginX, footY);

    doc.setTextColor(90, 96, 106);
    doc.setFont(fontName, 'italic');
    doc.setFontSize(7.5);
    const noteLines = doc.splitTextToSize(studioSettings.footerNote.trim(), contentW);
    doc.text(noteLines, marginX, footY + 4);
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
