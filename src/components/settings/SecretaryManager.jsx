import React, { useEffect, useState } from 'react';
import { UserPlus, Trash2, ShieldCheck, KeyRound, Copy, Link2, CheckCircle2 } from 'lucide-react';
import { canAddSecretary, getMaxSecretariesForDoctor } from '../../config/rolesConfig.js';
import { isDriveConnected } from '../../engine/googleDrive.js';
import {
  getDoctorDelegationStatus,
  requestDriveDelegationCode,
  saveDriveDelegation,
  addSecretaryAccount,
  removeSecretaryAccount,
} from '../../engine/secretaryClient.js';

export default function SecretaryManager({ doctorEmail, secretaries = [], locations = [], onChange }) {
  const [list, setList] = useState(secretaries);
  const [delegationActive, setDelegationActive] = useState(false);
  const [delegationDate, setDelegationDate] = useState(null);
  const [email, setEmail] = useState('');
  const [locationName, setLocationName] = useState('');
  const [busy, setBusy] = useState(false);
  const [busyDel, setBusyDel] = useState(false);
  const [feedback, setFeedback] = useState('');

  const maxAllowed = getMaxSecretariesForDoctor(doctorEmail);
  const allowedToAdd = canAddSecretary(doctorEmail, list.length);

  const loadStatus = async () => {
    if (!isDriveConnected()) return;
    try {
      const data = await getDoctorDelegationStatus();
      setDelegationActive(Boolean(data.delegationActive));
      setDelegationDate(data.delegationUpdatedAt);
      setList(data.secretaries || []);
      onChange(data.secretaries || []);
    } catch {
      // ignore se tabelle non ancora create
    }
  };

  useEffect(() => {
    loadStatus();
  }, []);

  const handleActivateDelegation = async () => {
    setBusyDel(true);
    setFeedback('');
    try {
      const code = await requestDriveDelegationCode();
      const savedSettings = JSON.parse(localStorage.getItem('mariapp_studio_settings') || '{}');
      await saveDriveDelegation({
        code,
        doctorName: savedSettings.doctorName || doctorEmail,
        locations,
      });
      setDelegationActive(true);
      setDelegationDate(new Date().toISOString());
      setFeedback('Delega Drive attivata! Ora le segreterie accreditate salvano direttamente nel tuo Google Drive (zero dati sui server).');
    } catch (err) {
      setFeedback(`Errore delega: ${err.message}`);
    } finally {
      setBusyDel(false);
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !allowedToAdd) return;

    setBusy(true);
    setFeedback('');
    try {
      await addSecretaryAccount({
        secretaryEmail: cleanEmail,
        locationName,
      });
      setEmail('');
      setFeedback('Segreteria accreditata! Copia il link e il codice qui sotto per fargli aprire l’Agenda (non serve Gmail).');
      await loadStatus();
    } catch (err) {
      setFeedback(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (id) => {
    setFeedback('');
    try {
      await removeSecretaryAccount(id);
      await loadStatus();
      setFeedback('Accesso segreteria revocato istantaneamente.');
    } catch (err) {
      setFeedback(err.message);
    }
  };

  const handleCopyInvite = async (sec) => {
    const base = window.location.origin;
    const docMail = sec.doctor_email || doctorEmail;
    const url = `${base}/?sec=${encodeURIComponent(sec.secretary_email)}&doc=${encodeURIComponent(docMail)}`;
    const text = `Accesso Agenda MariApp (Solo Prenotazioni)\nLink: ${url}\nEmail segreteria: ${sec.secretary_email}\nEmail medico: ${docMail}\nCodice di accesso: ${sec.access_code}`;
    await navigator.clipboard.writeText(text).catch(() => {});
    setFeedback(`Link e codice copiati per ${sec.secretary_email}! Puoi incollarli su WhatsApp o email.`);
  };

  return (
    <div className="card">
      <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <ShieldCheck size={18} /> Segreteria senza Gmail (Solo Agenda sul tuo Drive)
      </h2>
      <p className="muted" style={{ marginBottom: 12 }}>
        La segretaria accede con <strong>qualsiasi email</strong> e il suo codice personale: vede solo l’Agenda e salva direttamente nel tuo Google Drive (zero dati clinici sui server).
        Limite account: <strong>{maxAllowed === Infinity ? 'Illimitate' : `massimo ${maxAllowed}`}</strong>.
      </p>

      {/* Passo 1: Stato Delega Drive */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
          padding: '10px 14px',
          borderRadius: 8,
          background: delegationActive ? '#f0fdf4' : '#fffbeb',
          border: delegationActive ? '1px solid #bbf7d0' : '1px solid #fde68a',
          marginBottom: 14,
        }}
      >
        <div style={{ fontSize: '0.84rem' }}>
          {delegationActive ? (
            <span style={{ color: '#15803d', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <CheckCircle2 size={15} /> Delega Drive attiva
              {delegationDate ? ` (aggiornata il ${new Date(delegationDate).toLocaleDateString('it-IT')})` : ''}
            </span>
          ) : (
            <span style={{ color: '#b45309', fontWeight: 600 }}>
              Passo 1: attiva la Delega Drive per consentire alla segretaria di scrivere nella tua Agenda.
            </span>
          )}
        </div>
        <button type="button" className="btn btn-primary" onClick={handleActivateDelegation} disabled={busyDel} style={{ padding: '7px 12px', fontSize: '0.82rem' }}>
          <Link2 size={14} /> {busyDel ? 'Autorizzazione...' : delegationActive ? 'Rinnova Delega Drive' : 'Attiva Delega Drive'}
        </button>
      </div>

      {/* Elenco segreterie accreditate */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
        {list.length === 0 && <p className="muted">Nessuna segreteria accreditata.</p>}
        {list.map((sec) => (
          <div
            key={sec.id}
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
              <div style={{ fontWeight: 600 }}>{sec.secretary_email}</div>
              <div className="muted" style={{ fontSize: '0.82rem' }}>
                Sede: <strong>{sec.location_name || 'Tutte le sedi'}</strong> · Codice:{' '}
                <code style={{ fontWeight: 700, color: '#0f172a', background: '#f1f5f9', padding: '1px 6px', borderRadius: 4 }}>
                  {sec.access_code}
                </code>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className="btn"
                onClick={() => handleCopyInvite(sec)}
                style={{ padding: '6px 10px', fontSize: '0.8rem' }}
              >
                <Copy size={14} /> Copia invito
              </button>
              <button type="button" className="btn" onClick={() => handleRemove(sec.id)} title="Revoca accesso">
                <Trash2 size={15} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Form aggiunta segreteria */}
      {allowedToAdd ? (
        <form onSubmit={handleAdd} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input
            type="email"
            placeholder="Email della segretaria (anche non-Gmail)"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            style={{ flex: '2 1 220px', padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
          />
          <select
            value={locationName}
            onChange={(e) => setLocationName(e.target.value)}
            style={{ flex: '1 1 160px', padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
          >
            <option value="">Tutte le sedi</option>
            {locations.map((l) => (
              <option key={l.id} value={l.name}>{l.name}</option>
            ))}
          </select>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            <UserPlus size={16} /> {busy ? 'Creazione...' : 'Accredita segreteria'}
          </button>
        </form>
      ) : (
        <p className="muted" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <KeyRound size={14} /> Limite di 1 segreteria raggiunto. Rimuovi quella attuale per sostituirla.
        </p>
      )}

      {feedback && <p style={{ marginTop: 10, fontSize: '0.85rem' }}>{feedback}</p>}
    </div>
  );
}
