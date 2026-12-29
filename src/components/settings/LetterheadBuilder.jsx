import React, { useRef } from 'react';
import { Upload, Trash2, FileText } from 'lucide-react';
import GmbLogoSvg from '../GmbLogoSvg.jsx';

const ACCENT_PRESETS = [
  { label: 'Nero sobrio', value: '#111827' },
  { label: 'Blu clinico', value: '#0369a1' },
  { label: 'Grigio ardesia', value: '#334155' },
  { label: 'Bordeaux', value: '#7f1d1d' },
];

function compressImageToDataUrl(file, maxDim = 900, mime = 'image/png', quality = 0.85) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (mime === 'image/jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
      }
      ctx.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL(mime, quality));
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

export default function LetterheadBuilder({ form, onChange }) {
  const logoInputRef = useRef(null);
  const signInputRef = useRef(null);
  const bgInputRef = useRef(null);

  const update = (patch) => onChange({ ...form, ...patch });
  const margins = form.preprintedMarginsMm || { top: 38, bottom: 22 };
  const accent = form.accentColor || '#111827';
  const layout = form.headerLayout || 'left_logo_right';
  const fontCss = form.fontFamily === 'times' ? 'Georgia, "Times New Roman", serif' : 'inherit';

  const handleUploadLogo = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await compressImageToDataUrl(file, 520, 'image/png', 0.9);
    update({ customLogoDataUrl: dataUrl, useGmbLogo: false });
    e.target.value = '';
  };

  const handleUploadSignature = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await compressImageToDataUrl(file, 480, 'image/png', 0.9);
    update({ signatureDataUrl: dataUrl });
    e.target.value = '';
  };

  const handleUploadBackground = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await compressImageToDataUrl(file, 1400, 'image/jpeg', 0.82);
    update({ backgroundDataUrl: dataUrl, printMode: 'custom_background' });
    e.target.value = '';
  };

  const renderPreviewLogo = () => {
    if (form.customLogoDataUrl) {
      return (
        <img
          src={form.customLogoDataUrl}
          alt="Logo"
          style={{ maxHeight: 42, maxWidth: 88, objectFit: 'contain' }}
        />
      );
    }
    if (form.useGmbLogo) {
      return <GmbLogoSvg width={54} />;
    }
    return null;
  };

  return (
    <div className="card">
      <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <FileText size={18} /> Carta Intestata &amp; Timbro Firma
      </h2>

      {/* Dati intestazione */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10, marginBottom: 14 }}>
        <input
          type="text"
          placeholder="Nome e Titolo (es. Dott. Gian Maria Badano)"
          value={form.doctorName || ''}
          onChange={(e) => update({ doctorName: e.target.value })}
          style={{ padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
        />
        <input
          type="text"
          placeholder="Specializzazione"
          value={form.specialty || ''}
          onChange={(e) => update({ specialty: e.target.value })}
          style={{ padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
        />
        <input
          type="text"
          placeholder="Struttura / Affiliazione"
          value={form.affiliation || ''}
          onChange={(e) => update({ affiliation: e.target.value })}
          style={{ padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
        />
        <input
          type="text"
          placeholder="Telefono"
          value={form.phone || ''}
          onChange={(e) => update({ phone: e.target.value })}
          style={{ padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
        />
        <input
          type="email"
          placeholder="Email"
          value={form.email || ''}
          onChange={(e) => update({ email: e.target.value })}
          style={{ padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
        />
        <input
          type="text"
          placeholder="Ordine Medici (es. OMGE 15136)"
          value={form.orderCode || ''}
          onChange={(e) => update({ orderCode: e.target.value })}
          style={{ padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
        />
      </div>

      {/* Scelta modalità */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10, marginBottom: 14 }}>
        <div>
          <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: 4 }}>
            Modalità carta intestata PDF
          </label>
          <select
            value={form.printMode || 'digital_header'}
            onChange={(e) => update({ printMode: e.target.value })}
            style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
          >
            <option value="digital_header">1. Intestazione digitale componibile</option>
            <option value="custom_background">2. Sfondo carta intestata A4 caricato</option>
            <option value="preprinted">3. Solo testo (fogli fisici prestampati)</option>
          </select>
        </div>

        <div>
          <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: 4 }}>
            Carattere tipografico PDF
          </label>
          <select
            value={form.fontFamily || 'helvetica'}
            onChange={(e) => update({ fontFamily: e.target.value })}
            style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
          >
            <option value="helvetica">Moderno (Sans-Serif)</option>
            <option value="times">Classico (Serif)</option>
          </select>
        </div>

        {form.printMode === 'digital_header' && (
          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: 4 }}>
              Disposizione intestazione
            </label>
            <select
              value={layout}
              onChange={(e) => update({ headerLayout: e.target.value })}
              style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
            >
              <option value="left_logo_right">Testo a sinistra · Logo a destra</option>
              <option value="logo_left_text_right">Logo a sinistra · Testo a destra</option>
              <option value="centered">Centrata (Logo sopra · Testo sotto)</option>
            </select>
          </div>
        )}
      </div>

      {/* Colori & Logo per modalità componibile */}
      {form.printMode === 'digital_header' && (
        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>Colore:</span>
            {ACCENT_PRESETS.map((c) => (
              <button
                key={c.value}
                type="button"
                onClick={() => update({ accentColor: c.value })}
                title={c.label}
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 999,
                  background: c.value,
                  border: accent === c.value ? '2px solid #0ea5e9' : '1px solid #cbd5e1',
                  cursor: 'pointer',
                }}
              />
            ))}
          </div>

          <input ref={logoInputRef} type="file" accept="image/png,image/jpeg" onChange={handleUploadLogo} style={{ display: 'none' }} />
          <button type="button" className="btn" onClick={() => logoInputRef.current?.click()} style={{ padding: '6px 11px', fontSize: '0.82rem' }}>
            <Upload size={14} /> Carica logo personale (PNG/JPG)
          </button>

          {form.customLogoDataUrl && (
            <button type="button" className="btn" onClick={() => update({ customLogoDataUrl: '' })} style={{ padding: '6px 10px', fontSize: '0.82rem' }}>
              <Trash2 size={14} /> Rimuovi logo
            </button>
          )}
        </div>
      )}

      {/* Upload sfondo A4 + margini */}
      {(form.printMode === 'custom_background' || form.printMode === 'preprinted') && (
        <div style={{ padding: 12, borderRadius: 8, background: '#f8fafc', border: '1px solid var(--border)', marginBottom: 14 }}>
          {form.printMode === 'custom_background' && (
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 10 }}>
              <input ref={bgInputRef} type="file" accept="image/png,image/jpeg" onChange={handleUploadBackground} style={{ display: 'none' }} />
              <button type="button" className="btn btn-primary" onClick={() => bgInputRef.current?.click()} style={{ padding: '7px 12px', fontSize: '0.82rem' }}>
                <Upload size={14} /> Carica immagine carta intestata A4
              </button>
              {form.backgroundDataUrl && (
                <button type="button" className="btn" onClick={() => update({ backgroundDataUrl: '' })} style={{ padding: '7px 10px', fontSize: '0.82rem' }}>
                  <Trash2 size={14} /> Rimuovi sfondo
                </button>
              )}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
            <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>
              Margine alto testo: {margins.top} mm
              <input
                type="range"
                min="15"
                max="75"
                value={margins.top}
                onChange={(e) => update({ preprintedMarginsMm: { ...margins, top: Number(e.target.value) } })}
                style={{ width: '100%' }}
              />
            </label>
            <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>
              Margine basso testo: {margins.bottom} mm
              <input
                type="range"
                min="14"
                max="55"
                value={margins.bottom}
                onChange={(e) => update({ preprintedMarginsMm: { ...margins, bottom: Number(e.target.value) } })}
                style={{ width: '100%' }}
              />
            </label>
          </div>
        </div>
      )}

      {/* Firma digitale opzionale + Nota piè di pagina */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
        <input ref={signInputRef} type="file" accept="image/png,image/jpeg" onChange={handleUploadSignature} style={{ display: 'none' }} />
        <button type="button" className="btn" onClick={() => signInputRef.current?.click()} style={{ padding: '6px 11px', fontSize: '0.82rem' }}>
          <Upload size={14} /> Carica immagine firma (opzionale)
        </button>
        {form.signatureDataUrl ? (
          <button type="button" className="btn" onClick={() => update({ signatureDataUrl: '' })} style={{ padding: '6px 10px', fontSize: '0.82rem' }}>
            <Trash2 size={14} /> Usa spazio per firma a mano
          </button>
        ) : (
          <span className="muted" style={{ fontSize: '0.8rem' }}>
            Senza immagine firma, sotto al timbro resta lo spazio pulito per firmare a penna.
          </span>
        )}
      </div>

      <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: 4 }}>
        Nota a piè di pagina
      </label>
      <textarea
        rows={2}
        value={form.footerNote || ''}
        onChange={(e) => update({ footerNote: e.target.value })}
        style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid var(--border)', marginBottom: 14 }}
      />

      {/* Anteprima A4 dal vivo */}
      <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--muted)', marginBottom: 6 }}>
        Anteprima carta intestata e timbro medico:
      </div>
      <div
        style={{
          background: '#ffffff',
          border: '1px solid var(--border-strong)',
          borderRadius: 8,
          padding: 18,
          fontFamily: fontCss,
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {form.printMode === 'custom_background' && form.backgroundDataUrl ? (
          <div style={{ textAlign: 'center', padding: '12px 0', borderBottom: '1px dashed #cbd5e1', marginBottom: 12 }}>
            <img
              src={form.backgroundDataUrl}
              alt="Sfondo A4"
              style={{ maxHeight: 110, borderRadius: 4, border: '1px solid #e2e8f0' }}
            />
            <div className="muted" style={{ fontSize: '0.75rem', marginTop: 4 }}>
              Sfondo A4 attivo (margine alto {margins.top} mm · basso {margins.bottom} mm)
            </div>
          </div>
        ) : form.printMode === 'preprinted' ? (
          <div className="muted" style={{ fontSize: '0.78rem', padding: '10px 0', borderBottom: '1px dashed #cbd5e1', marginBottom: 12 }}>
            Spazio bianco riservato al foglio prestampato ({margins.top} mm in alto)
          </div>
        ) : (
          <div
            style={{
              display: 'flex',
              flexDirection: layout === 'centered' ? 'column' : layout === 'logo_left_text_right' ? 'row-reverse' : 'row',
              justifyContent: 'space-between',
              alignItems: layout === 'centered' ? 'center' : 'flex-start',
              textAlign: layout === 'centered' ? 'center' : 'left',
              gap: 10,
              paddingBottom: 10,
              borderBottom: `1.5px solid ${accent}`,
              marginBottom: 12,
            }}
          >
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.96rem', color: accent }}>
                {form.doctorName || 'Nome Medico'}
              </div>
              <div style={{ fontSize: '0.78rem', color: '#334155' }}>
                {[form.specialty, form.affiliation].filter(Boolean).join(' — ')}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                {[form.phone ? `Tel: ${form.phone}` : '', form.email ? `Email: ${form.email}` : ''].filter(Boolean).join(' · ')}
              </div>
            </div>
            {renderPreviewLogo()}
          </div>
        )}

        <div style={{ fontSize: '0.76rem', color: '#94a3b8', padding: '8px 0', borderBottom: '1px dotted #e2e8f0' }}>
          [ Corpo della visita specialistica e riquadro Conclusioni e Terapia ]
        </div>

        {/* Anteprima blocco timbro medico + firma subito sotto la visita */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 14 }}>
          <div style={{ width: 210, textAlign: 'center' }}>
            <div style={{ fontWeight: 700, fontSize: '0.84rem', color: '#0f172a' }}>
              {form.doctorName || 'Nome Medico'}
            </div>
            {form.orderCode && (
              <div style={{ fontSize: '0.78rem', color: '#334155', marginTop: 1 }}>
                {form.orderCode}
              </div>
            )}
            {form.signatureDataUrl ? (
              <img
                src={form.signatureDataUrl}
                alt="Firma"
                style={{ maxHeight: 36, marginTop: 6, objectFit: 'contain' }}
              />
            ) : (
              <div style={{ marginTop: 22, borderBottom: '1px solid #94a3b8', fontSize: '0.68rem', color: '#94a3b8', paddingBottom: 2 }}>
                Firma
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
