const OWNER_EMAIL = 'dott.badano@gmail.com';

async function verifyGoogleUser(authHeader) {
  const token = String(authHeader || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) throw new Error('Token Google mancante.');

  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Sessione Google non valida o scaduta.');

  const info = await res.json();
  const email = String(info.email || '').trim().toLowerCase();
  if (!email) throw new Error('Email account Google non disponibile.');

  return { email, name: info.name || '' };
}

function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !key) {
    throw new Error('Variabili SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY non configurate su Vercel.');
  }
  if (key.startsWith('sb_publishable_')) {
    throw new Error(
      'In SUPABASE_SERVICE_ROLE_KEY hai incollato la chiave Publishable (sb_publishable_...). Sostituiscila con la Secret key (sb_secret_... oppure service_role).'
    );
  }
  return { url, key };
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
    throw new Error(`Errore Supabase (${res.status}): ${msg}`);
  }
  return data;
}

function evaluateLicense(email, row) {
  if (email === OWNER_EMAIL) {
    return {
      allowed: true,
      role: 'owner',
      email,
      fullName: row?.full_name || 'Dott. Gian Maria Badano',
      status: 'active',
      expiresAt: null,
      daysLeft: null,
      proBilling: true,
      reason: 'ok',
    };
  }

  if (!row) {
    return { allowed: false, role: 'guest', email, proBilling: false, reason: 'not_found' };
  }

  const proBilling = Boolean(row.pro_billing);

  if (row.status !== 'active') {
    return {
      allowed: false,
      role: row.role || 'doctor',
      email,
      fullName: row.full_name || '',
      expiresAt: row.expires_at || null,
      proBilling,
      reason: 'suspended',
    };
  }

  if (row.expires_at) {
    const todayStr = new Date().toISOString().slice(0, 10);
    if (row.expires_at < todayStr) {
      return {
        allowed: false,
        role: row.role || 'doctor',
        email,
        fullName: row.full_name || '',
        expiresAt: row.expires_at,
        daysLeft: 0,
        proBilling,
        reason: 'expired',
      };
    }
    const diffMs = new Date(`${row.expires_at}T23:59:59Z`).getTime() - Date.now();
    const daysLeft = Math.max(0, Math.ceil(diffMs / 86400000));
    return {
      allowed: true,
      role: row.role || 'doctor',
      email,
      fullName: row.full_name || '',
      status: 'active',
      expiresAt: row.expires_at,
      daysLeft,
      proBilling,
      reason: 'ok',
    };
  }

  return {
    allowed: true,
    role: row.role || 'doctor',
    email,
    fullName: row.full_name || '',
    status: 'active',
    expiresAt: null,
    daysLeft: null,
    proBilling,
    reason: 'ok',
  };
}

export default async function handler(req, res) {
  try {
    const user = await verifyGoogleUser(req.headers.authorization);
    const isOwner = user.email === OWNER_EMAIL;
    const action = req.query?.action || 'me';

    if (req.method === 'GET' && action === 'me') {
      const rows = await sbFetch(
        `mariapp_licenses?email=eq.${encodeURIComponent(user.email)}&select=*`
      );
      const lic = evaluateLicense(user.email, Array.isArray(rows) ? rows[0] : null);
      return res.status(200).json(lic);
    }

    if (!isOwner) {
      return res.status(403).json({ error: 'Operazione riservata al proprietario della piattaforma.' });
    }

    if (req.method === 'GET' && action === 'list') {
      const rows = await sbFetch('mariapp_licenses?select=*&order=created_at.desc');
      return res.status(200).json({ licenses: Array.isArray(rows) ? rows : [] });
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});

    if (req.method === 'POST') {
      const email = String(body.email || '').trim().toLowerCase();
      if (!email || !email.includes('@')) {
        return res.status(400).json({ error: 'Inserisci un indirizzo email Gmail valido.' });
      }
      const payload = {
        email,
        full_name: String(body.fullName || '').trim(),
        role: email === OWNER_EMAIL ? 'owner' : 'doctor',
        status: body.status === 'suspended' ? 'suspended' : 'active',
        expires_at: body.expiresAt ? String(body.expiresAt).slice(0, 10) : null,
        pro_billing: email === OWNER_EMAIL ? true : Boolean(body.proBilling),
        notes: String(body.notes || '').trim(),
      };
      const saved = await sbFetch('mariapp_licenses?on_conflict=email', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
        body: JSON.stringify(payload),
      });
      return res.status(200).json({ ok: true, license: Array.isArray(saved) ? saved[0] : saved });
    }

    if (req.method === 'PATCH') {
      const id = String(body.id || '').trim();
      if (!id) return res.status(400).json({ error: 'ID licenza mancante.' });
      const patch = {};
      if (body.status !== undefined) patch.status = body.status;
      if (body.expiresAt !== undefined) patch.expires_at = body.expiresAt || null;
      if (body.proBilling !== undefined) patch.pro_billing = Boolean(body.proBilling);
      if (body.fullName !== undefined) patch.full_name = String(body.fullName).trim();
      if (body.notes !== undefined) patch.notes = String(body.notes).trim();

      const updated = await sbFetch(`mariapp_licenses?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(patch),
      });
      return res.status(200).json({ ok: true, license: Array.isArray(updated) ? updated[0] : updated });
    }

    if (req.method === 'DELETE') {
      const id = String(req.query?.id || body.id || '').trim();
      if (!id) return res.status(400).json({ error: 'ID licenza mancante.' });
      await sbFetch(`mariapp_licenses?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'Metodo non consentito.' });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Errore verifica licenze.' });
  }
}
