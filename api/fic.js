const FIC_BASE = 'https://api-v2.fattureincloud.it';

async function ficFetch(path, token, options = {}) {
  const res = await fetch(`${FIC_BASE}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail =
      data?.error?.message ||
      JSON.stringify(data?.error?.validation_result || data?.error || res.status);
    throw new Error(`Fatture in Cloud (${res.status}): ${detail}`);
  }
  return data;
}

async function pickExemptVatId(companyId, token) {
  try {
    const res = await ficFetch(`/c/${companyId}/info/vat_types`, token);
    const list = res?.data || [];
    const art10 = list.find(
      (v) =>
        Number(v.value) === 0 &&
        /art\.?\s*10|sanitari|esente/i.test(`${v.description || ''} ${v.notes || ''}`)
    );
    if (art10) return art10.id;
    const anyZero = list.find((v) => Number(v.value) === 0);
    return anyZero ? anyZero.id : 0;
  } catch {
    return 0;
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Metodo non consentito.' });
  }

  try {
    const token = String(req.headers['x-fic-token'] || '').trim();
    const companyId = String(req.headers['x-fic-company-id'] || '').trim();
    if (!token || !companyId) {
      return res.status(400).json({
        error: 'Inserisci Token API e Company ID di Fatture in Cloud nelle impostazioni Contabilità.',
      });
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const amount = Number(body.grossAmount || 0);
    if (!amount || amount <= 0) {
      return res.status(400).json({ error: 'Importo non valido.' });
    }

    const vatId = await pickExemptVatId(companyId, token);
    const stampDuty = amount > 77.47 ? 2 : 0;
    const fullName = `${body.lastName || ''} ${body.firstName || ''}`.trim() || 'Paziente';

    const payload = {
      data: {
        type: 'invoice',
        entity: {
          name: fullName,
          tax_code: (body.fiscalCode || '').toUpperCase(),
        },
        date: body.date || new Date().toISOString().slice(0, 10),
        subject: body.service || 'Visita specialistica urologica',
        visible_subject: body.service || 'Visita specialistica urologica',
        stamp_duty: stampDuty,
        items_list: [
          {
            name: body.service || 'Visita specialistica urologica',
            net_price: amount,
            qty: 1,
            vat: { id: vatId },
          },
        ],
      },
    };

    const created = await ficFetch(`/c/${companyId}/issued_documents`, token, {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    return res.status(200).json({
      ok: true,
      documentId: created?.data?.id || null,
      number: created?.data?.number || null,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Errore invio a Fatture in Cloud.' });
  }
}
