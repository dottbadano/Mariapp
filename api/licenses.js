const OWNER_EMAILS = ['dott.badano@gmail.com'];
const VALID_PROFILES = ['none', 'intramoenia', 'private', 'both'];

function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !key) {
    throw new Error('Variabili SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY mancanti su Vercel.');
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
    throw new Error(`Supabase (${res.status}): ${msg}`);
  }
  return data;
}

async function verifyGoogleUser(authHeader) {
  const token = String(authHeader || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) throw new Error('Token Google mancante.');

  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Sessione Google scaduta. Riaccedi con Google.');

  const info = await res.json();
  const email = String(info.email || '').trim().toLowerCase();
  if (!email) throw new Error('Email Google non disponibile.');
  return { email, name: info.name || '' };
}

function normalizeBillingProfile(rawProfile, rawProBilling) {
  const clean = String(rawProfile || '').trim().toLowerCase();
  if (VALID_PROFILES.includes(clean)) return clean;
  if (rawProBilling === true) return 'intramoenia';
  return 'none';
}

function computeDaysLeft(expiresAt) {
  if (!expiresAt) return null;
  const exp = new Date(`${String(expiresAt).slice(0, 10)}T23:59:59`);
  if (Number.isNaN(exp.getTime())) return null;
  const diffMs = exp.getTime() - Date.now();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export default async function handler(req, res) {
  try {
    const user = await verifyGoogleUser(req.headers.authorization);
    const isOwner = OWNER_EMAILS.includes(user.email);
    const action = String(req.query?.action || '').trim();
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});

    // 1. Verifica della propria licenza al login
    if (req.method === 'GET' && action === 'me') {
      const rows = await sbFetch(
        `mariapp_licenses?email=eq.${encodeURIComponent(user.email)}&select=*`
      );
      const row = Array.isArray(rows) ? rows[0] : null;

      if (isOwner) {
        return res.status(200).json({
          allowed: true,
          role: 'owner',
          email: user.email,
          fullName: row?.full_name || user.name || 'Dott. Gian Maria Badano',
          status: 'active',
          expiresAt: null,
          daysLeft: null,
          proBilling: true,
          billingProfile: 'both',
        });
      }

      if (!row) {
        return res.status(200).json({
          allowed: false,
          reason: 'not_found',
          email: user.email,
          billingProfile: 'none',
          proBilling: false,
        });
      }

      if (row.status !== 'active') {
        return res.status(200).json({
          allowed: false,
          reason: 'suspended',
          email: user.email,
          fullName: row.full_name || user.name,
          billingProfile: 'none',
          proBilling: false,
        });
      }

      const daysLeft = computeDaysLeft(row.expires_at);
      if (daysLeft !== null && daysLeft < 0) {
        return res.status(200).json({
          allowed: false,
          reason: 'expired',
          email: user.email,
          fullName: row.full_name || user.name,
          expiresAt: row.expires_at,
          daysLeft,
          billingProfile: 'none',
          proBilling: false,
        });
      }

      const billingProfile = normalizeBillingProfile(row.billing_profile, row.pro_billing);
      return res.status(200).json({
        allowed: true,
        role: row.role || 'doctor',
        email: user.email,
        fullName: row.full_name || user.name,
        status: row.status,
        expiresAt: row.expires_at || null,
        daysLeft,
        billingProfile,
        proBilling: billingProfile !== 'none',
      });
    }

    // Da qui in poi solo Owner
    if (!isOwner) {
      return res.status(403).json({ error: 'Operazione riservata al Master.' });
    }

    // 2. Elenco completo licenze
    if (req.method === 'GET' && action === 'list') {
      const rows = await sbFetch('mariapp_licenses?select=*&order=created_at.desc');
      const normalized = (Array.isArray(rows) ? rows : []).map((r) => {
        const bp = OWNER_EMAILS.includes(String(r.email || '').toLowerCase())
          ? 'both'
          : normalizeBillingProfile(r.billing_profile, r.pro_billing);
        return {
          ...r,
          billing_profile: bp,
          pro_billing: bp !== 'none',
        };
      });
      return res.status(200).json({ licenses: normalized });
    }

    // 3. Crea o aggiorna licenza medico
    if (req.method === 'POST') {
      const email = String(body.email || '').trim().toLowerCase();
      if (!email || !email.includes('@')) {
        return res.status(400).json({ error: 'Inserisci un indirizzo email valido.' });
      }
      const billingProfile = OWNER_EMAILS.includes(email)
        ? 'both'
        : normalizeBillingProfile(body.billing_profile ?? body.billingProfile, body.pro_billing ?? body.proBilling);

      const payload = {
        email,
        full_name: String(body.full_name ?? body.fullName ?? '').trim(),
        role: OWNER_EMAILS.includes(email) ? 'owner' : (body.role || 'doctor'),
        status: body.status || 'active',
        expires_at: body.expires_at || body.expiresAt || null,
        notes: String(body.notes || '').trim(),
        billing_profile: billingProfile,
        pro_billing: billingProfile !== 'none',
      };

      const saved = await sbFetch('mariapp_licenses?on_conflict=email', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
        body: JSON.stringify(payload),
      });

      return res.status(200).json({ ok: true, license: Array.isArray(saved) ? saved[0] : saved });
    }

    // 4. Modifica rapida licenza (scadenza, stato, profilo contabilità)
    if (req.method === 'PATCH') {
      const id = String(body.id || '').trim();
      if (!id) return res.status(400).json({ error: 'ID licenza mancante.' });

      const patch = {};
      if (body.full_name !== undefined || body.fullName !== undefined) {
        patch.full_name = String(body.full_name ?? body.fullName ?? '').trim();
      }
      if (body.status !== undefined) patch.status = body.status;
      if (body.expires_at !== undefined || body.expiresAt !== undefined) {
        patch.expires_at = body.expires_at !== undefined ? body.expires_at : body.expiresAt;
      }
      if (body.notes !== undefined) patch.notes = String(body.notes || '').trim();

      if (
        body.billing_profile !== undefined ||
        body.billingProfile !== undefined ||
        body.pro_billing !== undefined ||
        body.proBilling !== undefined
      ) {
        const bp = normalizeBillingProfile(
          body.billing_profile ?? body.billingProfile,
          body.pro_billing ?? body.proBilling
        );
        patch.billing_profile = bp;
        patch.pro_billing = bp !== 'none';
      }

      const updated = await sbFetch(`mariapp_licenses?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(patch),
      });
      return res.status(200).json({ ok: true, license: Array.isArray(updated) ? updated[0] : updated });
    }

    // 5. Elimina licenza (impedisce di eliminare il Master)
    if (req.method === 'DELETE') {
      const id = String(req.query?.id || body.id || '').trim();
      if (!id) return res.status(400).json({ error: 'ID licenza mancante.' });

      const check = await sbFetch(`mariapp_licenses?id=eq.${encodeURIComponent(id)}&select=email`);
      const targetEmail = String(check?.[0]?.email || '').toLowerCase();
      if (OWNER_EMAILS.includes(targetEmail)) {
        return res.status(400).json({ error: 'Non è possibile eliminare l’account Master.' });
      }

      await sbFetch(`mariapp_licenses?id=eq.${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'Azione o metodo non supportato.' });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Errore gestione licenze.' });
  }
}
