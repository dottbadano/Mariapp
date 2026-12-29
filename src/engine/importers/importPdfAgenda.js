const SYSTEM_INSTRUCTION = `Sei un estrattore di liste appuntamenti ambulatoriali.
Analizza il PDF allegato e restituisci ESCLUSIVAMENTE un array JSON valido di oggetti con queste chiavi esatte:
[
  {
    "date": "YYYY-MM-DD",
    "time": "HH:MM",
    "lastName": "Cognome",
    "firstName": "Nome",
    "sex": "M oppure F",
    "birthDate": "YYYY-MM-DD oppure stringa vuota",
    "phone": "telefono oppure stringa vuota",
    "visitType": "es. Prima visita urologica",
    "locationName": "sede se indicata oppure stringa vuota"
  }
]
Non inventare pazienti. Se un dato non è presente, lascia stringa vuota "".`;

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || '').split(',')[1] || '');
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export async function importVisitsFromPdf(file, apiKey = '') {
  const key = (apiKey || localStorage.getItem('mariapp_gemini_api_key') || '').trim();
  if (!key) {
    throw new Error('Chiave Gemini mancante. Inseriscila nelle Impostazioni Studio.');
  }

  const base64 = await fileToBase64(file);
  const res = await fetch('/api/gemini', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-gemini-api-key': key,
    },
    body: JSON.stringify({
      systemInstruction: SYSTEM_INSTRUCTION,
      parts: [
        { text: 'Estrai tutti gli appuntamenti presenti in questo PDF in formato JSON.' },
        { inlineData: { mimeType: 'application/pdf', data: base64 } },
      ],
      responseMimeType: 'application/json',
    }),
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Errore lettura PDF agenda.');

  const parsed = JSON.parse(data.text);
  const list = Array.isArray(parsed) ? parsed : [];
  return list.map((v, idx) => ({
    id: `pdf-${Date.now()}-${idx}`,
    date: v.date || new Date().toISOString().slice(0, 10),
    time: v.time || '09:00',
    lastName: v.lastName || 'Paziente',
    firstName: v.firstName || '',
    sex: v.sex === 'F' ? 'F' : 'M',
    birthDate: v.birthDate || '',
    phone: v.phone || '',
    visitType: v.visitType || 'Visita urologica',
    locationName: v.locationName || '',
  }));
}
