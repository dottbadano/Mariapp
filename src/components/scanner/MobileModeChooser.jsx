import React from 'react';
import { Camera, ClipboardList } from 'lucide-react';
import GmbLogoSvg from '../GmbLogoSvg.jsx';

export default function MobileModeChooser({ onChooseApp, onChooseScanner }) {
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
    </div>
  );
}
