import React, { useRef, useState } from 'react';
import {
  Camera,
  Send,
  Trash2,
  ArrowLeft,
  Shield,
  LogIn,
  RotateCw,
  Download,
  FileText,
} from 'lucide-react';
import {
  processDocumentPage,
  buildScannedPdfBlob,
} from '../../engine/scanPdfBuilder.js';
import { sendScanPdfToDesktop } from '../../engine/scanInbox.js';

export default function PhoneScannerView({
  driveConnected,
  onConnectDrive,
  onSwitchToApp,
}) {
  const inputRef = useRef(null);
  const [filterMode, setFilterMode] = useState('bw'); // 'bw' | 'color' | 'original'
  const [rotation, setRotation] = useState(0);
  const [privacyPercent, setPrivacyPercent] = useState(0);
  const [pendingFile, setPendingFile] = useState(null);
  const [pendingProcessed, setPendingProcessed] = useState(null);
  const [pages, setPages] = useState([]);
  const [sending, setSending] = useState(false);
  const [msg, setMsg] = useState('');

  const reprocess = async (file, nextFilter, nextRot, nextPrivacy) => {
    const out = await processDocumentPage(file, {
      filterMode: nextFilter,
      rotation: nextRot,
      privacyTopPercent: nextPrivacy,
    });
    setPendingProcessed(out);
  };

  const handleCapture = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMsg('');
    setPendingFile(file);
    setRotation(0);
    setPrivacyPercent(0);
    await reprocess(file, filterMode, 0, 0);
    e.target.value = '';
  };

  const handleFilterChange = async (mode) => {
    setFilterMode(mode);
    if (pendingFile) await reprocess(pendingFile, mode, rotation, privacyPercent);
  };

  const handleRotate = async () => {
    const nextRot = (rotation + 90) % 360;
    setRotation(nextRot);
    if (pendingFile) await reprocess(pendingFile, filterMode, nextRot, privacyPercent);
  };

  const handlePrivacyChange = async (val) => {
    setPrivacyPercent(val);
    if (pendingFile) await reprocess(pendingFile, filterMode, rotation, val);
  };

  const confirmPendingPage = () => {
    if (!pendingProcessed) return;
    setPages((prev) => [...prev, { id: Date.now(), ...pendingProcessed }]);
    setPendingFile(null);
    setPendingProcessed(null);
    setRotation(0);
    setPrivacyPercent(0);
  };

  const handleDownloadPdf = () => {
    if (!pages.length) return;
    const blob = buildScannedPdfBlob(pages);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `Scansione_Referto_${stamp}.pdf`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMsg(`PDF A4 (${pages.length} pagine) scaricato sul telefono.`);
  };

  const handleSendPdfToDesktop = async () => {
    if (!driveConnected) {
      setMsg('Connetti prima Google Drive per inviare il PDF al Desktop.');
      return;
    }
    if (!pages.length) return;
    setSending(true);
    setMsg('');
    try {
      const pdfBlob = buildScannedPdfBlob(pages);
      const fileName = await sendScanPdfToDesktop(pdfBlob);
      setPages([]);
      setMsg(`PDF inviato al Desktop (${fileName}). Comparirà sul PC entro pochi secondi.`);
    } catch (err) {
      setMsg(`Errore invio PDF: ${err.message}`);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="main-content" style={{ maxWidth: 560 }}>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <FileText size={20} /> Scanner PDF Documenti
          </h2>
          <button
            type="button"
            className="btn"
            onClick={onSwitchToApp}
            style={{ padding: '6px 10px', fontSize: '0.82rem' }}
          >
            <ArrowLeft size={14} /> App
          </button>
        </div>

        {!driveConnected && (
          <div style={{ marginBottom: 14 }}>
            <p className="muted" style={{ marginBottom: 8 }}>
              Accedi con Google per inviare il PDF scansionato direttamente al tuo PC.
            </p>
            <button type="button" className="btn btn-primary" onClick={onConnectDrive} style={{ width: '100%' }}>
              <LogIn size={16} /> Accedi con Google
            </button>
          </div>
        )}

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleCapture}
          style={{ display: 'none' }}
        />

        {!pendingProcessed ? (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => inputRef.current?.click()}
            style={{ width: '100%', padding: '16px', fontSize: '1rem', marginBottom: 14 }}
          >
            <Camera size={20} /> Scansiona pagina {pages.length + 1}
          </button>
        ) : (
          <div style={{ marginBottom: 14 }}>
            <img
              src={pendingProcessed.dataUrl}
              alt="Anteprima scansione"
              style={{
                width: '100%',
                borderRadius: 8,
                border: '1px solid var(--border)',
                marginBottom: 10,
                background: '#ffffff',
              }}
            />

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
              <button
                type="button"
                className={`btn ${filterMode === 'bw' ? 'btn-primary' : ''}`}
                onClick={() => handleFilterChange('bw')}
                style={{ flex: 1, padding: '7px 8px', fontSize: '0.8rem' }}
              >
                Documento B/N
              </button>
              <button
                type="button"
                className={`btn ${filterMode === 'color' ? 'btn-primary' : ''}`}
                onClick={() => handleFilterChange('color')}
                style={{ flex: 1, padding: '7px 8px', fontSize: '0.8rem' }}
              >
                Colore nitido
              </button>
              <button
                type="button"
                className={`btn ${filterMode === 'original' ? 'btn-primary' : ''}`}
                onClick={() => handleFilterChange('original')}
                style={{ flex: 1, padding: '7px 8px', fontSize: '0.8rem' }}
              >
                Originale
              </button>
              <button
                type="button"
                className="btn"
                onClick={handleRotate}
                title="Ruota 90°"
                style={{ padding: '7px 10px' }}
              >
                <RotateCw size={15} />
              </button>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.84rem', fontWeight: 600, marginBottom: 6 }}>
              <Shield size={15} /> Fascia privacy in alto: {privacyPercent}%
            </label>
            <input
              type="range"
              min="0"
              max="35"
              step="5"
              value={privacyPercent}
              onChange={(e) => handlePrivacyChange(Number(e.target.value))}
              style={{ width: '100%', marginBottom: 12 }}
            />

            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-primary" onClick={confirmPendingPage} style={{ flex: 1 }}>
                Aggiungi al PDF
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setPendingFile(null);
                  setPendingProcessed(null);
                }}
              >
                Scarta
              </button>
            </div>
          </div>
        )}

        {pages.length > 0 && (
          <div style={{ marginTop: 12 }}>
            <div style={{ fontWeight: 600, fontSize: '0.9rem', marginBottom: 8 }}>
              Pagine nel PDF ({pages.length}):
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
              {pages.map((p, idx) => (
                <div key={p.id} style={{ position: 'relative', width: 76 }}>
                  <img
                    src={p.dataUrl}
                    alt={`Pagina ${idx + 1}`}
                    style={{
                      width: 76,
                      height: 102,
                      objectFit: 'cover',
                      borderRadius: 6,
                      border: '1px solid var(--border)',
                      background: '#ffffff',
                    }}
                  />
                  <span
                    style={{
                      position: 'absolute',
                      bottom: 4,
                      left: 4,
                      background: 'rgba(17,24,39,0.8)',
                      color: '#fff',
                      fontSize: '0.7rem',
                      padding: '1px 5px',
                      borderRadius: 4,
                    }}
                  >
                    {idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPages((prev) => prev.filter((x) => x.id !== p.id))}
                    style={{
                      position: 'absolute',
                      top: 2,
                      right: 2,
                      background: '#111827',
                      color: '#fff',
                      border: 'none',
                      borderRadius: 4,
                      padding: 3,
                      cursor: 'pointer',
                    }}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSendPdfToDesktop}
                disabled={sending}
                style={{ width: '100%', padding: '14px' }}
              >
                <Send size={17} />{' '}
                {sending ? 'Creazione e invio PDF...' : `Crea PDF (${pages.length} pag.) e Invia al Desktop`}
              </button>

              <button
                type="button"
                className="btn"
                onClick={handleDownloadPdf}
                style={{ width: '100%', padding: '11px' }}
              >
                <Download size={16} /> Scarica PDF sul telefono
              </button>
            </div>
          </div>
        )}

        {msg && <p style={{ marginTop: 12, fontSize: '0.88rem' }}>{msg}</p>}
      </div>
    </div>
  );
}
