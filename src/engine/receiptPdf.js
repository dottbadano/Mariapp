import { jsPDF } from 'jspdf';

function formatDateIt(iso) {
  if (!iso || !iso.includes('-')) return iso || '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function euro(val) {
  return `€ ${Number(val || 0).toFixed(2).replace('.', ',')}`;
}

export function buildReceiptFileName(entry) {
  const last = (entry.lastName || 'Paziente').trim().replace(/\s+/g, '_');
  const date = entry.date || new Date().toISOString().slice(0, 10);
  const num = entry.receiptNumber ? `N${entry.receiptNumber}_` : '';
  return `Ricevuta_${num}${last}_${date}.pdf`;
}

export function buildReceiptPdfBlob(entry, studioSettings) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageW = 210;
  const marginX = 18;
  const contentW = pageW - marginX * 2;
  const font = studioSettings.fontFamily === 'times' ? 'times' : 'helvetica';

  let y = 20;

  // Intestazione medico
  doc.setTextColor(15, 23, 42);
  doc.setFont(font, 'bold');
  doc.setFontSize(13);
  doc.text(studioSettings.doctorName || 'Medico Specialista', marginX, y);

  doc.setFont(font, 'normal');
  doc.setFontSize(9.5);
  y += 5.5;
  const spec = [studioSettings.specialty, studioSettings.orderCode].filter(Boolean).join(' — ');
  if (spec) {
    doc.text(spec, marginX, y);
    y += 4.8;
  }
  const fiscal = [
    studioSettings.fiscalVat ? `P.IVA: ${studioSettings.fiscalVat}` : '',
    studioSettings.fiscalCodeDoctor ? `C.F.: ${studioSettings.fiscalCodeDoctor}` : '',
  ]
    .filter(Boolean)
    .join('   |   ');
  if (fiscal) {
    doc.text(fiscal, marginX, y);
    y += 4.8;
  }
  const contacts = [
    studioSettings.phone ? `Tel: ${studioSettings.phone}` : '',
    studioSettings.email ? `Email: ${studioSettings.email}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  if (contacts) {
    doc.text(contacts, marginX, y);
    y += 5;
  }

  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.5);
  doc.line(marginX, y + 1, pageW - marginX, y + 1);
  y += 12;

  // Titolo ricevuta
  doc.setFont(font, 'bold');
  doc.setFontSize(12);
  const numStr = entry.receiptNumber ? ` n. ${entry.receiptNumber}/${(entry.date || '').slice(0, 4)}` : '';
  doc.text(`RICEVUTA SANITARIA${numStr}`, marginX, y);
  doc.setFont(font, 'normal');
  doc.setFontSize(10);
  doc.text(`Data: ${formatDateIt(entry.date)}`, pageW - marginX, y, { align: 'right' });
  y += 10;

  // Dati Paziente
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.rect(marginX, y, contentW, 20, 'FD');

  doc.setFont(font, 'bold');
  doc.setFontSize(9.5);
  doc.text(`Paziente: ${(entry.lastName || '').toUpperCase()} ${entry.firstName || ''}`.trim(), marginX + 4, y + 6.5);
  doc.setFont(font, 'normal');
  doc.setFontSize(9);
  doc.text(`Codice Fiscale: ${(entry.fiscalCode || '-').toUpperCase()}`, marginX + 4, y + 12.5);
  if (entry.locationName) {
    doc.text(`Sede: ${entry.locationName}`, marginX + 4, y + 17.5);
  }
  y += 28;

  // Tabella prestazione
  const gross = Number(entry.grossAmount || 0);
  const bollo = gross > 77.47 ? 2 : 0;
  const totalWithBollo = entry.bolloChargedToPatient ? gross + bollo : gross;

  doc.setFillColor(241, 245, 249);
  doc.rect(marginX, y, contentW, 8, 'FD');
  doc.setFont(font, 'bold');
  doc.setFontSize(9);
  doc.text('Descrizione prestazione sanitaria', marginX + 3, y + 5.3);
  doc.text('Importo', pageW - marginX - 3, y + 5.3, { align: 'right' });
  y += 8;

  doc.setFont(font, 'normal');
  doc.setFontSize(9.5);
  doc.rect(marginX, y, contentW, 12);
  doc.text(entry.service || 'Visita specialistica urologica', marginX + 3, y + 7.2);
  doc.text(euro(gross), pageW - marginX - 3, y + 7.2, { align: 'right' });
  y += 12;

  if (bollo > 0) {
    doc.rect(marginX, y, contentW, 9);
    doc.text(
      entry.bolloChargedToPatient
        ? 'Imposta di bollo (D.P.R. 642/1972)'
        : 'Imposta di bollo assolta sull’originale (€ 2,00)',
      marginX + 3,
      y + 6
    );
    doc.text(entry.bolloChargedToPatient ? euro(bollo) : 'Inclusa', pageW - marginX - 3, y + 6, { align: 'right' });
    y += 9;
  }

  // Totale
  y += 5;
  doc.setFont(font, 'bold');
  doc.setFontSize(11);
  doc.text(`TOTALE CORRISPOSTO: ${euro(totalWithBollo)}`, pageW - marginX, y + 4, { align: 'right' });
  y += 12;

  // Note fiscali obbligatorie
  doc.setFont(font, 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Modalità di pagamento: ${entry.paymentMethod || 'Tracciabile (POS / Carta)'}`, marginX, y);
  y += 5;
  doc.text('Operazione esente IVA ai sensi dell’art. 10, comma 1, n. 18 del D.P.R. 633/1972.', marginX, y);
  y += 5;
  if (bollo > 0) {
    doc.text('Imposta di bollo da € 2,00 dovuta su importi superiori a € 77,47.', marginX, y);
    y += 6;
  }

  // Spazio firma
  y += 14;
  const signX = pageW - marginX - 32;
  doc.setTextColor(15, 23, 42);
  doc.setFont(font, 'bold');
  doc.setFontSize(9.5);
  doc.text(studioSettings.doctorName || 'Medico Specialista', signX, y, { align: 'center' });
  doc.setFont(font, 'normal');
  doc.setFontSize(8.5);
  if (studioSettings.orderCode) {
    doc.text(studioSettings.orderCode, signX, y + 4.5, { align: 'center' });
  }
  doc.setDrawColor(148, 163, 184);
  doc.line(signX - 24, y + 16, signX + 24, y + 16);

  return doc.output('blob');
}

export function downloadReceiptPdf(entry, studioSettings) {
  const blob = buildReceiptPdfBlob(entry, studioSettings);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = buildReceiptFileName(entry);
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return blob;
}
