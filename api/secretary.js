import crypto from 'crypto';

const ROOT_FOLDER_NAME = 'MariApp Archivio Referti';
const AGENDA_FILE_NAME = 'agenda_condivisa.json';
const SETTINGS_FILE_NAME = 'studio_settings.json';
const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';
const UNLIMITED_EMAILS = ['dott.badano@gmail.com'];

function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !key) {
    throw new Error('Variabili Supabase non configurate su Vercel.');
  }
  return { url, key };
}

function getGoogleOAuthConfig() {
  const clientId = (process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || '').trim();
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
  if (!clientId || !clientSecret) {
    throw new Error('Aggiungi GOOGLE_CLIENT_SECRET nelle Environment Variables di Vercel.');
  }
  return { clientId, clientSecret };
}

async function sbFetch(path, options = {}) {
  const { url, key } = getSupabaseConfig();
  const authHeaders = key.startsWith('sb_secret_')
    ? { apikey: key }
    : { apikey: key, Authorization: `Bearer ${key}` };

  const res = await fetch(`${url}/rest/v1/${path}`, {
    ...options,
    headers: {
      ...authHeaders,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const msg = typeof data === 'object' && data?.message ? data.message : String(data || res.status);
    throw new Error(`Supabase (${res.status}): ${msg}`);
  }
  return data;
}

async function verifyDoctorGoogleToken(authHeader) {
  const token = String(authHeader || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) throw new Error('Token Google medico mancante.');
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Sessione Google scaduta.');
  const info = await res.json();
  const email = String(info.email || '').trim().toLowerCase();
  if (!email) throw new Error('Email medico non disponibile.');
  return { email, name: info.name || '' };
}

function signSecretaryToken(payload) {
  const { key } = getSupabaseConfig();
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', key).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySecretaryToken(authHeader) {
  const token = String(authHeader || '').replace(/^Bearer\s+/i, '').trim();
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) throw new Error('Sessione segreteria non valida.');
  const { key } = getSupabaseConfig();
  const expected = crypto.createHmac('sha256', key).update(encoded).digest('base64url');
  if (sig !== expected) throw new Error('Firma sessione non valida.');
  const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
  if (!payload.exp || Date.now() > payload.exp) {
    throw new Error('Sessione segreteria scaduta. Effettua nuovamente l’accesso.');
  }
  return payload;
}

function generateAccessCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  const bytes = crypto.randomBytes(8);
  for (let i = 0; i < 8; i += 1) {
    out += chars[bytes[i] % chars.length];
    if (i === 3) out += '-';
  }
  return out;
}

async function exchangeAuthCode(code) {
  const { clientId, clientSecret } = getGoogleOAuthConfig();
  const params = new URLSearchParams({
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: 'postmessage',
    grant_type: 'authorization_code',
  });
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error_description || data.error || 'Scambio codice delega fallito.');
  }
  return data;
}

async function getDoctorDriveAccessToken(refreshToken) {
  const { clientId, clientSecret } = getGoogleOAuthConfig();
  const params = new URLSearchParams({
    refresh_token: refreshToken,
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: 'refresh_token',
  });
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
  });
  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(
      'Delega Drive del medico scaduta o revocata. Chiedi al medico di cliccare "Rinnova Delega Drive" nelle Impostazioni.'
    );
  }
  return data.access_token;
}

async function driveJsonFetch(url, accessToken, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`Google Drive (${res.status}): ${txt.slice(0, 140)}`);
  }
  return res;
}

