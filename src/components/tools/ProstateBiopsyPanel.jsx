import React, { useState } from 'react';
import { Crosshair, Plus, Trash2, FileCheck } from 'lucide-react';

const DEFAULT_BIOPSY = {
  approach: 'Transperineale',
  guidance: 'Ecoguidata (TRUS)',
  anesthesia: 'Anestesia locale periprostatica (lidocaina 2%)',
  prophylaxis: 'Profilassi antibiotica eseguita secondo protocollo',
  cores: {
    dxBase: 2,
    dxMid: 2,
    dxApex: 2,
    sxBase: 2,
    sxMid: 2,
    sxApex: 2,
  },
  targets: [],
  complications: 'Procedura ben tollerata, assenza di complicanze immediate.',
};

export default function ProstateBiopsyPanel({ onInsertText }) {
  const [data, setData] = useState(DEFAULT_BIOPSY);

  const updateCore = (key, val) => {
    const n = Math.max(0, Number(val) || 0);
    setData((prev) => ({ ...prev, cores: { ...prev.cores, [key]: n } }));
  };

  const addTarget = () => {
    setData((prev) => ({
      ...prev,
      targets: [...prev.targets, { site: '', pirads: '4', cores: 3 }],
    }));
  };

  const updateTarget = (idx, field, val) => {
    setData((prev) => ({
      ...prev,
      targets: prev.targets.map((t, i) => (i === idx ? { ...t, [field]: val } : t)),
    }));
  };

  const removeTarget = (idx) => {
    setData((prev) => ({
      ...prev,
      targets: prev.targets.filter((_, i) => i !== idx),
    }));
  };

  const totalSystematic = Object.values(data.cores).reduce((a, b) => a + b, 0);
  const totalTargeted = data.targets.reduce((a, t) => a + (Number(t.cores) || 0), 0);

  const handleInsert = () => {
    const lines = [
      `BIOPSIA PROSTATICA (${data.approach}, ${data.guidance}).`,
      `Anestesia: ${data.anesthesia}. ${data.prophylaxis}.`,
      `Prelievi sistematici (${totalSystematic} frustoli): Lobo DX [Base: ${data.cores.dxBase}, Mediano: ${data.cores.dxMid}, Apice: ${data.cores.dxApex}]; Lobo SX [Base: ${data.cores.sxBase}, Mediano: ${data.cores.sxMid}, Apice: ${data.cores.sxApex}].`,
    ];

    if (data.targets.length > 0) {
      const targetDesc = data.targets
        .map(
          (t, i) =>
            `Target ${i + 1}: ${t.site || 'sede non specificata'} (PI-RADS ${t.pirads}, ${t.cores} frustoli)`
        )
        .join('; ');
      lines.push(`Prelievi mirati (${totalTargeted} frustoli): ${targetDesc}.`);
    }

    lines.push(`Totale frustoli inviati per esame istologico: ${totalSystematic + totalTargeted}.`);
    if (data.complications.trim()) lines.push(data.complications.trim());

    onInsertText(lines.join('\n'));
  };

  return (
    <div className="card" style={{ background: '#fafafa', borderColor: '#cbd5e1' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        <h3 style={{ fontSize: '0.98rem', display: 'flex', alignItems: 'center', gap: 6, margin: 0 }}>
          <Crosshair size={16} /> Modulo Biopsia Prostatica
        </h3>
        <span className="badge">
          Totale frustoli: {totalSystematic + totalTargeted}
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 8, marginBottom: 12 }}>
        <select
          value={data.approach}
          onChange={(e) => setData({ ...data, approach: e.target.value })}
          style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
        >
          <option value="Transperineale">Via Transperineale</option>
          <option value="Transrettale">Via Transrettale</option>
        </select>

        <select
          value={data.guidance}
          onChange={(e) => setData({ ...data, guidance: e.target.value })}
          style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
        >
          <option value="Ecoguidata (TRUS)">Guida Ecografica (TRUS)</option>
          <option value="Fusion RMN-TRUS">Guida Fusion RMN-TRUS</option>
          <option value="Cognitiva RMN-TRUS">Guida Cognitiva RMN-TRUS</option>
        </select>

        <input
          type="text"
          value={data.anesthesia}
          onChange={(e) => setData({ ...data, anesthesia: e.target.value })}
          placeholder="Anestesia"
          style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
        />

        <input
          type="text"
          value={data.prophylaxis}
          onChange={(e) => setData({ ...data, prophylaxis: e.target.value })}
          placeholder="Profilassi antibiotica"
          style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
        />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, marginBottom: 12 }}>
        <div style={{ background: '#ffffff', padding: 10, borderRadius: 8, border: '1px solid var(--border)' }}>
          <div style={{ fontWeight: 700, fontSize: '0.84rem', marginBottom: 6 }}>Lobo Destro (n° frustoli)</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
            <label style={{ fontSize: '0.78rem' }}>
              Base
              <input type="number" min="0" value={data.cores.dxBase} onChange={(e) => updateCore('dxBase', e.target.value)} style={{ width: '100%', padding: 6, borderRadius: 6, border: '1px solid var(--border)' }} />
            </label>
            <label style={{ fontSize: '0.78rem' }}>
              Mediano
              <input type="number" min="0" value={data.cores.dxMid} onChange={(e) => updateCore('dxMid', e.target.value)} style={{ width: '100%', padding: 6, borderRadius: 6, border: '1px solid var(--border)' }} />
            </label>
            <label style={{ fontSize: '0.78rem' }}>
              Apice
              <input type="number" min="0" value={data.cores.dxApex} onChange={(e) => updateCore('dxApex', e.target.value)} style={{ width: '100%', padding: 6, borderRadius: 6, border: '1px solid var(--border)' }} />
            </label>
          </div>
        </div>

        <div style={{ background: '#ffffff', padding: 10, borderRadius: 8, border: '1px solid var(--border)' }}>
          <div style={{ fontWeight: 700, fontSize: '0.84rem', marginBottom: 6 }}>Lobo Sinistro (n° frustoli)</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
            <label style={{ fontSize: '0.78rem' }}>
              Base
              <input type="number" min="0" value={data.cores.sxBase} onChange={(e) => updateCore('sxBase', e.target.value)} style={{ width: '100%', padding: 6, borderRadius: 6, border: '1px solid var(--border)' }} />
            </label>
            <label style={{ fontSize: '0.78rem' }}>
              Mediano
              <input type="number" min="0" value={data.cores.sxMid} onChange={(e) => updateCore('sxMid', e.target.value)} style={{ width: '100%', padding: 6, borderRadius: 6, border: '1px solid var(--border)' }} />
            </label>
            <label style={{ fontSize: '0.78rem' }}>
              Apice
              <input type="number" min="0" value={data.cores.sxApex} onChange={(e) => updateCore('sxApex', e.target.value)} style={{ width: '100%', padding: 6, borderRadius: 6, border: '1px solid var(--border)' }} />
            </label>
          </div>
        </div>
      </div>

      <div style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
          <strong style={{ fontSize: '0.86rem' }}>Prelievi Mirati (Target RMN)</strong>
          <button type="button" className="btn" onClick={addTarget} style={{ padding: '5px 10px', fontSize: '0.8rem' }}>
            <Plus size={14} /> Aggiungi Target
          </button>
        </div>
        {data.targets.map((t, idx) => (
          <div key={idx} style={{ display: 'flex', gap: 6, marginBottom: 6, flexWrap: 'wrap' }}>
            <input
              type="text"
              placeholder="Sede target (es. PZ posterolaterale DX)"
              value={t.site}
              onChange={(e) => updateTarget(idx, 'site', e.target.value)}
              style={{ flex: '2 1 180px', padding: 7, borderRadius: 6, border: '1px solid var(--border)' }}
            />
            <select
              value={t.pirads}
              onChange={(e) => updateTarget(idx, 'pirads', e.target.value)}
              style={{ padding: 7, borderRadius: 6, border: '1px solid var(--border)' }}
            >
              <option value="3">PI-RADS 3</option>
              <option value="4">PI-RADS 4</option>
              <option value="5">PI-RADS 5</option>
            </select>
            <input
              type="number"
              min="1"
              value={t.cores}
              onChange={(e) => updateTarget(idx, 'cores', e.target.value)}
              title="N° frustoli"
              style={{ width: 70, padding: 7, borderRadius: 6, border: '1px solid var(--border)' }}
            />
            <button type="button" className="btn" onClick={() => removeTarget(idx)} style={{ padding: 7 }}>
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>

      <input
        type="text"
        value={data.complications}
        onChange={(e) => setData({ ...data, complications: e.target.value })}
        placeholder="Decorso / complicanze immediate"
        style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid var(--border)', marginBottom: 10 }}
      />

      <button type="button" className="btn btn-primary" onClick={handleInsert}>
        <FileCheck size={15} /> Inserisci descrizione biopsia nel referto
      </button>
    </div>
  );
}
