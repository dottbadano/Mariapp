import React, { useState } from 'react';
import { UserPlus, Trash2, ShieldCheck } from 'lucide-react';
import { canAddSecretary, getMaxSecretariesForDoctor } from '../../config/rolesConfig.js';
import { isDriveConnected, saveJsonFile, shareFileWithSecretary } from '../../engine/googleDrive.js';

export default function SecretaryManager({ doctorEmail, secretaries = [], locations = [], onChange }) {
  const [email, setEmail] = useState('');
  const [locationId, setLocationId] = useState(locations[0]?.id || '');
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);

  const maxAllowed = getMaxSecretariesForDoctor(doctorEmail);
  const allowedToAdd = canAddSecretary(doctorEmail, secretaries.length);

  const handleAdd = async (e) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !allowedToAdd) return;

    setBusy(true);
    setFeedback('');
    try {
      if (isDriveConnected()) {
        const agendaId = await saveJsonFile('agenda_condivisa.json', { updatedAt: new Date().toISOString() });
        await shareFileWithSecretary(agendaId, cleanEmail);
      }
      const next = [
        ...secretaries,
        {
          id: `sec-${Date.now()}`,
          email: cleanEmail,
          locationId: locationId || '',
          addedAt: new Date().toISOString(),
        },
      ];
      onChange(next);
      setEmail('');
      setFeedback('Segreteria aggiunta. Ricorda di inserirla nei Test users su Google Cloud finché l’app è in beta.');
    } catch (err) {
      setFeedback(`Errore condivisione Drive: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = (id) => {
    onChange(secretaries.filter((s) => s.id !== id));
  };

  return (
    <div className="card">
      <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <ShieldCheck size={18} /> Account Segreteria (Solo Agenda)
      </h2>
      <p className="muted" style={{ marginBottom: 12 }}>
        La segreteria può prenotare pazienti in agenda ma non vede mai i referti né i dati clinici.
        Limite del tuo account:{' '}
        <strong>{maxAllowed === Infinity ? 'Illimitati' : `massimo ${maxAllowed}`}</strong>.
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
        {secretaries.length === 0 && <p className="muted">Nessuna segreteria configurata.</p>}
        {secretaries.map((sec) => {
          const locName = locations.find((l) => l.id === sec.locationId)?.name || 'Tutte le sedi';
          return (
            <div
              key={sec.id}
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
                <div style={{ fontWeight: 600 }}>{sec.email}</div>
                <div className="muted" style={{ fontSize: '0.84rem' }}>Sede: {locName}</div>
              </div>
              <button type="button" className="btn" onClick={() => handleRemove(sec.id)}>
                <Trash2 size={15} />
              </button>
            </div>
          );
        })}
      </div>

      {allowedToAdd ? (
        <form onSubmit={handleAdd} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input
            type="email"
            placeholder="Email Gmail della segretaria"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={{ flex: '2 1 220px', padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
          />
          <select
            value={locationId}
            onChange={(e) => setLocationId(e.target.value)}
            style={{ flex: '1 1 160px', padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
          >
            <option value="">Tutte le sedi</option>
            {locations.map((l) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            <UserPlus size={16} /> {busy ? 'Salvataggio...' : 'Abilita segreteria'}
          </button>
        </form>
      ) : (
        <p className="muted">
          Hai raggiunto il limite di 1 account segreteria. Rimuovi quello attuale per sostituirlo.
        </p>
      )}

      {feedback && <p style={{ marginTop: 10, fontSize: '0.86rem' }}>{feedback}</p>}
    </div>
  );
}
