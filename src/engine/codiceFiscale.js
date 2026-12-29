const MONTH_MAP = {
  A: '01',
  B: '02',
  C: '03',
  D: '04',
  E: '05',
  H: '06',
  L: '07',
  M: '08',
  P: '09',
  R: '10',
  S: '11',
  T: '12',
};

const OMOCODIA_MAP = {
  L: '0',
  M: '1',
  N: '2',
  P: '3',
  Q: '4',
  R: '5',
  S: '6',
  T: '7',
  U: '8',
  V: '9',
};

function decodeDigit(ch) {
  if (/\d/.test(ch)) return ch;
  return OMOCODIA_MAP[ch] ?? ch;
}

export function decodeCodiceFiscale(rawCf = '') {
  const cf = String(rawCf || '').replace(/\s+/g, '').toUpperCase();
  if (cf.length !== 16) return null;

  const yyStr = decodeDigit(cf[6]) + decodeDigit(cf[7]);
  const monthCode = cf[8];
  const ddStr = decodeDigit(cf[9]) + decodeDigit(cf[10]);

  const month = MONTH_MAP[monthCode];
  const yy = Number(yyStr);
  const ddRaw = Number(ddStr);
  if (!month || Number.isNaN(yy) || Number.isNaN(ddRaw)) return null;

  const isFemale = ddRaw > 40;
  const day = isFemale ? ddRaw - 40 : ddRaw;
  if (day < 1 || day > 31) return null;

  const currentYear2 = new Date().getFullYear() % 100;
  const fullYear = yy <= currentYear2 ? 2000 + yy : 1900 + yy;
  const birthDate = `${fullYear}-${month}-${String(day).padStart(2, '0')}`;

  return {
    fiscalCode: cf,
    birthDate,
    sex: isFemale ? 'F' : 'M',
  };
}

function compressCardImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const maxDim = 1200;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);

      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      resolve(dataUrl.split(',')[1] || '');
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

const SYSTEM_INSTRUCTION = `Sei un lettore OCR di Tessere Sanitarie e Codici Fiscali italiani.
Leggi l'immagine fornita ed estrai ESCLUSIVAMENTE un oggetto JSON valido con queste chiavi esatte:
{
  "lastName": "Cognome (es. Rossi)",
  "firstName": "Nome (es. Mario)",
  "fiscalCode": "16 caratteri maiuscoli senza spazi oppure stringa vuota",
  "birthDate": "YYYY-MM-DD oppure stringa vuota",
  "sex": "M oppure F"
}
Non inventare alcun dato: se un campo non è leggibile lascialo stringa vuota "".`;

export async function scanHealthCardImage(file, apiKey = '') {
  const key = (apiKey || localStorage.getItem('mariapp_gemini_api_key') || '').trim();
  if (!key) {
    throw new Error('Chiave Gemini mancante. Inseriscila nelle Impostazioni Studio.');
  }

  const base64 = await compressCardImage(file);
  const res = await fetch('/api/gemini', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-gemini-api-key': key,
    },
    body: JSON.stringify({
      systemInstruction: SYSTEM_INSTRUCTION,
      parts: [
        { text: 'Estrai Cognome, Nome, Codice Fiscale, Data di nascita e Sesso dalla Tessera Sanitaria.' },
        { inlineData: { mimeType: 'image/jpeg', data: base64 } },
      ],
      responseMimeType: 'application/json',
    }),
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Errore lettura Tessera Sanitaria.');

  const parsed = JSON.parse(data.text);
  const cfClean = String(parsed.fiscalCode || '').replace(/\s+/g, '').toUpperCase();
  const decoded = decodeCodiceFiscale(cfClean);

  return {
    lastName: String(parsed.lastName || '').trim(),
    firstName: String(parsed.firstName || '').trim(),
    fiscalCode: cfClean,
    birthDate: parsed.birthDate || decoded?.birthDate || '',
    sex: parsed.sex === 'F' || decoded?.sex === 'F' ? 'F' : 'M',
  };
}
