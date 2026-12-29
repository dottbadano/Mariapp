import React, { useRef, useState } from 'react';
import { CreditCard } from 'lucide-react';
import { scanHealthCardImage } from '../../engine/codiceFiscale.js';

export default function HealthCardScannerButton({
  apiKey = '',
  label = 'Scansiona Tessera Sanitaria',
  onScanned,
}) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState('');

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setErrMsg('');
    try {
      const result = await scanHealthCardImage(file, apiKey);
      onScanned(result);
    } catch (err) {
      setErrMsg(err.message);
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFile}
        style={{ display: 'none' }}
      />
      <button
        type="button"
        className="btn"
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        style={{ fontSize: '0.82rem', padding: '6px 11px' }}
      >
        <CreditCard size={15} /> {busy ? 'Lettura tessera...' : label}
      </button>
      {errMsg && <span style={{ fontSize: '0.78rem', color: 'var(--danger)' }}>{errMsg}</span>}
    </div>
  );
}
