import React from 'react';
import { Pill, Plus, Trash2 } from 'lucide-react';

export default function DrugTableEditor({ drugs = [], onChange }) {
  const addDrug = () => onChange([...drugs, { name: '', schedule: '' }]);

  const updateDrug = (index, field, value) => {
    onChange(drugs.map((d, i) => (i === index ? { ...d, [field]: value } : d)));
  };

  const removeDrug = (index) => onChange(drugs.filter((_, i) => i !== index));

  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <label style={{ fontWeight: 700, fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: 6 }}>
          <Pill size={15} /> ANAMNESI FARMACOLOGICA
        </label>
        <button type="button" className="btn" onClick={addDrug} style={{ padding: '5px 10px', fontSize: '0.82rem' }}>
          <Plus size={14} /> Aggiungi farmaco
        </button>
      </div>

      {drugs.length === 0 ? (
        <p className="muted" style={{ fontSize: '0.85rem' }}>
          Se lasciato vuoto, nel referto comparirà: &ldquo;Nessuna terapia farmacologica domiciliare in atto.&rdquo;
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {drugs.map((drug, idx) => (
            <div key={idx} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input
                type="text"
                placeholder="Farmaco e dosaggio (es. Urorec 8 mg)"
                value={drug.name}
                onChange={(e) => updateDrug(idx, 'name', e.target.value)}
                style={{ flex: 2, padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
              />
              <input
                type="text"
                placeholder="Orario / Note (es. 1 cp alle ore 20:00)"
                value={drug.schedule}
                onChange={(e) => updateDrug(idx, 'schedule', e.target.value)}
                style={{ flex: 2, padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
              />
              <button type="button" className="btn" onClick={() => removeDrug(idx)} style={{ padding: 8 }}>
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
