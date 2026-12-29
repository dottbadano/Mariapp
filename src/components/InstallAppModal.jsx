import React from 'react';
import { Download, Smartphone, Monitor, X } from 'lucide-react';

export default function InstallAppModal({ deferredPrompt, onInstallClick, onClose }) {
  const appUrl = window.location.origin;
  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=8&data=${encodeURIComponent(appUrl)}`;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
        zIndex: 1000,
      }}
      onClick={onClose}
    >
      <div
        className="card"
        style={{ maxWidth: 460, width: '100%', margin: 0, position: 'relative' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h2 style={{ margin: 0, fontSize: '1.08rem' }}>Installa MariApp</h2>
          <button type="button" className="btn" onClick={onClose} style={{ padding: 6 }}>
            <X size={16} />
          </button>
        </div>

        <div style={{ textAlign: 'center', padding: '12px 0 16px', borderBottom: '1px solid var(--border)' }}>
          <div style={{ fontWeight: 600, fontSize: '0.92rem', marginBottom: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
            <Smartphone size={16} /> Inquadra dal telefono (Android / iPhone)
          </div>
          <img
            src={qrSrc}
            alt="QR Code MariApp"
            width={180}
            height={180}
            style={{ borderRadius: 8, border: '1px solid var(--border)' }}
          />
          <div className="muted" style={{ fontSize: '0.8rem', marginTop: 6 }}>
            {appUrl}
          </div>
        </div>

        <div style={{ marginTop: 14 }}>
          <div style={{ fontWeight: 600, fontSize: '0.92rem', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
            <Monitor size={16} /> Icona su Desktop (Windows, Mac, Chromebook)
          </div>

          {deferredPrompt ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={onInstallClick}
              style={{ width: '100%', marginBottom: 10 }}
            >
              <Download size={16} /> Installa MariApp su questo dispositivo
            </button>
          ) : (
            <p className="muted" style={{ fontSize: '0.84rem', marginBottom: 8 }}>
              <strong>Chrome / Edge / Chromebook:</strong> clicca sull’icona di installazione nella barra indirizzi in alto a destra (o menu ⋮ → <em>Installa MariApp</em>).
            </p>
          )}

          <p className="muted" style={{ fontSize: '0.84rem', marginBottom: 6 }}>
            <strong>Mac (Safari):</strong> menu <em>File</em> → <em>Aggiungi al Dock</em>.
          </p>
          <p className="muted" style={{ fontSize: '0.84rem' }}>
            <strong>iPhone / iPad (Safari):</strong> tocca <em>Condividi</em> (quadrato con freccia) → <em>Aggiungi alla schermata Home</em>.
          </p>
        </div>
      </div>
    </div>
  );
}