async function ensureRootFolder(accessToken) {
  const q = `name='${ROOT_FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
  const res = await driveJsonFetch(
    `${DRIVE_API}/files?q=${encodeURIComponent(q)}&fields=files(id,name)`,
    accessToken
  );
  const data = await res.json();
  if (data.files?.length) return data.files[0].id;

  const createRes = await driveJsonFetch(`${DRIVE_API}/files`, accessToken, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: ROOT_FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder',
    }),
  });
  const created = await createRes.json();
  return created.id;
}

async function readDoctorAgenda(accessToken) {
  const rootId = await ensureRootFolder(accessToken);
  const q = `name='${AGENDA_FILE_NAME}' and '${rootId}' in parents and trashed=false`;
  const res = await driveJsonFetch(
    `${DRIVE_API}/files?q=${encodeURIComponent(q)}&fields=files(id,name)`,
    accessToken
  );
  const data = await res.json();
  const fileId = data.files?.[0]?.id || null;
  if (!fileId) return { rootId, fileId: null, visits: [] };

  const fileRes = await driveJsonFetch(`${DRIVE_API}/files/${fileId}?alt=media`, accessToken);
  const json = await fileRes.json().catch(() => ({ visits: [] }));
  return { rootId, fileId, visits: Array.isArray(json.visits) ? json.visits : [] };
}

// Legge solo i dati pubblici di studio e tariffario (mai chiavi API o dati privati)
async function readDoctorPublicStudioInfo(accessToken, rootId) {
  try {
    const q = `name='${SETTINGS_FILE_NAME}' and '${rootId}' in parents and trashed=false`;
    const res = await driveJsonFetch(
      `${DRIVE_API}/files?q=${encodeURIComponent(q)}&fields=files(id,name)`,
      accessToken
    );
    const data = await res.json();
    const fileId = data.files?.[0]?.id || null;
    if (!fileId) return null;

    const fileRes = await driveJsonFetch(`${DRIVE_API}/files/${fileId}?alt=media`, accessToken);
    const s = await fileRes.json().catch(() => null);
    if (!s || typeof s !== 'object') return null;

    return {
      doctorName: s.doctorName || '',
      specialty: s.specialty || '',
      phone: s.phone || '',
      email: s.email || '',
      locations: Array.isArray(s.locations) ? s.locations : [],
      services: Array.isArray(s.services) ? s.services : [],
    };
  } catch {
    return null;
  }
}

async function writeDoctorAgenda(accessToken, rootId, fileId, visits) {
  const content = JSON.stringify(
    { updatedAt: new Date().toISOString(), visits },
    null,
    2
  );

  if (fileId) {
    await driveJsonFetch(`${UPLOAD_API}/files/${fileId}?uploadType=media`, accessToken, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: content,
    });
    return fileId;
  }

  const boundary = 'mariapp_sec_boundary';
  const metadata = JSON.stringify({ name: AGENDA_FILE_NAME, parents: [rootId] });
  const body =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n` +
    `--${boundary}\r\nContent-Type: application/json\r\n\r\n${content}\r\n--${boundary}--`;

  const res = await driveJsonFetch(`${UPLOAD_API}/files?uploadType=multipart`, accessToken, {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body,
  });
  const created = await res.json();
  return created.id;
}

