import React from 'react';
import { Activity, Plus, Trash2 } from 'lucide-react';

function parsePsaDateToMonths(raw) {
  const s = (raw || '').trim();
  if (!s) return null;

  const mmYyyy = s.match(/^(\d{1,2})[\/\-](\d{4})$/);
  if (mmYyyy) {
    const m = Number(mmYyyy[1]);
    const y = Number(mmYyyy[2]);
    if (m >= 1 && m <= 12) return { months: y * 12 + (m - 1), estimated: false };
  }

  const yyyyOnly = s.match(/^(\d{4})$/);
  if (yyyyOnly) {
    const y = Number(yyyyOnly[1]);
    return { months: y * 12 + 5, estimated: true }; // Convenzione giugno
  }

  return null;
}

function parseNumber(val) {
  const n = Number(String(val ?? '').replace(',', '.').trim());
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function getLatestPsa(rows = []) {
  const valid = rows
    .map((r) => ({ parsed: parsePsaDateToMonths(r.date), val: parseNumber(r.value), rawDate: r.date }))
    .filter((r) => r.parsed && r.val !== null)
    .sort((a, b) => a.parsed.months - b.parsed.months);

  if (!valid.length) return null;
  const last = valid[valid.length - 1];
  return { value: last.val, date: last.rawDate };
}

export function computePsadt(rows = []) {
  const points = rows
    .map((r) => ({ parsed: parsePsaDateToMonths(r.date), val: parseNumber(r.value) }))
    .filter((r) => r.parsed && r.val !== null)
    .sort((a, b) => a.parsed.months - b.parsed.months);

  if (points.length < 2) return { status: 'insufficient' };

  const anyEstimated = points.some((p) => p.parsed.estimated);
  const t0 = points[0].parsed.months;
  const xs = points.map((p) => p.parsed.months - t0);
  const ys = points.map((p) => Math.log(p.val));

  const n = xs.length;
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;

  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - meanX) * (ys[i] - meanY);
    den += (xs[i] - meanX) ** 2;
  }

  if (den === 0) return { status: 'same_date' };
  const slope = num / den;
  if (slope <= 0) return { status: 'stable_or_decreasing', estimated: anyEstimated };

  const months = Math.log(2) / slope;
  return { status: 'ok', months, estimated: anyEstimated };
}

export default function PsaTrackerTool({
  rows = [],
  onChange,
  includePsadt = false,
  onToggleIncludePsadt,
}) {
  const psadt = computePsadt(rows);

  const updateRow = (index, field, value) => {
    const next = rows.map((r, i) => (i === index ? { ...r, [field]: value } : r));
    onChange(next);
  };

  const addRow = () => onChange([...rows, { date: '', value: '' }]);
  const removeRow = (index) => onChange(rows.filter((_, i) => i !== index));

  return (
    <div className="card" style={{ background: '#fafafa' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <h3 style={{ fontSize: '0.98rem', display: 'flex', alignItems: 'center', gap: 6 }}>
          <Activity size={16} /> Storico PSA &amp; PSADT
        </h3>
        <button type="button" className="btn" onClick={addRow} style={{ padding: '6px 10px', fontSize: '0.82rem' }}>
          <Plus size={14} /> Aggiungi PSA
        </button>
      </div>

      {rows.length === 0 ? (
        <p className="muted" style={{ fontSize: '0.85rem' }}>
          Nessun valore PSA inserito. Clicca su &ldquo;Aggiungi PSA&rdquo; per inserire data (MM/AAAA o AAAA) e valore in ng/ml.
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 10 }}>
          {rows.map((row, idx) => (
            <div key={idx} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input
                type="text"
                placeholder="MM/AAAA o AAAA"
                value={row.date}
                onChange={(e) => updateRow(idx, 'date', e.target.value)}
                style={{ flex: 1, padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
              />
              <input
                type="text"
                placeholder="PSA (ng/ml)"
                value={row.value}
                onChange={(e) => updateRow(idx, 'value', e.target.value)}
                style={{ flex: 1, padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
              />
              <button type="button" className="btn" onClick={() => removeRow(idx)} style={{ padding: 8 }}>
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      )}

      {psadt.status === 'ok' && (
        <div style={{ padding: '8px 10px', background: '#ffffff', border: '1px solid var(--border)', borderRadius: 6 }}>
          <div style={{ fontSize: '0.88rem' }}>
            <strong>PSADT calcolato:</strong> {psadt.months.toFixed(1).replace('.', ',')} mesi
            {psadt.estimated && (
              <span className="muted" style={{ marginLeft: 6, fontSize: '0.8rem' }}>
                (stima: almeno una data è senza mese)
              </span>
            )}
          </div>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 6, fontSize: '0.82rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={includePsadt}
              onChange={(e) => onToggleIncludePsadt(e.target.checked)}
            />
            Riporta PSADT nel testo del referto finale
          </label>
        </div>
      )}

      {psadt.status === 'stable_or_decreasing' && (
        <p className="muted" style={{ fontSize: '0.84rem' }}>
          PSA stabile o in riduzione (PSADT non calcolabile).
        </p>
      )}
    </div>
  );
}
