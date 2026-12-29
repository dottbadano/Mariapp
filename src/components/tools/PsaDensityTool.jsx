import React from 'react';
import { Calculator } from 'lucide-react';

function toNum(v) {
  const n = Number(String(v ?? '').replace(',', '.').trim());
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function computeProstateMetrics(data = {}, latestPsaValue = null) {
  const ll = toNum(data.ll);
  const ap = toNum(data.ap);
  const cc = toNum(data.cc);
  const directVol = toNum(data.directVolume);

  let volume = null;
  if (ll && ap && cc) {
    volume = (ll * ap * cc * 0.52) / 1000;
  } else if (directVol) {
    volume = directVol;
  }

  const psaUsed = toNum(data.manualPsa) ?? latestPsaValue;
  const psad = volume && psaUsed ? psaUsed / volume : null;

  return { volume, psaUsed, psad };
}

export default function PsaDensityTool({ data = {}, latestPsaValue = null, onChange }) {
  const update = (field, value) => onChange({ ...data, [field]: value });
  const { volume, psaUsed, psad } = computeProstateMetrics(data, latestPsaValue);

  return (
    <div className="card" style={{ background: '#fafafa' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
        <h3 style={{ fontSize: '0.98rem', display: 'flex', alignItems: 'center', gap: 6 }}>
          <Calculator size={16} /> Volume Prostatico &amp; PSA Density (PSAD)
        </h3>
        <select
          value={data.source || 'eco'}
          onChange={(e) => update('source', e.target.value)}
          style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid var(--border)', fontSize: '0.84rem' }}
        >
          <option value="eco">Sorgente: Ecografia FAST</option>
          <option value="rmn">Sorgente: RMN prostatica</option>
        </select>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: 8, marginBottom: 8 }}>
        <input
          type="text"
          placeholder="LL (mm)"
          value={data.ll || ''}
          onChange={(e) => update('ll', e.target.value)}
          style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
        />
        <input
          type="text"
          placeholder="AP (mm)"
          value={data.ap || ''}
          onChange={(e) => update('ap', e.target.value)}
          style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
        />
        <input
          type="text"
          placeholder="CC (mm)"
          value={data.cc || ''}
          onChange={(e) => update('cc', e.target.value)}
          style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
        />
        <input
          type="text"
          placeholder="Oppure Vol (cc)"
          value={data.directVolume || ''}
          onChange={(e) => update('directVolume', e.target.value)}
          style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
        />
        <input
          type="text"
          placeholder={latestPsaValue ? `PSA auto: ${latestPsaValue}` : 'PSA (ng/ml)'}
          value={data.manualPsa || ''}
          onChange={(e) => update('manualPsa', e.target.value)}
          style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
        />
      </div>

      {(volume || psad) && (
        <div style={{ padding: '8px 10px', background: '#ffffff', border: '1px solid var(--border)', borderRadius: 6, fontSize: '0.88rem', display: 'flex', gap: 16, flexWrap: 'wrap' }}>
          {volume && (
            <span>
              <strong>Volume stimato:</strong> {volume.toFixed(1).replace('.', ',')} cc
            </span>
          )}
          {psad && (
            <span>
              <strong>PSA Density:</strong> {psad.toFixed(3).replace('.', ',')} ng/ml/cc
              <span className="muted" style={{ marginLeft: 6, fontSize: '0.8rem' }}>
                (PSA {String(psaUsed).replace('.', ',')} ng/ml)
              </span>
            </span>
          )}
        </div>
      )}
    </div>
  );
}
