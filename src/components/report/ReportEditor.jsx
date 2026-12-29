import React, { useState } from 'react';
import { User, FileText, Crosshair } from 'lucide-react';
import ClinicalTextImporter from '../scanner/ClinicalTextImporter.jsx';
import PsaTrackerTool, { getLatestPsa } from '../tools/PsaTrackerTool.jsx';
import PsaDensityTool from '../tools/PsaDensityTool.jsx';
import ProstateBiopsyPanel from '../tools/ProstateBiopsyPanel.jsx';
import HealthCardScannerButton from '../tools/HealthCardScannerButton.jsx';
import DrugTableEditor from './DrugTableEditor.jsx';
import ReportActionBar from './ReportActionBar.jsx';
import { decodeCodiceFiscale } from '../../engine/codiceFiscale.js';

export function createEmptyReport() {
  const today = new Date().toISOString().slice(0, 10);
  return {
    patient: {
      lastName: '',
      firstName: '',
      fiscalCode: '',
      sex: 'M',
      birthDate: '',
      phone: '',
      visitDate: today,
      locationName: '',
    },
    psaRows: [],
    includePsadt: false,
    prostate: { source: 'eco', ll: '', ap: '', cc: '', directVolume: '', manualPsa: '' },
    drugs: [],
    anamnesiRemota: '',
    anamnesiUrologica: '',
    esameObiettivo: '',
    esamiStrumentali: '',
    ecografiaFast: '',
    conclusioni: '',
    terapia: '',
    controlli: '',
    notaSicurezza: '',
  };
}

