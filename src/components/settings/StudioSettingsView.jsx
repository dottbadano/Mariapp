import React, { useEffect, useState } from 'react';
import { Key, CheckCircle2, Save } from 'lucide-react';
import LetterheadBuilder from './LetterheadBuilder.jsx';
import ClinicLocationsManager from './ClinicLocationsManager.jsx';
import ServiceTariffManager, { DEFAULT_SERVICES } from './ServiceTariffManager.jsx';
import SecretaryManager from './SecretaryManager.jsx';
import { isDriveConnected, saveJsonFile } from '../../engine/googleDrive.js';

export default function StudioSettingsView({ settings, onSaveSettings }) {
  const [form, setForm] = useState(() => ({
    ...settings,
    services: Array.isArray(settings.services) && settings.services.length
      ? settings.services
      : DEFAULT_SERVICES,
    geminiApiKey:
      settings.geminiApiKey || localStorage.getItem('mariapp_gemini_api_key') || '',
  }));
  const [verifyingKey, setVerifyingKey] = useState(false);
  const [keyFeedback, setKeyFeedback] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState('');

  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      ...settings,
      services: Array.isArray(settings.services) && settings.services.length
        ? settings.services
        : prev.services?.length
        ? prev.services
        : DEFAULT_SERVICES,
      geminiApiKey:
        settings.geminiApiKey ||
        prev.geminiApiKey ||
        localStorage.getItem('mariapp_gemini_api_key') ||
        '',
    }));
  }, [settings]);

  const handleVerifyKey = async () => {
    const key = (form.geminiApiKey || '').trim();
    if (!key) {
      setKeyFeedback('Inserisci prima la tua chiave API Gemini (inizia con AIza...).');
      return;
    }
    setVerifyingKey(true);
    setKeyFeedback('');
    try {
      const res = await fetch('/api/gemini', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-gemini-api-key': key,
        },
        body: JSON.stringify({
          prompt: 'Rispondi solo con: OK',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Errore (${res.status})`);
      localStorage.setItem('mariapp_gemini_api_key', key);
      setKeyFeedback(`Chiave valida! Modello attivo rilevato: ${data.model || 'gemini'}`);
    } catch (err) {
      setKeyFeedback(`Verifica fallita: ${err.message}`);
    } finally {
      setVerifyingKey(false);
    }
  };

  const handleSaveAll = async () => {
    setSaving(true);
    setSaveFeedback('');
    try {
      const cleaned = {
        ...form,
        geminiApiKey: (form.geminiApiKey || '').trim(),
        services: Array.isArray(form.services) ? form.services : DEFAULT_SERVICES,
      };
      onSaveSettings(cleaned);
      localStorage.setItem('mariapp_studio_settings', JSON.stringify(cleaned));
      if (cleaned.geminiApiKey) {
        localStorage.setItem('mariapp_gemini_api_key', cleaned.geminiApiKey);
      }

      if (isDriveConnected()) {
        await saveJsonFile('studio_settings.json', cleaned);
        setSaveFeedback(
          'Tutte le impostazioni (inclusi Tariffario e Carta Intestata) sono state salvate sul tuo Google Drive.'
        );
      } else {
        setSaveFeedback('Impostazioni salvate in locale.');
      }
    } catch (err) {
      setSaveFeedback(`Errore salvataggio Drive: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      {/* 1. Chiave Gemini Personale (BYOK) */}
      <div className="card">
        <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Key size={18} /> Chiave Gemini Personale (BYOK)
        </h2>
        <p className="muted" style={{ marginBottom: 10 }}>
          La chiave viene salvata esclusivamente sul tuo Google Drive personale (in{' '}
          <code>studio_settings.json</code>) e non è mai visibile alla segreteria.
        </p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input
            type="password"
            placeholder="Incolla qui la tua Gemini API Key (AIza...)"
            value={form.geminiApiKey || ''}
            onChange={(e) => setForm({ ...form, geminiApiKey: e.target.value })}
            style={{ flex: '2 1 260px', padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
          />
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleVerifyKey}
            disabled={verifyingKey}
          >
            <CheckCircle2 size={15} /> {verifyingKey ? 'Verifica...' : 'Verifica chiave'}
          </button>
        </div>
        {keyFeedback && <p style={{ marginTop: 8, fontSize: '0.85rem' }}>{keyFeedback}</p>}
      </div>

      {/* 2. Carta Intestata & Timbro Firma */}
      <LetterheadBuilder form={form} onChange={setForm} />

      {/* 3. Sedi e Indirizzi Ambulatori */}
      <ClinicLocationsManager
        locations={form.locations || []}
        onChange={(locations) => setForm({ ...form, locations })}
      />

      {/* 4. Tariffario Prestazioni */}
      <ServiceTariffManager
        services={form.services || DEFAULT_SERVICES}
        onChange={(services) => setForm({ ...form, services })}
      />

      {/* 5. Segreteria senza Gmail (Solo Agenda sul tuo Drive) */}
      <SecretaryManager
        doctorEmail={form.email || ''}
        secretaries={form.secretaries || []}
        locations={form.locations || []}
        onChange={(secretaries) => setForm({ ...form, secretaries })}
      />

      {/* Salvataggio globale */}
      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ fontSize: '0.86rem' }}>
          {saveFeedback ? (
            <strong>{saveFeedback}</strong>
          ) : (
            <span className="muted">
              Ricorda di cliccare qui dopo aver modificato il Tariffario, le Sedi o la Carta Intestata.
            </span>
          )}
        </div>
        <button type="button" className="btn btn-primary" onClick={handleSaveAll} disabled={saving}>
          <Save size={16} /> {saving ? 'Salvataggio...' : 'Salva tutte le impostazioni'}
        </button>
      </div>
    </div>
  );
}
