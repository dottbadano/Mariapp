import React, { useEffect, useState } from 'react';
import {
  KeyRound,
  UserPlus,
  RefreshCw,
  Trash2,
  PauseCircle,
  PlayCircle,
  Calendar,
  Receipt,
} from 'lucide-react';
import {
  listAllLicenses,
  saveDoctorLicense,
  updateDoctorLicense,
  deleteDoctorLicense,
} from '../../engine/licenseClient.js';

const BILLING_PROFILES = [
  { value: 'none', label: 'Disattivato (Solo Clinica)' },
  { value: 'intramoenia', label: 'Intramoenia (ALPI)' },
  { value: 'private', label: 'Partita IVA (Libera Professione)' },
  { value: 'both', label: 'Entrambi (ALPI + P.IVA)' },
];

function addDaysIso(baseDateStr, days) {
  const base =
    baseDateStr && /^\d{4}-\d{2}-\d{2}$/.test(baseDateStr)
      ? new Date(`${baseDateStr}T12:00:00`)
      : new Date();
  const start = base.getTime() > Date.now() ? base : new Date();
  start.setDate(start.getDate() + days);
  return start.toISOString().slice(0, 10);
}

function getProfileBadgeStyle(profile) {
  if (profile === 'intramoenia') {
    return { background: '#eff6ff', color: '#1d4ed8', borderColor: '#bfdbfe' };
  }
  if (profile === 'private') {
    return { background: '#f0fdf4', color: '#15803d', borderColor: '#bbf7d0' };
  }
  if (profile === 'both') {
    return { background: '#faf5ff', color: '#7e22ce', borderColor: '#e9d5ff' };
  }
  return { background: '#f1f5f9', color: '#475569', borderColor: '#e2e8f0' };
}

function getProfileLabel(profile) {
  return BILLING_PROFILES.find((p) => p.value === profile)?.label || 'Disattivato (Solo Clinica)';
}

