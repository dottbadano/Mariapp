import { jsPDF } from 'jspdf';

function pad(n) {
  return String(n).padStart(2, '0');
}

function parseStartEnd(dateStr, timeStr, durationMin = 30) {
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(dateStr || '')
    ? dateStr
    : new Date().toISOString().slice(0, 10);
  const safeTime = /^\d{2}:\d{2}/.test(timeStr || '') ? timeStr.slice(0, 5) : '09:00';
  const [y, m, d] = safeDate.split('-').map(Number);
  const [hh, mm] = safeTime.split(':').map(Number);

  const start = new Date(y, m - 1, d, hh, mm, 0);
  const end = new Date(start.getTime() + Math.max(5, Number(durationMin) || 30) * 60000);
  return { start, end, safeDate, safeTime };
}

function toIcsLocalStamp(dt) {
  return (
    `${dt.getFullYear()}${pad(dt.getMonth() + 1)}${pad(dt.getDate())}` +
    `T${pad(dt.getHours())}${pad(dt.getMinutes())}00`
  );
}

function formatDateLongIt(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr || '')) return dateStr || '-';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const formatted = dt.toLocaleDateString('it-IT', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function formatDateShortIt(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr || '')) return dateStr || '-';
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

function resolveLocationLine(visit, doctorInfo = {}) {
  const name = (visit.locationName || '').trim();
  const list = Array.isArray(doctorInfo.locations) ? doctorInfo.locations : [];
  const found = list.find((l) => l.name === name);
  const address = (visit.locationAddress || found?.address || '').trim();
  return {
    name: name || 'Studio Medico',
    address,
    full: address ? `${name || 'Studio Medico'} — ${address}` : name || 'Studio Medico',
  };
}

