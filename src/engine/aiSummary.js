const SYSTEM_INSTRUCTION = `Sei un assistente di documentazione clinica per un medico urologo (uso interno a schermo, NON referto finale).
Regole rigorose (No-SaMD):
- Estrai SOLO fatti presenti nei documenti forniti. NON fare diagnosi, NON suggerire terapie o esami, NON inventare dati.
- Restituisci ESCLUSIVAMENTE un oggetto JSON valido con questa struttura esatta:
{
  "alerts": ["es. Terapia anticoagulante in atto", "Allergia documentata a ..."],
  "storiaClinica": ["AAAA - evento sintetico"],
  "farmaci": [{ "name": "Farmaco e dosaggio", "schedule": "Orario se indicato" }],
  "psa": [{ "date": "MM/AAAA o AAAA", "value": "valore numerico" }],
  "prostata": { "ll": "", "ap": "", "cc": "", "directVolume": "", "source": "eco" },
  "esamiChiave": ["es. RMN prostata 03/2025: PI-RADS 3..."]
}
Se un campo non è presente nei documenti, lascialo come array vuoto [] o stringa vuota "".`;

export async function generateDocumentSummary({ text = '', imageParts = [], apiKey = '' }) {
  const key = (apiKey || localStorage.getItem('mariapp_gemini_api_key') || '').trim();
  if (!key) {
    throw new Error('Chiave Gemini mancante. Inseriscila e verificala nelle Impostazioni Studio.');
  }

  const parts = [];
  if (text.trim()) {
    parts.push({ text: `Documenti clinici da sintetizzare in modo schematico:\n\n${text.trim()}` });
  } else {
    parts.push({ text: 'Analizza le immagini cliniche allegate ed estrai i dati richiesti in JSON.' });
  }
  for (const img of imageParts) {
    parts.push(img);
  }

  const res = await fetch('/api/gemini', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-gemini-api-key': key,
    },
    body: JSON.stringify({
      systemInstruction: SYSTEM_INSTRUCTION,
      parts,
      responseMimeType: 'application/json',
    }),
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Errore nella Sintesi AI.');

  try {
    return JSON.parse(data.text);
  } catch {
    throw new Error('Risposta AI non leggibile come JSON. Riprova.');
  }
}
