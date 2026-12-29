import React, { useEffect, useRef, useState } from 'react';
import { Upload, Camera, RefreshCw, X, AlertTriangle, Check } from 'lucide-react';
import MagicLampIcon from '../icons/MagicLampIcon.jsx';
import { pullScansFromDesktopInbox } from '../../engine/scanInbox.js';
import { generateDocumentSummary } from '../../engine/aiSummary.js';

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || '').split(',')[1] || '');
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function ClinicalTextImporter({
  driveConnected,
  apiKey,
  onImportSummary,
}) {
  const fileInputRef = useRef(null);
  const camInputRef = useRef(null);
  const [attachments, setAttachments] = useState([]);
  const [pastedText, setPastedText] = useState('');
  const [summary, setSummary] = useState(null);
  const [busy, setBusy] = useState(false);
  const [genieFlash, setGenieFlash] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [msg, setMsg] = useState('');

  const syncFromPhone = async (silent = false) => {
    if (!driveConnected) return;
    if (!silent) setSyncing(true);
    try {
      const incoming = await pullScansFromDesktopInbox();
      if (incoming.length > 0) {
        setAttachments((prev) => [...prev, ...incoming]);
        setMsg(`Ricevute ${incoming.length} pagine dallo scanner del telefono.`);
      } else if (!silent) {
        setMsg('Nessuna nuova scansione in attesa dal telefono.');
      }
    } catch {
      // ignora errori temporanei in polling silenzioso
    } finally {
      if (!silent) setSyncing(false);
    }
  };

  useEffect(() => {
    if (!driveConnected) return;
    const timer = setInterval(() => syncFromPhone(true), 4000);
    return () => clearInterval(timer);
  }, [driveConnected]);

  const handleFilesSelected = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const next = [];
    for (const file of files) {
      if (file.type === 'text/plain') {
        const txt = await file.text();
        setPastedText((prev) => (prev ? `${prev}\n\n${txt}` : txt));
      } else {
        const base64 = await fileToBase64(file);
        next.push({
          id: `file-${Date.now()}-${Math.random()}`,
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          base64,
        });
      }
    }
    if (next.length) setAttachments((prev) => [...prev, ...next]);
    e.target.value = '';
  };

  const handleRunRecap = async () => {
    setGenieFlash(true);
    setTimeout(() => setGenieFlash(false), 1800);

    if (!attachments.length && !pastedText.trim()) {
      setMsg('Carica almeno un documento, una foto o incolla del testo prima di avviare il Recap.');
      return;
    }
    setBusy(true);
    setMsg('');
    try {
      const imageParts = attachments.map((a) => ({
        inlineData: { mimeType: a.mimeType, data: a.base64 },
      }));
      const result = await generateDocumentSummary({
        text: pastedText,
        imageParts,
        apiKey,
      });
      setSummary(result);
    } catch (err) {
      setMsg(`Errore Recap: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card" style={{ background: '#fafafa' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
        <h2 style={{ margin: 0, fontSize: '1.02rem' }}>Acquisizione Documenti &amp; Recap</h2>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input
            ref={camInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFilesSelected}
            style={{ display: 'none' }}
          />
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,application/pdf,.txt"
            multiple
            onChange={handleFilesSelected}
            style={{ display: 'none' }}
          />
          <button type="button" className="btn" onClick={() => camInputRef.current?.click()} style={{ padding: '6px 10px', fontSize: '0.84rem' }}>
            <Camera size={15} /> Scansiona foglio
          </button>
          <button type="button" className="btn" onClick={() => fileInputRef.current?.click()} style={{ padding: '6px 10px', fontSize: '0.84rem' }}>
            <Upload size={15} /> Carica PDF / Foto
          </button>
          {driveConnected && (
            <button type="button" className="btn" onClick={() => syncFromPhone(false)} disabled={syncing} style={{ padding: '6px 10px', fontSize: '0.84rem' }}>
              <RefreshCw size={15} /> {syncing ? 'Controllo...' : 'Ricevi da telefono'}
            </button>
          )}
        </div>
      </div>

      {attachments.length > 0 && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
          {attachments.map((att) => (
            <span key={att.id} className="badge" style={{ background: '#e2e8f0' }}>
              {att.name}
              <button
                type="button"
                onClick={() => setAttachments((prev) => prev.filter((x) => x.id !== att.id))}
                style={{ border: 'none', background: 'transparent', cursor: 'pointer', display: 'inline-flex' }}
              >
                <X size={13} />
              </button>
            </span>
          ))}
        </div>
      )}

      <textarea
        rows={2}
        value={pastedText}
        onChange={(e) => setPastedText(e.target.value)}
        placeholder="Oppure incolla qui referti o appunti clinici..."
        style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid var(--border)', marginBottom: 10 }}
      />

      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-primary" onClick={handleRunRecap} disabled={busy}>
          <MagicLampIcon size={20} active={busy || genieFlash} />
          {busy ? 'Elaborazione...' : 'Recap'}
        </button>
        {(attachments.length > 0 || pastedText || summary) && (
          <button
            type="button"
            className="btn"
            onClick={() => {
              setAttachments([]);
              setPastedText('');
              setSummary(null);
              setMsg('');
            }}
            style={{ fontSize: '0.82rem', padding: '7px 10px' }}
          >
            Svuota
          </button>
        )}
      </div>

      {msg && <p style={{ marginTop: 8, fontSize: '0.86rem' }}>{msg}</p>}

      {summary && (
        <div style={{ marginTop: 14, padding: 14, background: '#ffffff', border: '1px solid var(--border)', borderRadius: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
            <strong style={{ fontSize: '0.94rem' }}>Recap Documenti (solo uso interno a schermo)</strong>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onImportSummary(summary)}
              style={{ padding: '6px 12px', fontSize: '0.82rem' }}
            >
              <Check size={14} /> Importa dati nel referto
            </button>
          </div>

          {summary.alerts?.length > 0 && (
            <div style={{ padding: '8px 10px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 6, marginBottom: 10, fontSize: '0.86rem' }}>
              <div style={{ fontWeight: 700, color: '#991b1b', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                <AlertTriangle size={15} /> Alert fattuali (mai stampati)
              </div>
              <ul style={{ paddingLeft: 18 }}>
                {summary.alerts.map((a, i) => <li key={i}>{a}</li>)}
              </ul>
            </div>
          )}

          {summary.storiaClinica?.length > 0 && (
            <div style={{ marginBottom: 8, fontSize: '0.88rem' }}>
              <strong>Storia clinica:</strong>
              <ul style={{ paddingLeft: 18, marginTop: 2 }}>
                {summary.storiaClinica.map((s, i) => <li key={i}>{s}</li>)}
              </ul>
            </div>
          )}

          {summary.farmaci?.length > 0 && (
            <div style={{ marginBottom: 8, fontSize: '0.88rem' }}>
              <strong>Terapia domiciliare rilevata:</strong>{' '}
              {summary.farmaci.map((f) => `${f.name}${f.schedule ? ` (${f.schedule})` : ''}`).join(' · ')}
            </div>
          )}

          {summary.psa?.length > 0 && (
            <div style={{ marginBottom: 8, fontSize: '0.88rem' }}>
              <strong>PSA rilevati:</strong>{' '}
              {summary.psa.map((p) => `${p.value} ng/ml (${p.date})`).join(' · ')}
            </div>
          )}

          {summary.esamiChiave?.length > 0 && (
            <div style={{ fontSize: '0.88rem' }}>
              <strong>Esami chiave:</strong>
              <ul style={{ paddingLeft: 18, marginTop: 2 }}>
                {summary.esamiChiave.map((e, i) => <li key={i}>{e}</li>)}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
