import React, { useState } from 'react';
import { Euro, Plus, Trash2, Clock } from 'lucide-react';

export const DEFAULT_SERVICES = [
  { id: 'srv-1', name: 'Prima visita urologica', price: 150, durationMin: 30, prepNotes: '' },
  { id: 'srv-2', name: 'Visita urologica di controllo', price: 100, durationMin: 20, prepNotes: '' },
  { id: 'srv-3', name: 'Visita urologica + Ecografia FAST', price: 180, durationMin: 30, prepNotes: 'Presentarsi a vescica moderatamente piena.' },
];

export default function ServiceTariffManager({ services = [], onChange }) {
  const list = services.length ? services : DEFAULT_SERVICES;

  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [durationMin, setDurationMin] = useState('30');
  const [prepNotes, setPrepNotes] = useState('');

  const handleAdd = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    const numericPrice = Number(String(price).replace(',', '.')) || 0;
    const numericDur = Math.max(5, Number(durationMin) || 30);
    const next = [
      ...list,
      {
        id: `srv-${Date.now()}`,
        name: name.trim(),
        price: numericPrice,
        durationMin: numericDur,
        prepNotes: prepNotes.trim(),
      },
    ];
    onChange(next);
    setName('');
    setPrice('');
    setDurationMin('30');
    setPrepNotes('');
  };

  const handleRemove = (id) => {
    onChange(list.filter((s) => s.id !== id));
  };

  return (
    <div className="card">
      <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <Euro size={18} /> Tariffario Prestazioni
      </h2>
      <p className="muted" style={{ marginBottom: 12 }}>
        Imposta le tue prestazioni e tariffe: la segretaria le sceglierà alla prenotazione per preimpostare la fattura e stampare il biglietto appuntamento.
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
        {list.map((srv) => (
          <div
            key={srv.id}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
              padding: '10px 12px',
              border: '1px solid var(--border)',
              borderRadius: 8,
            }}
          >
            <div>
              <div style={{ fontWeight: 600 }}>
                {srv.name}{' '}
                <span style={{ color: '#0f172a', fontWeight: 700, marginLeft: 6 }}>
                  € {Number(srv.price || 0).toFixed(2).replace('.', ',')}
                </span>
              </div>
              <div className="muted" style={{ fontSize: '0.82rem', display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 2 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Clock size={12} /> {srv.durationMin || 30} min
                </span>
                {srv.prepNotes && <span>Nota biglietto: {srv.prepNotes}</span>}
              </div>
            </div>
            <button
              type="button"
              className="btn"
              onClick={() => handleRemove(srv.id)}
              title="Rimuovi prestazione"
            >
              <Trash2 size={15} />
            </button>
          </div>
        ))}
      </div>

      <form onSubmit={handleAdd} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
        <input
          type="text"
          placeholder="Prestazione (es. Prima visita)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          style={{ padding: 9, borderRadius: 8, border: '1px solid var(--border)', gridColumn: 'span 2' }}
        />
        <input
          type="text"
          placeholder="Tariffa € (es. 150)"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          required
          style={{ padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
        />
        <input
          type="number"
          min="5"
          max="240"
          placeholder="Durata (min)"
          value={durationMin}
          onChange={(e) => setDurationMin(e.target.value)}
          style={{ padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
        />
        <input
          type="text"
          placeholder="Nota preparazione opzionale (es. vescica piena)"
          value={prepNotes}
          onChange={(e) => setPrepNotes(e.target.value)}
          style={{ padding: 9, borderRadius: 8, border: '1px solid var(--border)', gridColumn: 'span 2' }}
        />
        <button type="submit" className="btn btn-primary">
          <Plus size={16} /> Aggiungi al tariffario
        </button>
      </form>
    </div>
  );
}