export default function ReportEditor({
  report,
  locations = [],
  studioSettings,
  driveConnected = false,
  onChange,
}) {
  const [showBiopsy, setShowBiopsy] = useState(false);

  const updatePatient = (field, value) => {
    onChange({ ...report, patient: { ...report.patient, [field]: value } });
  };

  const handleFiscalCodeChange = (raw) => {
    const clean = raw.toUpperCase().replace(/\s+/g, '');
    const decoded = decodeCodiceFiscale(clean);
    if (decoded) {
      onChange({
        ...report,
        patient: {
          ...report.patient,
          fiscalCode: clean,
          birthDate: report.patient.birthDate || decoded.birthDate,
          sex: decoded.sex,
        },
      });
    } else {
      updatePatient('fiscalCode', clean);
    }
  };

  const handleCardScanned = (data) => {
    onChange({
      ...report,
      patient: {
        ...report.patient,
        lastName: data.lastName || report.patient.lastName,
        firstName: data.firstName || report.patient.firstName,
        fiscalCode: data.fiscalCode || report.patient.fiscalCode,
        birthDate: data.birthDate || report.patient.birthDate,
        sex: data.sex || report.patient.sex,
      },
    });
  };

  const updateField = (field, value) => {
    onChange({ ...report, [field]: value });
  };

  const handleImportSummary = (summary) => {
    const next = { ...report };
    if (summary.storiaClinica?.length) {
      const added = summary.storiaClinica.join('; ');
      next.anamnesiRemota = next.anamnesiRemota ? `${next.anamnesiRemota}\n${added}` : added;
    }
    if (summary.farmaci?.length) {
      next.drugs = [...(next.drugs || []), ...summary.farmaci];
    }
    if (summary.psa?.length) {
      next.psaRows = [...(next.psaRows || []), ...summary.psa];
    }
    if (summary.prostata && (summary.prostata.ll || summary.prostata.directVolume)) {
      next.prostate = { ...next.prostate, ...summary.prostata };
    }
    if (summary.esamiChiave?.length) {
      const added = summary.esamiChiave.join('\n');
      next.esamiStrumentali = next.esamiStrumentali ? `${next.esamiStrumentali}\n${added}` : added;
    }
    onChange(next);
  };

  const handleInsertBiopsyText = (text) => {
    const prev = report.esamiStrumentali?.trim();
    updateField('esamiStrumentali', prev ? `${prev}\n\n${text}` : text);
  };

  const isMale = report.patient.sex === 'M';
  const latestPsa = getLatestPsa(report.psaRows);

  return (
    <div>
      <ClinicalTextImporter
        driveConnected={driveConnected}
        apiKey={studioSettings?.geminiApiKey}
        onImportSummary={handleImportSummary}
      />

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
            <User size={18} /> Anagrafica Paziente
          </h2>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <HealthCardScannerButton
              apiKey={studioSettings?.geminiApiKey}
              onScanned={handleCardScanned}
            />
            {isMale && (
              <button
                type="button"
                className={`btn ${showBiopsy ? 'btn-primary' : ''}`}
                onClick={() => setShowBiopsy((v) => !v)}
                style={{ fontSize: '0.82rem', padding: '6px 10px' }}
              >
                <Crosshair size={14} /> {showBiopsy ? 'Chiudi Biopsia Prostatica' : 'Biopsia Prostatica'}
              </button>
            )}
            <button
              type="button"
              className="btn"
              onClick={() => {
                setShowBiopsy(false);
                onChange(createEmptyReport());
              }}
              style={{ fontSize: '0.82rem', padding: '6px 10px' }}
            >
              Nuovo referto vuoto
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
          <input
            type="text"
            placeholder="Cognome"
            value={report.patient.lastName}
            onChange={(e) => updatePatient('lastName', e.target.value)}
            style={{ padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
          />
          <input
            type="text"
            placeholder="Nome"
            value={report.patient.firstName}
            onChange={(e) => updatePatient('firstName', e.target.value)}
            style={{ padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
          />
          <input
            type="text"
            placeholder="Codice Fiscale"
            maxLength={16}
            value={report.patient.fiscalCode || ''}
            onChange={(e) => handleFiscalCodeChange(e.target.value)}
            style={{ padding: 9, borderRadius: 8, border: '1px solid var(--border)', textTransform: 'uppercase' }}
          />
          <select
            value={report.patient.sex}
            onChange={(e) => updatePatient('sex', e.target.value)}
            style={{ padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
          >
            <option value="M">Sesso: Maschio (M)</option>
            <option value="F">Sesso: Femmina (F)</option>
          </select>
          <input
            type="date"
            title="Data di nascita"
            value={report.patient.birthDate}
            onChange={(e) => updatePatient('birthDate', e.target.value)}
            style={{ padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
          />
          <input
            type="text"
            placeholder="Telefono"
            value={report.patient.phone}
            onChange={(e) => updatePatient('phone', e.target.value)}
            style={{ padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
          />
          <input
            type="date"
            title="Data visita"
            value={report.patient.visitDate}
            onChange={(e) => updatePatient('visitDate', e.target.value)}
            style={{ padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
          />
          <select
            value={report.patient.locationName}
            onChange={(e) => updatePatient('locationName', e.target.value)}
            style={{ padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
          >
            <option value="">Sede ambulatorio...</option>
            {locations.map((loc) => (
              <option key={loc.id} value={loc.name}>{loc.name}</option>
            ))}
          </select>
        </div>
      </div>

      {isMale && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
          <PsaTrackerTool
            rows={report.psaRows}
            onChange={(psaRows) => updateField('psaRows', psaRows)}
            includePsadt={report.includePsadt}
            onToggleIncludePsadt={(val) => updateField('includePsadt', val)}
          />
          <PsaDensityTool
            data={report.prostate}
            latestPsaValue={latestPsa?.value ?? null}
            onChange={(prostate) => updateField('prostate', prostate)}
          />
        </div>
      )}

      {isMale && showBiopsy && (
        <ProstateBiopsyPanel onInsertText={handleInsertBiopsyText} />
      )}

      <div className="card">
        <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
          <FileText size={18} /> Corpo del Referto
        </h2>

        <label style={{ display: 'block', fontWeight: 700, fontSize: '0.88rem', marginBottom: 4 }}>
          ANAMNESI PATOLOGICA REMOTA
        </label>
        <textarea
          rows={2}
          value={report.anamnesiRemota}
          onChange={(e) => updateField('anamnesiRemota', e.target.value)}
          style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid var(--border)', marginBottom: 14 }}
        />

        <DrugTableEditor
          drugs={report.drugs}
          onChange={(drugs) => updateField('drugs', drugs)}
        />

        <label style={{ display: 'block', fontWeight: 700, fontSize: '0.88rem', marginBottom: 4 }}>
          ANAMNESI UROLOGICA
        </label>
        <textarea
          rows={3}
          value={report.anamnesiUrologica}
          onChange={(e) => updateField('anamnesiUrologica', e.target.value)}
          style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid var(--border)', marginBottom: 14 }}
        />

        <label style={{ display: 'block', fontWeight: 700, fontSize: '0.88rem', marginBottom: 4 }}>
          ESAME OBIETTIVO
        </label>
        <textarea
          rows={2}
          value={report.esameObiettivo}
          onChange={(e) => updateField('esameObiettivo', e.target.value)}
          style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid var(--border)', marginBottom: 14 }}
        />

        <label style={{ display: 'block', fontWeight: 700, fontSize: '0.88rem', marginBottom: 4 }}>
          ESAMI STRUMENTALI ED EMATOCHIMICI
        </label>
        <textarea
          rows={2}
          value={report.esamiStrumentali}
          onChange={(e) => updateField('esamiStrumentali', e.target.value)}
          style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid var(--border)', marginBottom: 14 }}
        />

        <label style={{ display: 'block', fontWeight: 700, fontSize: '0.88rem', marginBottom: 4 }}>
          ECOGRAFIA FAST
        </label>
        <textarea
          rows={2}
          value={report.ecografiaFast}
          onChange={(e) => updateField('ecografiaFast', e.target.value)}
          style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid var(--border)', marginBottom: 14 }}
        />

        <div style={{ padding: 14, borderRadius: 8, border: '1px solid #cbd5e1', background: '#f8fafc' }}>
          <h3 style={{ fontSize: '0.94rem', marginBottom: 10 }}>CONCLUSIONI E TERAPIA</h3>
          <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: 4 }}>
            Conclusioni
          </label>
          <textarea
            rows={2}
            value={report.conclusioni}
            onChange={(e) => updateField('conclusioni', e.target.value)}
            style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid var(--border)', marginBottom: 10 }}
          />
          <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: 4 }}>
            Terapia
          </label>
          <textarea
            rows={2}
            value={report.terapia}
            onChange={(e) => updateField('terapia', e.target.value)}
            style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid var(--border)', marginBottom: 10 }}
          />
          <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: 4 }}>
            Controlli
          </label>
          <textarea
            rows={2}
            value={report.controlli}
            onChange={(e) => updateField('controlli', e.target.value)}
            style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid var(--border)', marginBottom: 10 }}
          />
          <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: 4 }}>
            Nota di sicurezza
          </label>
          <input
            type="text"
            value={report.notaSicurezza}
            onChange={(e) => updateField('notaSicurezza', e.target.value)}
            style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid var(--border)' }}
          />
        </div>
      </div>

      <ReportActionBar
        report={report}
        studioSettings={studioSettings}
        driveConnected={driveConnected}
        onApplyRefined={(refined) => onChange({ ...report, ...refined })}
      />
    </div>
  );
}