export default function LicenseManagerView() {
  const [licenses, setLicenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');

  const [form, setForm] = useState({
    email: '',
    full_name: '',
    expires_at: addDaysIso(null, 30),
    billing_profile: 'none',
    notes: '',
  });

  const loadList = async () => {
    setLoading(true);
    setFeedback('');
    try {
      const rows = await listAllLicenses();
      setLicenses(rows);
    } catch (err) {
      setFeedback(`Errore caricamento licenze: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadList();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    const cleanEmail = form.email.trim().toLowerCase();
    if (!cleanEmail) return;

    setBusy(true);
    setFeedback('');
    try {
      await saveDoctorLicense({
        email: cleanEmail,
        full_name: form.full_name.trim(),
        expires_at: form.expires_at || null,
        billing_profile: form.billing_profile,
        notes: form.notes.trim(),
        status: 'active',
      });
      setForm({
        email: '',
        full_name: '',
        expires_at: addDaysIso(null, 30),
        billing_profile: 'none',
        notes: '',
      });
      setFeedback(`Licenza salvata per ${cleanEmail}.`);
      await loadList();
    } catch (err) {
      setFeedback(`Errore salvataggio: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  const handleQuickUpdate = async (id, patch, okMsg) => {
    setBusy(true);
    setFeedback('');
    try {
      await updateDoctorLicense({ id, ...patch });
      setFeedback(okMsg);
      await loadList();
    } catch (err) {
      setFeedback(`Errore aggiornamento: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (lic) => {
    if (!window.confirm(`Eliminare la licenza di ${lic.email}?`)) return;
    setBusy(true);
    setFeedback('');
    try {
      await deleteDoctorLicense(lic.id);
      setFeedback(`Licenza rimossa per ${lic.email}.`);
      await loadList();
    } catch (err) {
      setFeedback(`Errore eliminazione: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      {/* Form creazione / aggiornamento rapido medico */}
      <form onSubmit={handleCreate} className="card">
        <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
          <UserPlus size={18} /> Aggiungi o Aggiorna Medico
        </h2>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10, marginBottom: 10 }}>
          <input
            type="email"
            placeholder="Email Google del medico *"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            required
            style={{ padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
          />
          <input
            type="text"
            placeholder="Nome e Cognome (es. Dott. Mario Rossi)"
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            style={{ padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
          />
          <div>
            <input
              type="date"
              title="Scadenza licenza (lascia vuoto per illimitata)"
              value={form.expires_at}
              onChange={(e) => setForm({ ...form, expires_at: e.target.value })}
              style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
            />
          </div>
          <select
            value={form.billing_profile}
            onChange={(e) => setForm({ ...form, billing_profile: e.target.value })}
            title="Profilo Contabilità abilitato"
            style={{ padding: 9, borderRadius: 8, border: '1px solid var(--border)', fontWeight: 600 }}
          >
            {BILLING_PROFILES.map((p) => (
              <option key={p.value} value={p.value}>
                Contabilità: {p.label}
              </option>
            ))}
          </select>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            type="text"
            placeholder="Note interne opzionali (es. Prova gratuita / Piano Annuale)"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            style={{ flex: '2 1 240px', padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
          />
          <button
            type="button"
            className="btn"
            onClick={() => setForm({ ...form, expires_at: addDaysIso(null, 30) })}
            style={{ fontSize: '0.8rem', padding: '7px 10px' }}
          >
            +30 gg
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => setForm({ ...form, expires_at: addDaysIso(null, 180) })}
            style={{ fontSize: '0.8rem', padding: '7px 10px' }}
          >
            +6 mesi
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => setForm({ ...form, expires_at: addDaysIso(null, 365) })}
            style={{ fontSize: '0.8rem', padding: '7px 10px' }}
          >
            +1 anno
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => setForm({ ...form, expires_at: '' })}
            style={{ fontSize: '0.8rem', padding: '7px 10px' }}
          >
            Illimitata
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            <KeyRound size={15} /> {busy ? 'Salvataggio...' : 'Salva licenza'}
          </button>
        </div>

        {feedback && <p style={{ marginTop: 10, fontSize: '0.86rem', fontWeight: 500 }}>{feedback}</p>}
      </form>

      {/* Elenco medici */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <KeyRound size={18} /> Medici Autorizzati ({licenses.length})
          </h2>
          <button type="button" className="btn" onClick={loadList} disabled={loading}>
            <RefreshCw size={14} /> Aggiorna
          </button>
        </div>

        {loading ? (
          <p className="muted">Caricamento licenze da Supabase...</p>
        ) : licenses.length === 0 ? (
          <p className="muted">Nessuna licenza presente.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {licenses.map((lic) => {
              const isOwner = lic.role === 'owner';
              const isActive = lic.status === 'active';
              const profile = lic.billing_profile || (lic.pro_billing ? 'intramoenia' : 'none');
              const isExpired =
                !isOwner &&
                lic.expires_at &&
                new Date(`${lic.expires_at}T23:59:59`).getTime() < Date.now();

              return (
                <div
                  key={lic.id}
                  style={{
                    padding: '12px 14px',
                    border: '1px solid var(--border)',
                    borderRadius: 10,
                    background: isOwner ? '#f8fafc' : '#ffffff',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10 }}>
                    <div>
                      <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span>{lic.full_name || lic.email}</span>
                        {isOwner ? (
                          <span className="badge ok">MASTER</span>
                        ) : !isActive ? (
                          <span className="badge" style={{ background: '#fef2f2', color: '#b91c1c', borderColor: '#fecaca' }}>
                            SOSPESO
                          </span>
                        ) : isExpired ? (
                          <span className="badge" style={{ background: '#fffbeb', color: '#b45309', borderColor: '#fde68a' }}>
                            SCADUTA
                          </span>
                        ) : (
                          <span className="badge ok">ATTIVA</span>
                        )}
                        <span
                          className="badge"
                          style={{
                            ...getProfileBadgeStyle(profile),
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                          }}
                        >
                          <Receipt size={12} /> {getProfileLabel(profile)}
                        </span>
                      </div>

                      <div className="muted" style={{ fontSize: '0.83rem', marginTop: 3, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                        <span>{lic.email}</span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <Calendar size={12} /> Scadenza: <strong>{lic.expires_at || 'Illimitata'}</strong>
                        </span>
                        {lic.notes && <span>Note: {lic.notes}</span>}
                      </div>
                    </div>

                    {!isOwner && (
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                        {/* Scelta profilo contabile del medico */}
                        <select
                          value={profile}
                          disabled={busy}
                          onChange={(e) =>
                            handleQuickUpdate(
                              lic.id,
                              { billing_profile: e.target.value },
                              `Profilo contabile aggiornato per ${lic.email}.`
                            )
                          }
                          title="Scegli il profilo contabilità per questo medico"
                          style={{
                            padding: '6px 8px',
                            borderRadius: 6,
                            border: '1px solid var(--border)',
                            fontSize: '0.8rem',
                            fontWeight: 600,
                          }}
                        >
                          {BILLING_PROFILES.map((p) => (
                            <option key={p.value} value={p.value}>
                              {p.label}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          className="btn"
                          disabled={busy}
                          onClick={() =>
                            handleQuickUpdate(
                              lic.id,
                              { expires_at: addDaysIso(lic.expires_at, 30), status: 'active' },
                              `Licenza estesa di +30 giorni per ${lic.email}.`
                            )
                          }
                          style={{ padding: '6px 9px', fontSize: '0.78rem' }}
                        >
                          +30gg
                        </button>
                        <button
                          type="button"
                          className="btn"
                          disabled={busy}
                          onClick={() =>
                            handleQuickUpdate(
                              lic.id,
                              { expires_at: addDaysIso(lic.expires_at, 365), status: 'active' },
                              `Licenza estesa di +1 anno per ${lic.email}.`
                            )
                          }
                          style={{ padding: '6px 9px', fontSize: '0.78rem' }}
                        >
                          +1 anno
                        </button>
                        <button
                          type="button"
                          className="btn"
                          disabled={busy}
                          onClick={() =>
                            handleQuickUpdate(
                              lic.id,
                              { status: isActive ? 'suspended' : 'active' },
                              isActive ? `Account sospeso: ${lic.email}` : `Account riattivato: ${lic.email}`
                            )
                          }
                          title={isActive ? 'Sospendi account' : 'Riattiva account'}
                          style={{ padding: '6px 8px' }}
                        >
                          {isActive ? <PauseCircle size={15} /> : <PlayCircle size={15} />}
                        </button>
                        <button
                          type="button"
                          className="btn"
                          disabled={busy}
                          onClick={() => handleDelete(lic)}
                          title="Elimina licenza"
                          style={{ padding: '6px 8px' }}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
