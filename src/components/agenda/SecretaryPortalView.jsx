import React, { useEffect, useState } from 'react';
import { Calendar, Plus, Trash2, RefreshCw, LogOut, Clock, MapPin, ShieldCheck } from 'lucide-react';
import { decodeCodiceFiscale } from '../../engine/codiceFiscale.js';
import { fetchSecretaryAgenda, saveSecretaryAgenda } from '../../engine/secretaryClient.js';

export default function SecretaryPortalView({ session, onLogout }) {
  const [visits, setVisits] = useState([]);
  const [locations, setLocations] = useState(session.locations || []);
  const [filterDate, setFilterDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const assignedLocation = session.locationName || '';

  const [form, setForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    time: '09:00',
    lastName: '',
    firstName: '',
    fiscalCode: '',
    sex: 'M',
    birthDate: '',
    phone: '',
    visitType: 'Prima visita urologica',
    locationName: assignedLocation || session.locations?.[0]?.name || '',
  });

  const loadAgenda = async () => {
    setLoading(true);
    setMsg('');
    try {
      const data = await fetchSecretaryAgenda(session.token);
      setVisits(data.visits || []);
      if (Array.isArray(data.locations) && data.locations.length) {
        setLocations(data.locations);
      }
    } catch (err) {
      setMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAgenda();
  }, []);

  const handleCfChange = (val) => {
    const clean = val.toUpperCase().replace(/\s+/g, '');
    const decoded = decodeCodiceFiscale(clean);
    if (decoded) {
      setForm((prev) => ({
        ...prev,
        fiscalCode: clean,
        birthDate: prev.birthDate || decoded.birthDate,
        sex: decoded.sex,
      }));
    } else {
      setForm((prev) => ({ ...prev, fiscalCode: clean }));
    }
  };

  const persist = async (nextVisits, okMsg) => {
    setSaving(true);
    setMsg('');
    try {
      await saveSecretaryAgenda(session.token, nextVisits);
      setVisits(nextVisits);
      setMsg(okMsg);
    } catch (err) {
      setMsg(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!form.lastName.trim()) return;
    const newVisit = {
      ...form,
      id: `sec-${Date.now()}`,
      lastName: form.lastName.trim(),
      firstName: form.firstName.trim(),
      fiscalCode: form.fiscalCode.trim().toUpperCase(),
      locationName: assignedLocation || form.locationName,
    };
    await persist([...visits, newVisit], `Appuntamento salvato sul Drive del medico: ${newVisit.lastName} ${newVisit.firstName}`);
    setForm((prev) => ({
      ...prev,
      lastName: '',
      firstName: '',
      fiscalCode: '',
      birthDate: '',
      phone: '',
    }));
  };

  const handleRemove = async (id) => {
    const next = visits.filter((v) => v.id !== id);
    await persist(next, 'Appuntamento rimosso dall’Agenda.');
  };

  const filtered = visits
    .filter((v) => (!filterDate || v.date === filterDate))
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div>
            <div className="brand-title">MariApp · Portale Segreteria</div>
            <div className="brand-sub">
              Agenda di {session.doctorName}
              {assignedLocation ? ` · Sede: ${assignedLocation}` : ' · Tutte le sedi'}
            </div>
          </div>

          <div className="topbar-actions">
            <span className="badge ok">
              <span className="live-dot" /> {session.secretaryEmail}
            </span>
            <button type="button" className="btn" onClick={loadAgenda} disabled={loading}>
              <RefreshCw size={14} /> Aggiorna
            </button>
            <button type="button" className="btn" onClick={onLogout}>
              <LogOut size={14} /> Esci
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        <div className="page-header">
          <div>
            <h1 className="page-title">Gestione Appuntamenti</h1>
            <p className="page-subtitle">
              Le modifiche vengono salvate direttamente nell’Agenda sul Google Drive del medico.
            </p>
          </div>
        </div>

        {msg && <div className="status-banner">{msg}</div>}

        <form onSubmit={handleAdd} className="card">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <Calendar size={18} /> Nuova Prenotazione
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))', gap: 8 }}>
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
              required
              style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
            />
            <input
              type="text"
              placeholder="Nome"
              value={form.firstName}
              onChange={(e) => setForm({ ...form, firstName: e.target.value })}
              style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
            />
            <input
              type="text"
              placeholder="Codice Fiscale"
              maxLength={16}
              value={form.fiscalCode}
              onChange={(e) => handleCfChange(e.target.value)}
              style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)', textTransform: 'uppercase' }}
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
            {assignedLocation ? (
              <input
                type="text"
                value={assignedLocation}
                disabled
                style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)', background: '#f1f5f9' }}
              />
            ) : (
              <select
                value={form.locationName}
                onChange={(e) => setForm({ ...form, locationName: e.target.value })}
                style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
              >
                <option value="">Sede...</option>
                {locations.map((l) => (
                  <option key={l.id || l.name} value={l.name}>{l.name}</option>
                ))}
              </select>
            )}
            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Plus size={15} /> {saving ? 'Salvataggio...' : 'Prenota'}
            </button>
          </div>
        </form>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
            <h2 style={{ margin: 0 }}>Appuntamenti in Agenda ({filtered.length})</h2>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                style={{ padding: 7, borderRadius: 6, border: '1px solid var(--border)' }}
              />
              {filterDate && (
                <button type="button" className="btn" onClick={() => setFilterDate('')}>
                  Tutte le date
                </button>
              )}
            </div>
          </div>

          {loading ? (
            <p className="muted">Caricamento agenda dal Drive del medico...</p>
          ) : filtered.length === 0 ? (
            <p className="muted">Nessun appuntamento presente.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {filtered.map((v) => (
                <div
                  key={v.id}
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
                    <div style={{ fontWeight: 700 }}>
                      {v.lastName.toUpperCase()} {v.firstName} ({v.sex}) — <span style={{ fontWeight: 500 }}>{v.visitType}</span>
                    </div>
                    <div className="muted" style={{ fontSize: '0.84rem', display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 2 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Clock size={13} /> {v.date} · {v.time}
                      </span>
                      {v.locationName && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <MapPin size={13} /> {v.locationName}
                        </span>
                      )}
                      {v.phone && <span>Tel: {v.phone}</span>}
                    </div>
                  </div>
                  <button type="button" className="btn" onClick={() => handleRemove(v.id)} disabled={saving} style={{ padding: 7 }}>
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      <footer className="app-footer">
        <div className="app-footer-inner">
          <span>Accesso Segreteria limitato alla sola Agenda</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <ShieldCheck size={14} /> Zero dati clinici accessibili · Salvataggio diretto su Drive del medico
          </span>
        </div>
      </footer>
    </div>
  );
}
