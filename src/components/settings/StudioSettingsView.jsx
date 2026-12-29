import React, { useState } from 'react';
import { KeyRound, Save, CheckCircle2, ExternalLink } from 'lucide-react';
import ClinicLocationsManager from './ClinicLocationsManager.jsx';
import SecretaryManager from './SecretaryManager.jsx';
import { getStoredClientId, isDriveConnected, saveJsonFile } from '../../engine/googleDrive.js';

export default function StudioSettingsView({ settings, onSaveSettings }) {
  const [form, setForm] = useState(settings);
  const [clientId, setClientId] = useState(getStoredClientId());
  const [geminiKey, setGeminiKey] = useState(
    settings.geminiApiKey || localStorage.getItem('mariapp_gemini_api_key') || ''
  );
  const [verifyMsg, setVerifyMsg] = useState('');
  const [saveMsg, setSaveMsg] = useState('');
  const [verifying, setVerifying] = useState(false);

  const handleVerifyKey = async () => {
    if (!geminiKey.trim()) {
      setVerifyMsg('Incolla prima la tua chiave API di Google AI Studio.');
      return;
    }
    setVerifying(true);
    setVerifyMsg('');
    try {
      const res = await fetch('/api/gemini', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-gemini-api-key': geminiKey.trim(),
        },
        body: JSON.stringify({ action: 'verify' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Verifica fallita');
      localStorage.setItem('mariapp_gemini_api_key', geminiKey.trim());
      setVerifyMsg(`Chiave valida! Modello attivo rilevato: ${data.primaryModel}`);
    } catch (err) {
      setVerifyMsg(`Errore verifica: ${err.message}`);
    } finally {
      setVerifying(false);
    }
  };

  const handleSaveAll = async () => {
    setSaveMsg('');
    if (clientId.trim()) {
      localStorage.setItem('mariapp_google_client_id', clientId.trim());
    }
    if (geminiKey.trim()) {
      localStorage.setItem('mariapp_gemini_api_key', geminiKey.trim());
    }
    const updated = { ...form, geminiApiKey: geminiKey.trim() };
    onSaveSettings(updated);
    localStorage.setItem('mariapp_studio_settings', JSON.stringify(updated));

    if (isDriveConnected()) {
      try {
        await saveJsonFile('studio_settings.json', updated);
        setSaveMsg('Impostazioni salvate localmente e sincronizzate su Google Drive.');
      } catch (err) {
        setSaveMsg(`Salvate in locale. Errore sync Drive: ${err.message}`);
      }
    } else {
      setSaveMsg('Impostazioni salvate sul dispositivo. Connetti Google Drive per sincronizzarle.');
    }
  };

  return (
    <div>
      <div className="card">
        <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <KeyRound size={18} /> Chiave Gemini Personale (BYOK) & Google Drive
        </h2>
        <p className="muted" style={{ marginBottom: 12 }}>
          La chiave viene salvata nel tuo Google Drive personale e non resta mai sui server.
        </p>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
          <a
            href="https://aistudio.google.com/app/apikey"
            target="_blank"
            rel="noreferrer"
            className="btn"
          >
            <ExternalLink size={15} /> 1. Crea chiave su Google AI Studio
          </a>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
          <input
            type="password"
            placeholder="Incolla qui la tua Gemini API Key (AIza...)"
            value={geminiKey}
            onChange={(e) => setGeminiKey(e.target.value)}
            style={{ flex: '1 1 280px', padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
          />
          <button type="button" className="btn btn-primary" onClick={handleVerifyKey} disabled={verifying}>
            <CheckCircle2 size={16} /> {verifying ? 'Verifica...' : '2. Verifica chiave'}
          </button>
        </div>
        {verifyMsg && <p style={{ fontSize: '0.86rem', marginBottom: 12 }}>{verifyMsg}</p>}

        <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: 4 }}>
          Google OAuth Client ID (opzionale se già impostato su Vercel)
        </label>
        <input
          type="text"
          placeholder="xxxx.apps.googleusercontent.com"
          value={clientId}
          onChange={(e) => setClientId(e.target.value)}
          style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
        />
      </div>

      <div className="card">
        <h2>Intestazione Referto & Modalità Stampa</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10, marginTop: 10 }}>
          <input
            type="text"
            placeholder="Nome Medico"
            value={form.doctorName}
            onChange={(e) => setForm({ ...form, doctorName: e.target.value })}
            style={{ padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
          />
          <input
            type="text"
            placeholder="Specializzazione"
            value={form.specialty}
            onChange={(e) => setForm({ ...form, specialty: e.target.value })}
            style={{ padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
          />
          <input
            type="text"
            placeholder="Struttura / Affiliazione"
            value={form.affiliation}
            onChange={(e) => setForm({ ...form, affiliation: e.target.value })}
            style={{ padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
          />
          <input
            type="text"
            placeholder="Telefono"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            style={{ padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
          />
          <input
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            style={{ padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
          />
          <input
            type="text"
            placeholder="Ordine Medici (es. OMGE 15162)"
            value={form.orderCode}
            onChange={(e) => setForm({ ...form, orderCode: e.target.value })}
            style={{ padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
          />
        </div>

        <div style={{ marginTop: 14 }}>
          <label style={{ fontSize: '0.85rem', fontWeight: 600, display: 'block', marginBottom: 4 }}>
            Modalità carta intestata PDF
          </label>
          <select
            value={form.printMode}
            onChange={(e) => setForm({ ...form, printMode: e.target.value })}
            style={{ padding: 9, borderRadius: 8, border: '1px solid var(--border)', minWidth: 260 }}
          >
            <option value="digital_header">Carta intestata digitale con logo GMB</option>
            <option value="text_only">Solo intestazione testuale</option>
            <option value="preprinted">Foglio prestampato fisico (margini mm)</option>
          </select>
        </div>
      </div>

      <ClinicLocationsManager
        locations={form.locations || []}
        onChange={(locations) => setForm({ ...form, locations })}
      />

      <SecretaryManager
        doctorEmail={form.email}
        secretaries={form.secretaries || []}
        locations={form.locations || []}
        onChange={(secretaries) => setForm({ ...form, secretaries })}
      />

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-primary" onClick={handleSaveAll}>
          <Save size={16} /> Salva tutte le impostazioni
        </button>
        {saveMsg && <span style={{ fontSize: '0.9rem' }}>{saveMsg}</span>}
      </div>
    </div>
  );
}
