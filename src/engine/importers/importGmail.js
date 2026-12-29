import { getStoredClientId } from '../googleDrive.js';

const GMAIL_API = 'https://gmail.googleapis.com/gmail/v1/users/me';
const GMAIL_TOKEN_KEY = 'mariapp_gmail_token';
const GMAIL_EXP_KEY = 'mariapp_gmail_token_exp';
const GMAIL_CONSENT_KEY = 'mariapp_gmail_consented';

const SYSTEM_INSTRUCTION = `Sei un estrattore di prenotazioni mediche da email.
Analizza le email fornite ed estrai SOLO le prenotazioni di visite reali in un array JSON valido:
[
  {
    "date": "YYYY-MM-DD",
    "time": "HH:MM",
    "lastName": "Cognome",
    "firstName": "Nome",
    "sex": "M oppure F",
    "birthDate": "YYYY-MM-DD oppure stringa vuota",
    "phone": "telefono oppure stringa vuota",
    "visitType": "tipo visita",
    "locationName": "sede se indicata oppure stringa vuota"
  }
]
Se nessuna email contiene prenotazioni, restituisci [].`;

function getSavedGmailToken() {
  try {
    const token = localStorage.getItem(GMAIL_TOKEN_KEY);
    const exp = Number(localStorage.getItem(GMAIL_EXP_KEY) || 0);
    if (token && Date.now() < exp) return token;
  } catch {
    // ignore
  }
  return null;
}

function requestGmailReadToken(clientId) {
  const cached = getSavedGmailToken();
  if (cached) return Promise.resolve(cached);

  return new Promise((resolve, reject) => {
    if (!window.google?.accounts?.oauth2 || !clientId) {
      return reject(new Error('Google Client ID non configurato.'));
    }
    const alreadyConsented = localStorage.getItem(GMAIL_CONSENT_KEY) === '1';
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: 'https://www.googleapis.com/auth/gmail.readonly',
      callback: (resp) => {
        if (resp?.access_token) {
          const ttl = Math.max(60, Number(resp.expires_in || 3500) - 120);
          localStorage.setItem(GMAIL_TOKEN_KEY, resp.access_token);
          localStorage.setItem(GMAIL_EXP_KEY, String(Date.now() + ttl * 1000));
          localStorage.setItem(GMAIL_CONSENT_KEY, '1');
          resolve(resp.access_token);
        } else {
          reject(new Error('Accesso Gmail annullato o negato.'));
        }
      },
    });
    client.requestAccessToken({ prompt: alreadyConsented ? '' : 'consent' });
  });
}

export async function importVisitsFromGmail({ query = 'prenotazione OR visita OR Montallegro newer_than:14d', apiKey = '' }) {
  const key = (apiKey || localStorage.getItem('mariapp_gemini_api_key') || '').trim();
  if (!key) {
    throw new Error('Chiave Gemini mancante. Inseriscila nelle Impostazioni Studio.');
  }

  const clientId = getStoredClientId();
  const gmailToken = await requestGmailReadToken(clientId);

  const listRes = await fetch(
    `${GMAIL_API}/messages?maxResults=12&q=${encodeURIComponent(query)}`,
    { headers: { Authorization: `Bearer ${gmailToken}` } }
  );
  if (listRes.status === 401) {
    localStorage.removeItem(GMAIL_TOKEN_KEY);
    localStorage.removeItem(GMAIL_EXP_KEY);
    throw new Error('Sessione Gmail scaduta: clicca di nuovo "Sincronizza da Gmail".');
  }
  if (!listRes.ok) throw new Error(`Errore lettura Gmail (${listRes.status}).`);

  const listData = await listRes.json();
  const messages = listData.messages || [];
  if (!messages.length) return [];

  const snippets = [];
  for (const m of messages) {
    const detailRes = await fetch(
      `${GMAIL_API}/messages/${m.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=Date&metadataHeaders=From`,
      { headers: { Authorization: `Bearer ${gmailToken}` } }
    );
    if (!detailRes.ok) continue;
    const d = await detailRes.json();
    const headers = d.payload?.headers || [];
    const subj = headers.find((h) => h.name === 'Subject')?.value || '';
    const dateHdr = headers.find((h) => h.name === 'Date')?.value || '';
    snippets.push(`Oggetto: ${subj}\nData email: ${dateHdr}\nTesto: ${d.snippet || ''}`);
  }

  const aiRes = await fetch('/api/gemini', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-gemini-api-key': key,
    },
    body: JSON.stringify({
      systemInstruction: SYSTEM_INSTRUCTION,
      prompt: `Estrai le prenotazioni da queste email:\n\n${snippets.join('\n---\n')}`,
      responseMimeType: 'application/json',
    }),
  });

  const aiData = await aiRes.json();
  if (!aiRes.ok) throw new Error(aiData.error || 'Errore estrazione visite da Gmail.');

  const parsed = JSON.parse(aiData.text);
  const list = Array.isArray(parsed) ? parsed : [];
  return list.map((v, idx) => ({
    id: `gmail-${Date.now()}-${idx}`,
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
