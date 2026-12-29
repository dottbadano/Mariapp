import React, { useState } from 'react';
import { Plus } from 'lucide-react';

export default function ManualVisitForm({ locations = [], defaultDate, onAdd }) {
  const [form, setForm] = useState({
    date: defaultDate || new Date().toISOString().slice(0, 10),
    time: '09:00',
    lastName: '',
    firstName: '',
    sex: 'M',
    birthDate: '',
    phone: '',
    visitType: 'Prima visita urologica',
    locationName: locations[0]?.name || '',
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.lastName.trim()) return;
    onAdd({
      ...form,
      id: `man-${Date.now()}`,
      lastName: form.lastName.trim(),
      firstName: form.firstName.trim(),
    });
    setForm((prev) => ({
      ...prev,
      lastName: '',
      firstName: '',
      birthDate: '',
      phone: '',
    }));
  };

  return (
    <form onSubmit={handleSubmit} className="card" style={{ background: '#fafafa' }}>
      <h3 style={{ fontSize: '0.96rem', marginBottom: 10 }}>Inserimento manuale visita</h3>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
        <input
          type="date"
          value={form.date}
          onChange={(e) => setForm({ ...form, date: e.target.value })}
          style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
        />
        <input
          type="time"
          value={form.time}
          onChange={(e) => setForm({ ...form, time: e.target.value })}
          style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
        />
        <input
          type="text"
          placeholder="Cognome *"
          value={form.lastName}
          onChange={(e) => setForm({ ...form, lastName: e.target.value })}
          style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
          required
        />
        <input
          type="text"
          placeholder="Nome"
          value={form.firstName}
          onChange={(e) => setForm({ ...form, firstName: e.target.value })}
          style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
        />
        <select
          value={form.sex}
          onChange={(e) => setForm({ ...form, sex: e.target.value })}
          style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
        >
          <option value="M">M</option>
          <option value="F">F</option>
        </select>
        <input
          type="date"
          title="Data di nascita"
          value={form.birthDate}
          onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
          style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
        />
        <input
          type="text"
          placeholder="Telefono"
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
          style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
        />
        <input
          type="text"
          placeholder="Tipo visita"
          value={form.visitType}
          onChange={(e) => setForm({ ...form, visitType: e.target.value })}
          style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
        />
        <select
          value={form.locationName}
          onChange={(e) => setForm({ ...form, locationName: e.target.value })}
          style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
        >
          <option value="">Sede...</option>
          {locations.map((l) => (
            <option key={l.id} value={l.name}>{l.name}</option>
          ))}
        </select>
        <button type="submit" className="btn btn-primary">
          <Plus size={15} /> Aggiungi
        </button>
      </div>
    </form>
  );
}
