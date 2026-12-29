import React, { useState } from 'react';
import { MapPin, Plus, Trash2 } from 'lucide-react';

export default function ClinicLocationsManager({ locations = [], onChange }) {
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');

  const handleAdd = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    const next = [
      ...locations,
      { id: `loc-${Date.now()}`, name: name.trim(), address: address.trim() },
    ];
    onChange(next);
    setName('');
    setAddress('');
  };

  const handleRemove = (id) => {
    onChange(locations.filter((loc) => loc.id !== id));
  };

  return (
    <div className="card">
      <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <MapPin size={18} /> Sedi e Indirizzi Ambulatori
      </h2>
      <p className="muted" style={{ marginBottom: 12 }}>
        Configura i luoghi in cui ricevi: potrai assegnarli alle giornate e ai singoli appuntamenti.
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
        {locations.map((loc) => (
          <div
            key={loc.id}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '10px 12px',
              border: '1px solid var(--border)',
              borderRadius: 8,
            }}
          >
            <div>
              <div style={{ fontWeight: 600 }}>{loc.name}</div>
              <div className="muted" style={{ fontSize: '0.84rem' }}>
                {loc.address || 'Indirizzo non specificato'}
              </div>
            </div>
            <button
              type="button"
              className="btn"
              onClick={() => handleRemove(loc.id)}
              title="Rimuovi sede"
            >
              <Trash2 size={15} />
            </button>
          </div>
        ))}
      </div>

      <form onSubmit={handleAdd} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <input
          type="text"
          placeholder="Nome sede (es. Villa Montallegro)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          style={{ flex: '1 1 200px', padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
        />
        <input
          type="text"
          placeholder="Indirizzo completo"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          style={{ flex: '2 1 260px', padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
        />
        <button type="submit" className="btn btn-primary">
          <Plus size={16} /> Aggiungi sede
        </button>
      </form>
    </div>
  );
}
