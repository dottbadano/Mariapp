import React, { useRef, useState } from 'react';
import { Camera, Send, Trash2, ArrowLeft, Shield, LogIn } from 'lucide-react';
import { sendScansToDesktop } from '../../engine/scanInbox.js';

function processScanImage(file, privacyTopPercent = 0) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const maxDim = 1600;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.round(img.width * scale);
      const h = Math.round(img.height * scale);

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.filter = 'contrast(1.15) brightness(1.03)';
      ctx.drawImage(img, 0, 0, w, h);
      ctx.filter = 'none';

      if (privacyTopPercent > 0) {
        const maskH = Math.round((h * privacyTopPercent) / 100);
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, w, maskH);
      }

      URL.revokeObjectURL(url);
      canvas.toBlob(
        (blob) => {
          if (!blob) return reject(new Error('Errore compressione immagine'));
          resolve({ blob, previewUrl: URL.createObjectURL(blob) });
        },
        'image/jpeg',
        0.82
      );
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

export default function PhoneScannerView({
  driveConnected,
  onConnectDrive,
  onSwitchToApp,
}) {
  const inputRef = useRef(null);
  const [privacyPercent, setPrivacyPercent] = useState(0);
  const [pendingFile, setPendingFile] = useState(null);
  const [pendingPreview, setPendingPreview] = useState('');
  const [pages, setPages] = useState([]);
  const [sending, setSending] = useState(false);
  const [msg, setMsg] = useState('');

  const handleCapture = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMsg('');
    setPendingFile(file);
    const { previewUrl } = await processScanImage(file, privacyPercent);
    setPendingPreview(previewUrl);
    e.target.value = '';
  };

  const handlePrivacyChange = async (val) => {
    setPrivacyPercent(val);
    if (pendingFile) {
      const { previewUrl } = await processScanImage(pendingFile, val);
      setPendingPreview(previewUrl);
    }
  };

  const confirmPendingPage = async () => {
    if (!pendingFile) return;
    const processed = await processScanImage(pendingFile, privacyPercent);
    setPages((prev) => [...prev, { id: Date.now(), ...processed }]);
    setPendingFile(null);
    setPendingPreview('');
    setPrivacyPercent(0);
  };

  const handleSendAll = async () => {
    if (!driveConnected) {
      setMsg('Connetti prima Google Drive per inviare gli scatti al Desktop.');
      return;
    }
    if (!pages.length) return;
    setSending(true);
    setMsg('');
    try {
      const count = await sendScansToDesktop(pages.map((p) => p.blob));
      setPages([]);
      setMsg(`Inviate ${count} pagine al Desktop. Compariranno sul PC entro pochi secondi.`);
    } catch (err) {
      setMsg(`Errore invio: ${err.message}`);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="main-content" style={{ maxWidth: 560 }}>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Camera size={20} /> Scanner per Desktop
          </h2>
          <button type="button" className="btn" onClick={onSwitchToApp} style={{ padding: '6px 10px', fontSize: '0.82rem' }}>
            <ArrowLeft size={14} /> App
          </button>
        </div>

        {!driveConnected && (
          <div style={{ marginBottom: 14 }}>
            <p className="muted" style={{ marginBottom: 8 }}>
              Accedi con Google per collegare il telefono al tuo PC.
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

        {!pendingFile ? (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => inputRef.current?.click()}
            style={{ width: '100%', padding: '16px', fontSize: '1rem', marginBottom: 14 }}
          >
            <Camera size={20} /> Scatta pagina {pages.length + 1}
          </button>
        ) : (
          <div style={{ marginBottom: 14 }}>
            <img
              src={pendingPreview}
              alt="Anteprima pagina"
              style={{ width: '100%', borderRadius: 8, border: '1px solid var(--border)', marginBottom: 10 }}
            />
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.85rem', fontWeight: 600, marginBottom: 6 }}>
              <Shield size={15} /> Fascia privacy in alto (oscura anagrafica): {privacyPercent}%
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
                Conferma pagina
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setPendingFile(null);
                  setPendingPreview('');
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
              Pagine pronte ({pages.length}):
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
              {pages.map((p, idx) => (
                <div key={p.id} style={{ position: 'relative', width: 76 }}>
                  <img
                    src={p.previewUrl}
                    alt={`Pagina ${idx + 1}`}
                    style={{ width: 76, height: 96, objectFit: 'cover', borderRadius: 6, border: '1px solid var(--border)' }}
                  />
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

            <button
              type="button"
              className="btn btn-primary"
              onClick={handleSendAll}
              disabled={sending}
              style={{ width: '100%', padding: '14px' }}
            >
              <Send size={17} /> {sending ? 'Invio in corso...' : `Invia ${pages.length} pagine al Desktop`}
            </button>
          </div>
        )}

        {msg && <p style={{ marginTop: 12, fontSize: '0.88rem' }}>{msg}</p>}
      </div>
    </div>
  );
}
