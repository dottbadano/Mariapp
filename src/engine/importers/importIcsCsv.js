function normalizeDate(raw) {
  const s = (raw || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const it = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (it) {
    return `${it[3]}-${it[2].padStart(2, '0')}-${it[1].padStart(2, '0')}`;
  }
  const ics = s.match(/^(\d{4})(\d{2})(\d{2})/);
  if (ics) return `${ics[1]}-${ics[2]}-${ics[3]}`;
  return new Date().toISOString().slice(0, 10);
}

function normalizeTime(raw) {
  const s = (raw || '').trim();
  const hm = s.match(/(\d{1,2})[:.](\d{2})/);
  if (hm) return `${hm[1].padStart(2, '0')}:${hm[2]}`;
  const ics = s.match(/T(\d{2})(\d{2})/);
  if (ics) return `${ics[1]}:${ics[2]}`;
  return '09:00';
}

function splitName(fullName) {
  const parts = (fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return { lastName: parts[0] || 'Paziente', firstName: '' };
  return { lastName: parts[0], firstName: parts.slice(1).join(' ') };
}

export function parseIcsText(text) {
  const blocks = String(text || '').split('BEGIN:VEVENT').slice(1);
  return blocks.map((block, idx) => {
    const get = (key) => {
      const m = block.match(new RegExp(`${key}[^:]*:([^\r\n]+)`));
      return m ? m[1].trim() : '';
    };
    const dtStart = get('DTSTART');
    const summary = get('SUMMARY') || 'Visita specialistica';
    const location = get('LOCATION');
    const { lastName, firstName } = splitName(summary);

    return {
      id: `ics-${Date.now()}-${idx}`,
      date: normalizeDate(dtStart),
      time: normalizeTime(dtStart),
      lastName,
      firstName,
      sex: 'M',
      birthDate: '',
      phone: '',
      visitType: 'Visita urologica',
      locationName: location,
    };
  });
}

export function parseCsvText(text) {
  const lines = String(text || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const sep = lines[0].includes(';') ? ';' : ',';
  const headers = lines[0].split(sep).map((h) => h.replace(/^"|"$/g, '').trim().toLowerCase());

  const findIdx = (keys) => headers.findIndex((h) => keys.some((k) => h.includes(k)));
  const iDate = findIdx(['data', 'date']);
  const iTime = findIdx(['ora', 'time']);
  const iLast = findIdx(['cognome', 'paziente', 'nome', 'patient']);
  const iFirst = findIdx(['nome']);
  const iPhone = findIdx(['tel', 'cell', 'phone']);
  const iType = findIdx(['prestazione', 'tipo', 'visita', 'motivo']);
  const iLoc = findIdx(['sede', 'luogo', 'ambulatorio', 'location']);

  return lines.slice(1).map((line, idx) => {
    const cols = line.split(sep).map((c) => c.replace(/^"|"$/g, '').trim());
    let lastName = iLast >= 0 ? cols[iLast] || '' : '';
    let firstName = iFirst >= 0 && iFirst !== iLast ? cols[iFirst] || '' : '';
    if (!firstName && lastName.includes(' ')) {
      const split = splitName(lastName);
      lastName = split.lastName;
      firstName = split.firstName;
    }

    return {
      id: `csv-${Date.now()}-${idx}`,
      date: normalizeDate(iDate >= 0 ? cols[iDate] : ''),
      time: normalizeTime(iTime >= 0 ? cols[iTime] : ''),
      lastName: lastName || 'Paziente',
      firstName,
      sex: 'M',
      birthDate: '',
      phone: iPhone >= 0 ? cols[iPhone] || '' : '',
      visitType: iType >= 0 ? cols[iType] || 'Visita urologica' : 'Visita urologica',
      locationName: iLoc >= 0 ? cols[iLoc] || '' : '',
    };
  });
}

export async function parseAgendaFile(file) {
  const text = await file.text();
  const lower = (file.name || '').toLowerCase();
  if (lower.endsWith('.ics')) return parseIcsText(text);
  return parseCsvText(text);
}
