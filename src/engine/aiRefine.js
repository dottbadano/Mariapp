const SYSTEM_INSTRUCTION = `Sei un redattore medico italiano specializzato in refertazione urologica ambulatoriale (stile formale, sobrio, scorrevole e preciso).
Regole inderogabili (Documentation-Only / No-SaMD):
1. Migliora esclusivamente la forma italiana, la punteggiatura e la chiarezza clinica dei testi scritti dal medico.
2. NON inventare MAI reperti, valori, esami, diagnosi o terapie non presenti nell'input.
3. NON aggiungere raccomandazioni cliniche autonome.
4. Se un campo in ingresso è vuoto, DEVE rimanere stringa vuota "" in uscita.
5. Restituisci ESCLUSIVAMENTE un JSON valido con le stesse chiavi:
{
  "anamnesiRemota": "",
  "anamnesiUrologica": "",
  "esameObiettivo": "",
  "esamiStrumentali": "",
  "ecografiaFast": "",
  "conclusioni": "",
  "terapia": "",
  "controlli": "",
  "notaSicurezza": ""
}`;

export async function refineReportText(report, apiKey = '') {
  const key = (apiKey || localStorage.getItem('mariapp_gemini_api_key') || '').trim();
  if (!key) {
    throw new Error('Chiave Gemini mancante. Inseriscila e verificala nelle Impostazioni Studio.');
  }

  const payload = {
    anamnesiRemota: report.anamnesiRemota || '',
    anamnesiUrologica: report.anamnesiUrologica || '',
    esameObiettivo: report.esameObiettivo || '',
    esamiStrumentali: report.esamiStrumentali || '',
    ecografiaFast: report.ecografiaFast || '',
    conclusioni: report.conclusioni || '',
    terapia: report.terapia || '',
    controlli: report.controlli || '',
    notaSicurezza: report.notaSicurezza || '',
  };

  const hasAnyText = Object.values(payload).some((v) => v.trim().length > 0);
  if (!hasAnyText) {
    throw new Error('Scrivi almeno una sezione del referto prima di avviare la rifinitura AI.');
  }

  const res = await fetch('/api/gemini', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-gemini-api-key': key,
    },
    body: JSON.stringify({
      systemInstruction: SYSTEM_INSTRUCTION,
      prompt: `Rifinisci in prosa clinica questi campi del referto senza aggiungere nulla di nuovo:\n\n${JSON.stringify(payload, null, 2)}`,
      responseMimeType: 'application/json',
    }),
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Errore nella rifinitura AI.');

  try {
    return JSON.parse(data.text);
  } catch {
    throw new Error('Risposta AI non valida. Riprova.');
  }
}
