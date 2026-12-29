import React, { useState } from 'react';
import { Camera, ClipboardList, Download } from 'lucide-react';
import GmbLogoSvg from '../GmbLogoSvg.jsx';

export default function MobileModeChooser({
  deferredPrompt,
  onInstallClick,
  onChooseApp,
  onChooseScanner,
}) {
  const [showGuide, setShowGuide] = useState(false);
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;

  return (
    <div className="mobile-chooser">
      <GmbLogoSvg width={96} />
      <div style={{ textAlign: 'center', marginBottom: 8 }}>
        <h1 style={{ fontSize: '1.35rem', fontWeight: 700 }}>MariApp</h1>
        <p className="muted">Scegli come usare il telefono</p>
      </div>

      <button type="button" className="mobile-choice-btn primary" onClick={onChooseScanner}>
        <Camera size={28} />
        <div>
          <div style={{ fontWeight: 700, fontSize: '1rem' }}>Scanner per Desktop</div>
          <div style={{ fontSize: '0.82rem', opacity: 0.85 }}>
            Scatta referti e inviali direttamente al PC
          </div>
        </div>
      </button>

      <button type="button" className="mobile-choice-btn" onClick={onChooseApp}>
        <ClipboardList size={28} />
        <div>
          <div style={{ fontWeight: 700, fontSize: '1rem' }}>Usa MariApp</div>
          <div className="muted" style={{ fontSize: '0.82rem' }}>
            Apri Agenda, Referto e Archivio Pazienti
          </div>
        </div>
      </button>

      {!isStandalone && (
        <div style={{ width: '100%', maxWidth: 340, marginTop: 8 }}>
          {deferredPrompt ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={onInstallClick}
              style={{ width: '100%', padding: '12px 16px' }}
            >
              <Download size={17} /> Installa MariApp sul telefono
            </button>
          ) : (
            <>
              <button
                type="button"
                className="btn"
                onClick={() => setShowGuide((v) => !v)}
                style={{ width: '100%', padding: '11px 16px' }}
              >
                <Download size={16} /> Come installare l’icona sul telefono
              </button>
              {showGuide && (
                <div
                  className="card"
                  style={{ marginTop: 8, padding: 12, fontSize: '0.82rem', textAlign: 'left' }}
                >
                  <p style={{ marginBottom: 6 }}>
                    <strong>Android (Chrome):</strong> tocca i 3 puntini <strong>⋮</strong> in alto a destra → <em>Installa app</em> (o <em>Aggiungi a schermata Home</em>).
                  </p>
                  <p>
                    <strong>iPhone (Safari):</strong> tocca <strong>Condividi</strong> (quadrato con freccia in basso) → <em>Aggiungi alla schermata Home</em>.
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
