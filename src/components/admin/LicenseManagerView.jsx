import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  UserPlus,
  RefreshCw,
  PauseCircle,
  PlayCircle,
  Trash2,
  CalendarPlus,
  Receipt,
} from 'lucide-react';
import {
  listAllLicenses,
  saveDoctorLicense,
  updateDoctorLicense,
  deleteDoctorLicense,
} from '../../engine/licenseClient.js';

function addDaysIso(baseDateStr, days) {
  const base = baseDateStr ? new Date(`${baseDateStr}T12:00:00Z`) : new Date();
  const start = base.getTime() < Date.now() ? new Date() : base;
  start.setDate(start.getDate() + days);
  return start.toISOString().slice(0, 10);
}

function formatDateIt(iso) {
  if (!iso) return 'Senza scadenza';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function getLicenseBadge(lic) {
  if (lic.role === 'owner') return { label: 'Owner', bg: '#e0f2fe', color: '#0369a1' };
  if (lic.status !== 'active') return { label: 'Sospesa', bg: '#fef2f2', color: '#b91c1c' };
  if (!lic.expires_at) return { label: 'Attiva (Illimitata)', bg: '#f0fdf4', color: '#15803d' };

  const today = new Date().toISOString().slice(0, 10);
  if (lic.expires_at < today) return { label: 'Scaduta', bg: '#fef2f2', color: '#b91c1c' };

  const days = Math.ceil((new Date(`${lic.expires_at}T23:59:59Z`).getTime() - Date.now()) / 86400000);
  if (days <= 15) return { label: `In scadenza (${days} gg)`, bg: '#fffbeb', color: '#b45309' };
  return { label: `Attiva (${days} gg)`, bg: '#f0fdf4', color: '#15803d' };
}

export default function LicenseManagerView() {
  const [licenses, setLicenses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [expiresAt, setExpiresAt] = useState(() => addDaysIso('', 365));
  const [proBilling, setProBilling] = useState(false);
  const [notes, setNotes] = useState('');

  const load = async () => {
    setLoading(true);
    setMsg('');
    try {
      const list = await listAllLicenses();
      setLicenses(list);
    } catch (err) {
      setMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSaving(true);
    setMsg('');
    try {
      await saveDoctorLicense({
        email: email.trim().toLowerCase(),
        fullName: fullName.trim(),
        status: 'active',
        expiresAt: expiresAt || null,
        proBilling,
        notes: notes.trim(),
      });
      setEmail('');
      setFullName('');
      setProBilling(false);
      setNotes('');
      setMsg('Licenza medico salvata su Supabase. Ricorda di aggiungerlo anche in Test users su Google Cloud finché l’app è in beta.');
      await load();
    } catch (err) {
      setMsg(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleExtend = async (lic, days) => {
    setMsg('');
    try {
      const nextDate = addDaysIso(lic.expires_at, days);
      await updateDoctorLicense({ id: lic.id, status: 'active', expiresAt: nextDate });
      setMsg(`Licenza di ${lic.email} rinnovata fino al ${formatDateIt(nextDate)}.`);
      await load();
    } catch (err) {
      setMsg(err.message);
    }
  };

  const handleToggleProBilling = async (lic) => {
    setMsg('');
    try {
      const nextVal = !Boolean(lic.pro_billing);
      await updateDoctorLicense({ id: lic.id, proBilling: nextVal });
      setMsg(
        `Modulo Pro Contabilità ${nextVal ? 'ATTIVATO' : 'DISATTIVATO'} per ${lic.email}.`
      );
      await load();
    } catch (err) {
      setMsg(err.message);
    }
  };

  const handleToggleStatus = async (lic) => {
    setMsg('');
    try {
      const nextStatus = lic.status === 'active' ? 'suspended' : 'active';
      await updateDoctorLicense({ id: lic.id, status: nextStatus });
      await load();
    } catch (err) {
      setMsg(err.message);
    }
  };

  const handleDelete = async (lic) => {
    if (!window.confirm(`Eliminare la licenza di ${lic.email}?`)) return;
    setMsg('');
    try {
      await deleteDoctorLicense(lic.id);
      await load();
    } catch (err) {
      setMsg(err.message);
    }
  };

  return (
    <div>
      <div className="card">
        <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <UserPlus size={18} /> Nuova Licenza Medico
        </h2>
        <p className="muted" style={{ marginBottom: 12 }}>
          Ogni medico autorizzato accede con la propria Gmail, inserisce la propria chiave Gemini e archivia sul proprio Google Drive personale.
        </p>

        <form onSubmit={handleCreate} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 10 }}>
          <input
            type="email"
            placeholder="Email Gmail del medico *"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            style={{ padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
          />
          <input
            type="text"
            placeholder="Nome e Cognome (es. Dott. Rossi)"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            style={{ padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
          />
          <input
            type="date"
            title="Data di scadenza (vuoto = illimitata)"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
            style={{ padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
          />
          <input
            type="text"
            placeholder="Note (es. Piano annuale / Prova)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            style={{ padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
          />

          <label
            style={{
              gridColumn: '1 / -1',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              fontSize: '0.86rem',
              fontWeight: 600,
              padding: '8px 12px',
              borderRadius: 8,
              background: proBilling ? '#eff6ff' : '#f8fafc',
              border: proBilling ? '1px solid #93c5fd' : '1px solid var(--border)',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={proBilling}
              onChange={(e) => setProBilling(e.target.checked)}
            />
            <Receipt size={15} /> Abilita modulo Pro Contabilità / Ricevute (add-on a pagamento)
          </label>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', gridColumn: '1 / -1', alignItems: 'center' }}>
            <span className="muted" style={{ fontSize: '0.8rem' }}>Scadenza rapida:</span>
            <button type="button" className="btn" onClick={() => setExpiresAt(addDaysIso('', 30))} style={{ padding: '5px 10px', fontSize: '0.78rem' }}>
              +30 gg
            </button>
            <button type="button" className="btn" onClick={() => setExpiresAt(addDaysIso('', 180))} style={{ padding: '5px 10px', fontSize: '0.78rem' }}>
              +6 mesi
            </button>
            <button type="button" className="btn" onClick={() => setExpiresAt(addDaysIso('', 365))} style={{ padding: '5px 10px', fontSize: '0.78rem' }}>
              +1 anno
            </button>
            <button type="button" className="btn" onClick={() => setExpiresAt('')} style={{ padding: '5px 10px', fontSize: '0.78rem' }}>
              Illimitata
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving} style={{ marginLeft: 'auto' }}>
              <UserPlus size={15} /> {saving ? 'Salvataggio...' : 'Attiva licenza'}
            </button>
          </div>
        </form>
        {msg && <p style={{ marginTop: 10, fontSize: '0.86rem' }}>{msg}</p>}
      </div>

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={18} /> Medici Autorizzati ({licenses.length})
          </h2>
          <button type="button" className="btn" onClick={load} disabled={loading} style={{ padding: '6px 10px', fontSize: '0.82rem' }}>
            <RefreshCw size={14} /> {loading ? 'Aggiorno...' : 'Aggiorna'}
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {licenses.map((lic) => {
            const badge = getLicenseBadge(lic);
            const isOwnerRow = lic.role === 'owner';
            const hasPro = isOwnerRow || Boolean(lic.pro_billing);
            return (
              <div
                key={lic.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 10,
                  padding: '12px 14px',
                  border: '1px solid var(--border)',
                  borderRadius: 10,
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong>{lic.full_name || lic.email}</strong>
                    <span
                      style={{
                        padding: '2px 9px',
                        borderRadius: 999,
                        fontSize: '0.74rem',
                        fontWeight: 600,
                        background: badge.bg,
                        color: badge.color,
                      }}
                    >
                      {badge.label}
                    </span>
                    <span
                      style={{
                        padding: '2px 9px',
                        borderRadius: 999,
                        fontSize: '0.74rem',
                        fontWeight: 600,
                        background: hasPro ? '#ede9fe' : '#f1f5f9',
                        color: hasPro ? '#6d28d9' : '#64748b',
                      }}
                    >
                      {hasPro ? 'PRO Contabilità' : 'Piano Base'}
                    </span>
                  </div>
                  <div className="muted" style={{ fontSize: '0.82rem', marginTop: 2 }}>
                    {lic.email} · Scadenza: <strong>{formatDateIt(lic.expires_at)}</strong>
                    {lic.notes ? ` · ${lic.notes}` : ''}
                  </div>
                </div>

                {!isOwnerRow && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className={`btn ${hasPro ? 'btn-primary' : ''}`}
                      onClick={() => handleToggleProBilling(lic)}
                      title={hasPro ? 'Disattiva modulo Pro Contabilità' : 'Sblocca modulo Pro Contabilità'}
                      style={{ padding: '6px 9px', fontSize: '0.78rem' }}
                    >
                      <Receipt size={14} /> {hasPro ? 'Pro Attivo' : 'Sblocca Pro'}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => handleExtend(lic, 30)}
                      title="Rinnova +30 giorni"
                      style={{ padding: '6px 9px', fontSize: '0.78rem' }}
                    >
                      <CalendarPlus size={14} /> +30gg
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => handleExtend(lic, 365)}
                      title="Rinnova +1 anno"
                      style={{ padding: '6px 9px', fontSize: '0.78rem' }}
                    >
                      <CalendarPlus size={14} /> +1a
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => handleToggleStatus(lic)}
                      title={lic.status === 'active' ? 'Sospendi' : 'Riattiva'}
                      style={{ padding: '6px 9px', fontSize: '0.78rem' }}
                    >
                      {lic.status === 'active' ? <PauseCircle size={14} /> : <PlayCircle size={14} />}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => handleDelete(lic)}
                      title="Elimina"
                      style={{ padding: '6px 9px' }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