export function buildGoogleCalendarUrl(visit, doctorInfo = {}) {
  const { start, end } = parseStartEnd(visit.date, visit.time, visit.durationMin || 30);
  const docName = doctorInfo.doctorName || 'Medico Specialista';
  const loc = resolveLocationLine(visit, doctorInfo);

  const title = `${visit.visitType || 'Visita specialistica'} — ${docName}`;
  const detailsParts = [
    `Medico: ${docName}${doctorInfo.specialty ? ` (${doctorInfo.specialty})` : ''}`,
    `Prestazione: ${visit.visitType || 'Visita specialistica'}`,
    visit.prepNotes ? `Preparazione: ${visit.prepNotes}` : '',
    doctorInfo.phone ? `Contatti studio: ${doctorInfo.phone}` : '',
  ].filter(Boolean);

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${toIcsLocalStamp(start)}/${toIcsLocalStamp(end)}`,
    location: loc.full,
    details: detailsParts.join('\n'),
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function buildAppointmentIcs(visit, doctorInfo = {}) {
  const { start, end } = parseStartEnd(visit.date, visit.time, visit.durationMin || 30);
  const docName = doctorInfo.doctorName || 'Medico Specialista';
  const loc = resolveLocationLine(visit, doctorInfo);
  const summary = `${visit.visitType || 'Visita specialistica'} - ${docName}`;
  const desc = [
    `Medico: ${docName}`,
    `Prestazione: ${visit.visitType || 'Visita specialistica'}`,
    visit.prepNotes ? `Note: ${visit.prepNotes}` : '',
    doctorInfo.phone ? `Tel: ${doctorInfo.phone}` : '',
  ]
    .filter(Boolean)
    .join('\\n');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MariApp//Promemoria Visita//IT',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:mariapp-${visit.id || Date.now()}@mariapp.local`,
    `DTSTAMP:${toIcsLocalStamp(new Date())}`,
    `DTSTART:${toIcsLocalStamp(start)}`,
    `DTEND:${toIcsLocalStamp(end)}`,
    `SUMMARY:${summary}`,
    `LOCATION:${loc.full}`,
    `DESCRIPTION:${desc}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT24H',
    'ACTION:DISPLAY',
    'DESCRIPTION:Promemoria visita medica domani',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return lines.join('\r\n');
}

export function downloadAppointmentIcs(visit, doctorInfo = {}) {
  const ics = buildAppointmentIcs(visit, doctorInfo);
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const last = (visit.lastName || 'Paziente').trim().replace(/\s+/g, '_');
  a.href = url;
  a.download = `Appuntamento_${last}_${visit.date || 'visita'}.ics`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildAppointmentTicketFileName(visit) {
  const last = (visit.lastName || 'Paziente').trim().replace(/\s+/g, '_');
  return `Biglietto_Visita_${last}_${visit.date || 'data'}.pdf`;
}

export function buildAppointmentTicketPdfBlob(visit, doctorInfo = {}) {
  // Formato orizzontale stile biglietto del treno / boarding pass (210 x 98 mm)
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [98, 210] });
  const W = 210;
  const H = 98;
  const splitX = 148;
  const docName = doctorInfo.doctorName || 'Medico Specialista';
  const specialty = doctorInfo.specialty || 'Studio Medico Specialistico';
  const loc = resolveLocationLine(visit, doctorInfo);
  const gcalUrl = buildGoogleCalendarUrl(visit, doctorInfo);
  const patientFull = `${visit.sex === 'F' ? 'Sig.ra' : 'Sig.'} ${(visit.lastName || '').toUpperCase()} ${visit.firstName || ''}`.trim();

  // Sfondo card con bordo arrotondato
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.5);
  doc.roundedRect(3, 3, W - 6, H - 6, 4, 4, 'FD');

  // Banda superiore scura stile biglietto
  doc.setFillColor(15, 23, 42);
  doc.roundedRect(3, 3, W - 6, 20, 4, 4, 'F');
  doc.rect(3, 17, W - 6, 6, 'F');

  // Testo banda sinistra
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(docName, 10, 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(203, 213, 225);
  doc.text(specialty, 10, 17.8);

  // Testo banda destra (matrice biglietto)
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('PROMEMORIA VISITA', splitX + 7, 14.5);

  // Linea tratteggiata verticale stile strappo biglietto del treno
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.35);
  for (let y = 26; y < H - 6; y += 3.5) {
    doc.line(splitX, y, splitX, Math.min(y + 1.8, H - 6));
  }

  // Semicerchi laterali di strappo
  doc.setFillColor(248, 250, 252);
  doc.circle(splitX, 23, 2.2, 'F');
  doc.circle(splitX, H - 3, 2.2, 'F');

  // SEZIONE SINISTRA: Dati principali
  let y = 32;
  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.text('PAZIENTE', 10, y);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.text(patientFull || '-', 10, y + 5.2);

  y += 12.5;
  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.text('PRESTAZIONE', 10, y);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(String(visit.visitType || 'Visita specialistica').slice(0, 62), 10, y + 5);

  y += 12;
  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.text('LUOGO E INDIRIZZO', 10, y);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(loc.name, 10, y + 4.8);
  if (loc.address) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    const addrLines = doc.splitTextToSize(loc.address, splitX - 18);
    doc.text(addrLines.slice(0, 2), 10, y + 9.2);
  }

  // Note preparazione o contatti in basso a sinistra
  const bottomNote = visit.prepNotes
    ? `Note: ${visit.prepNotes}`
    : doctorInfo.phone
    ? `Contatti studio: ${doctorInfo.phone}${doctorInfo.email ? ` · ${doctorInfo.email}` : ''}`
    : 'Si prega di portare eventuali esami precedenti.';
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.6);
  doc.setTextColor(71, 85, 105);
  const noteLines = doc.splitTextToSize(bottomNote, splitX - 18);
  doc.text(noteLines.slice(0, 2), 10, H - 11.5);

  // SEZIONE DESTRA (matrice orario + bottone calendario cliccabile)
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(splitX + 6, 28, W - splitX - 13, 35, 3, 3, 'F');

  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.text('DATA', splitX + 10, 34);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(formatDateShortIt(visit.date), splitX + 10, 40.2);

  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.text('ORARIO', splitX + 10, 47.5);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text((visit.time || '09:00').slice(0, 5), splitX + 10, 56.5);

  if (Number(visit.price) > 0) {
    doc.setTextColor(71, 85, 105);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(
      `Tariffa: € ${Number(visit.price).toFixed(2).replace('.', ',')}`,
      splitX + 10,
      61.5
    );
  }

  // Pulsante cliccabile nel PDF per salvare in Google Calendar
  doc.setFillColor(15, 23, 42);
  doc.roundedRect(splitX + 6, 68, W - splitX - 13, 12, 2.5, 2.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.textWithLink('+ Salva in Calendario', splitX + 12.5, 75.2, { url: gcalUrl });

  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.6);
  doc.text('Clicca sopra per aggiungere', splitX + 11, 85.2);
  doc.text('subito al tuo calendario', splitX + 14, 88.6);

  return doc.output('blob');
}

export function downloadAppointmentTicketPdf(visit, doctorInfo = {}) {
  const blob = buildAppointmentTicketPdfBlob(visit, doctorInfo);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = buildAppointmentTicketFileName(visit);
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return blob;
}

export function buildAppointmentShareText(visit, doctorInfo = {}) {
  const docName = doctorInfo.doctorName || 'Medico Specialista';
  const loc = resolveLocationLine(visit, doctorInfo);
  const gcalUrl = buildGoogleCalendarUrl(visit, doctorInfo);
  const patientName = `${visit.firstName || ''} ${visit.lastName || ''}`.trim();

  return [
    `Gentile ${patientName || 'Paziente'},`,
    `le confermiamo il suo appuntamento:`,
    '',
    `Medico: ${docName}`,
    `Prestazione: ${visit.visitType || 'Visita specialistica'}`,
    `Data: ${formatDateLongIt(visit.date)}`,
    `Orario: ${(visit.time || '').slice(0, 5)}`,
    `Luogo: ${loc.full}`,
    visit.prepNotes ? `Note: ${visit.prepNotes}` : '',
    '',
    `Salva subito nel tuo calendario (1 clic):`,
    gcalUrl,
  ]
    .filter((line, idx, arr) => line !== '' || arr[idx - 1] !== '')
    .join('\n');
}

export function openAppointmentWhatsApp(visit, doctorInfo = {}) {
  const text = buildAppointmentShareText(visit, doctorInfo);
  const digits = String(visit.phone || '').replace(/\D+/g, '');
  const phone = digits.length >= 9 && digits.length <= 10 && !digits.startsWith('39')
    ? `39${digits}`
    : digits;
  const base = phone ? `https://wa.me/${phone}` : 'https://wa.me/';
  window.open(`${base}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
}

export function openAppointmentEmail(visit, doctorInfo = {}) {
  const docName = doctorInfo.doctorName || 'Studio Medico';
  const subject = `Conferma appuntamento ${formatDateShortIt(visit.date)} ore ${(visit.time || '').slice(0, 5)} — ${docName}`;
  const body = buildAppointmentShareText(visit, doctorInfo);
  window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export async function shareTicketFileIfSupported(visit, doctorInfo = {}) {
  const blob = buildAppointmentTicketPdfBlob(visit, doctorInfo);
  const file = new File([blob], buildAppointmentTicketFileName(visit), { type: 'application/pdf' });
  const text = buildAppointmentShareText(visit, doctorInfo);

  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    await navigator.share({
      title: `Promemoria visita — ${doctorInfo.doctorName || 'MariApp'}`,
      text,
      files: [file],
    });
    return true;
  }
  downloadAppointmentTicketPdf(visit, doctorInfo);
  return false;
}