export default async function handler(req, res) {
  try {
    const action = String(req.query?.action || '').trim();
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});

    // 1. Login Segreteria (qualsiasi email + email medico + codice)
    if (req.method === 'POST' && action === 'login') {
      const secretaryEmail = String(body.secretaryEmail || '').trim().toLowerCase();
      const doctorEmail = String(body.doctorEmail || '').trim().toLowerCase();
      const accessCode = String(body.accessCode || '').trim().toUpperCase();

      if (!secretaryEmail || !doctorEmail || !accessCode) {
        return res.status(400).json({ error: 'Compila email segreteria, email del medico e codice di accesso.' });
      }

      const rows = await sbFetch(
        `mariapp_secretaries?doctor_email=eq.${encodeURIComponent(doctorEmail)}&secretary_email=eq.${encodeURIComponent(secretaryEmail)}&active=eq.true&select=*`
      );
      const sec = Array.isArray(rows) ? rows[0] : null;
      if (!sec || sec.access_code.toUpperCase() !== accessCode) {
        return res.status(401).json({ error: 'Credenziali segreteria non valide o accesso revocato.' });
      }

      const delRows = await sbFetch(
        `mariapp_drive_delegations?doctor_email=eq.${encodeURIComponent(doctorEmail)}&select=doctor_name,locations_json,updated_at`
      );
      const del = Array.isArray(delRows) ? delRows[0] : null;
      if (!del) {
        return res.status(400).json({
          error: 'Il medico non ha ancora attivato la Delega Drive nelle sue Impostazioni Studio.',
        });
      }

      const token = signSecretaryToken({
        secId: sec.id,
        secretaryEmail,
        doctorEmail,
        locationName: sec.location_name || '',
        exp: Date.now() + 12 * 60 * 60 * 1000,
      });

      return res.status(200).json({
        token,
        secretaryEmail,
        doctorEmail,
        doctorName: del.doctor_name || doctorEmail,
        locationName: sec.location_name || '',
        locations: Array.isArray(del.locations_json) ? del.locations_json : [],
      });
    }

    // 2. Lettura / Scrittura Agenda Segreteria (direttamente sul Google Drive del medico)
    if (action === 'agenda') {
      const session = verifySecretaryToken(req.headers.authorization);

      // Controllo revoca istantanea
      const secRows = await sbFetch(
        `mariapp_secretaries?id=eq.${encodeURIComponent(session.secId)}&active=eq.true&select=*`
      );
      const sec = Array.isArray(secRows) ? secRows[0] : null;
      if (!sec) {
        return res.status(401).json({ error: 'Accesso segreteria revocato dal medico.' });
      }

      const delRows = await sbFetch(
        `mariapp_drive_delegations?doctor_email=eq.${encodeURIComponent(session.doctorEmail)}&select=*`
      );
      const del = Array.isArray(delRows) ? delRows[0] : null;
      if (!del?.refresh_token) {
        return res.status(400).json({ error: 'Delega Drive del medico non attiva.' });
      }

      const driveAccessToken = await getDoctorDriveAccessToken(del.refresh_token);
      const { rootId, fileId, visits } = await readDoctorAgenda(driveAccessToken);
      const assignedLoc = sec.location_name || '';

      if (req.method === 'GET') {
        const publicStudio = await readDoctorPublicStudioInfo(driveAccessToken, rootId);
        const visible = assignedLoc
          ? visits.filter((v) => v.locationName === assignedLoc)
          : visits;

        const mergedLocations =
          publicStudio?.locations?.length
            ? publicStudio.locations
            : Array.isArray(del.locations_json)
            ? del.locations_json
            : [];

        return res.status(200).json({
          visits: visible,
          locationName: assignedLoc,
          locations: mergedLocations,
          services: publicStudio?.services || [],
          doctorInfo: {
            doctorName: publicStudio?.doctorName || del.doctor_name || session.doctorEmail,
            specialty: publicStudio?.specialty || '',
            phone: publicStudio?.phone || '',
            email: publicStudio?.email || session.doctorEmail,
            locations: mergedLocations,
          },
        });
      }

      if (req.method === 'POST') {
        const incoming = Array.isArray(body.visits) ? body.visits : [];
        let mergedVisits;
        if (assignedLoc) {
          const otherLocations = visits.filter((v) => v.locationName !== assignedLoc);
          const ownFixed = incoming.map((v) => ({ ...v, locationName: assignedLoc }));
          mergedVisits = [...otherLocations, ...ownFixed];
        } else {
          mergedVisits = incoming;
        }

        await writeDoctorAgenda(driveAccessToken, rootId, fileId, mergedVisits);
        return res.status(200).json({ ok: true });
      }

      return res.status(405).json({ error: 'Metodo non consentito.' });
    }

    // 3. Azioni riservate al Medico autenticato con Google
    const doctor = await verifyDoctorGoogleToken(req.headers.authorization);

    if (req.method === 'GET' && action === 'doctor-status') {
      const [delRows, secRows] = await Promise.all([
        sbFetch(`mariapp_drive_delegations?doctor_email=eq.${encodeURIComponent(doctor.email)}&select=doctor_email,doctor_name,updated_at`),
        sbFetch(`mariapp_secretaries?doctor_email=eq.${encodeURIComponent(doctor.email)}&select=*&order=created_at.desc`),
      ]);
      const del = Array.isArray(delRows) ? delRows[0] : null;
      return res.status(200).json({
        delegationActive: Boolean(del),
        delegationUpdatedAt: del?.updated_at || null,
        secretaries: Array.isArray(secRows) ? secRows : [],
      });
    }

    if (req.method === 'POST' && action === 'delegate') {
      const code = String(body.code || '').trim();
      if (!code) return res.status(400).json({ error: 'Codice autorizzazione Google mancante.' });

      const tokens = await exchangeAuthCode(code);
      if (!tokens.refresh_token) {
        throw new Error(
          'Google non ha restituito il refresh token. Riprova concedendo nuovamente il consenso.'
        );
      }

      await sbFetch('mariapp_drive_delegations?on_conflict=doctor_email', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({
          doctor_email: doctor.email,
          doctor_name: String(body.doctorName || doctor.name || doctor.email).trim(),
          refresh_token: tokens.refresh_token,
          locations_json: Array.isArray(body.locations) ? body.locations : [],
          updated_at: new Date().toISOString(),
        }),
      });

      return res.status(200).json({ ok: true });
    }

    if (req.method === 'POST' && action === 'sync-locations') {
      await sbFetch(
        `mariapp_drive_delegations?doctor_email=eq.${encodeURIComponent(doctor.email)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            doctor_name: String(body.doctorName || doctor.name || doctor.email).trim(),
            locations_json: Array.isArray(body.locations) ? body.locations : [],
            updated_at: new Date().toISOString(),
          }),
        }
      );
      return res.status(200).json({ ok: true });
    }

    if (req.method === 'POST' && action === 'add-secretary') {
      const secEmail = String(body.secretaryEmail || '').trim().toLowerCase();
      if (!secEmail || !secEmail.includes('@')) {
        return res.status(400).json({ error: 'Inserisci un indirizzo email valido (qualsiasi provider).' });
      }

      const existing = await sbFetch(
        `mariapp_secretaries?doctor_email=eq.${encodeURIComponent(doctor.email)}&select=id,secretary_email`
      );
      const isUnlimited = UNLIMITED_EMAILS.includes(doctor.email);
      const alreadyExists = (existing || []).some((r) => r.secretary_email === secEmail);
      if (!isUnlimited && !alreadyExists && (existing || []).length >= 1) {
        return res.status(403).json({
          error: 'Limite di 1 segreteria raggiunto per questo account. Rimuovi quella attuale per sostituirla.',
        });
      }

      const accessCode = generateAccessCode();
      const saved = await sbFetch('mariapp_secretaries?on_conflict=doctor_email,secretary_email', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
        body: JSON.stringify({
          doctor_email: doctor.email,
          secretary_email: secEmail,
          access_code: accessCode,
          location_name: String(body.locationName || '').trim(),
          active: true,
        }),
      });

      return res.status(200).json({
        ok: true,
        secretary: Array.isArray(saved) ? saved[0] : saved,
      });
    }

    if (req.method === 'DELETE' && action === 'remove-secretary') {
      const id = String(req.query?.id || body.id || '').trim();
      if (!id) return res.status(400).json({ error: 'ID segreteria mancante.' });
      await sbFetch(
        `mariapp_secretaries?id=eq.${encodeURIComponent(id)}&doctor_email=eq.${encodeURIComponent(doctor.email)}`,
        { method: 'DELETE' }
      );
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'Azione o metodo non supportato.' });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Errore gestione segreteria.' });
  }
}
