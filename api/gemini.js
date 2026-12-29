const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const MODEL_TIMEOUT_MS = 9000;
const MAX_ATTEMPTS = 3;

const EXCLUDED_KEYWORDS = [
  'embedding',
  'aqa',
  'imagen',
  'veo',
  'tts',
  'audio',
  'image',
  'video',
  'live',
  'transcribe',
  'robotics',
  'computer-use',
  'gemma',
];

function scoreModel(name) {
  const n = name.toLowerCase();
  if (!n.includes('gemini')) return -1;
  if (EXCLUDED_KEYWORDS.some((kw) => n.includes(kw))) return -1;

  let score = 0;
  if (n.includes('flash-lite')) score += 400;
  else if (n.includes('flash')) score += 300;
  else if (n.includes('pro')) score += 100;

  if (n.includes('latest')) score += 60;
  if (!n.includes('preview') && !n.includes('exp')) score += 40;

  const verMatch = n.match(/gemini-(\d+)(?:\.(\d+))?/);
  if (verMatch) {
    const major = Number(verMatch[1] || 0);
    const minor = Number(verMatch[2] || 0);
    score += major * 20 + minor * 2;
  }
  return score;
}

async function fetchWithTimeout(url, options = {}, timeoutMs = MODEL_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function discoverModels(apiKey) {
  const res = await fetchWithTimeout(`${GEMINI_BASE}/models?key=${encodeURIComponent(apiKey)}`, {}, 5000);
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Discovery modelli fallita (${res.status}): ${errText.slice(0, 160)}`);
  }
  const data = await res.json();
  const list = Array.isArray(data.models) ? data.models : [];

  return list
    .filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
    .map((m) => ({
      id: (m.name || '').replace(/^models\//, ''),
      score: scoreModel(m.name || ''),
    }))
    .filter((m) => m.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((m) => m.id);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Metodo non consentito. Usa POST.' });
  }

  const apiKey = (req.headers['x-gemini-api-key'] || '').toString().trim();
  if (!apiKey) {
    return res.status(401).json({ error: 'Chiave API Gemini mancante nell’header x-gemini-api-key.' });
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const { action, systemInstruction, prompt, parts, responseMimeType } = body;

  try {
    const candidates = await discoverModels(apiKey);
    if (!candidates.length) {
      return res.status(503).json({ error: 'Nessun modello Gemini compatibile disponibile per questa chiave.' });
    }

    if (action === 'verify') {
      return res.status(200).json({ ok: true, modelsFound: candidates.length, primaryModel: candidates[0] });
    }

    const userParts = Array.isArray(parts) && parts.length > 0
      ? parts
      : [{ text: String(prompt || '') }];

    const payload = {
      contents: [{ role: 'user', parts: userParts }],
      generationConfig: {
        temperature: 0.2,
        ...(responseMimeType ? { responseMimeType } : {}),
      },
      ...(systemInstruction
        ? { systemInstruction: { parts: [{ text: String(systemInstruction) }] } }
        : {}),
    };

    const attempts = candidates.slice(0, MAX_ATTEMPTS);
    let lastError = 'Errore sconosciuto';

    for (const modelId of attempts) {
      try {
        const url = `${GEMINI_BASE}/models/${encodeURIComponent(modelId)}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const upstream = await fetchWithTimeout(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        if (upstream.ok) {
          const json = await upstream.json();
          const text = json?.candidates?.[0]?.content?.parts
            ?.map((p) => p.text || '')
            .join('')
            .trim() || '';
          return res.status(200).json({ ok: true, model: modelId, text });
        }

        const errBody = await upstream.text().catch(() => '');
        const retryable = [400, 404, 429, 500, 503].includes(upstream.status);
        lastError = `${modelId} -> HTTP ${upstream.status}: ${errBody.slice(0, 180)}`;
        if (!retryable) {
          return res.status(upstream.status).json({ error: lastError });
        }
      } catch (err) {
        lastError = `${modelId} -> ${err.name === 'AbortError' ? 'Timeout' : err.message}`;
      }
    }

    return res.status(503).json({ error: `Tutti i modelli hanno fallito. Ultimo errore: ${lastError}` });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Errore interno del proxy Gemini.' });
  }
}
