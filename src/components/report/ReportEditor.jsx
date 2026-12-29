import React from 'react';
import { User, FileText } from 'lucide-react';
import PsaTrackerTool, { getLatestPsa } from '../tools/PsaTrackerTool.jsx';
import PsaDensityTool from '../tools/PsaDensityTool.jsx';
import DrugTableEditor from './DrugTableEditor.jsx';
import ReportActionBar from './ReportActionBar.jsx';

export function createEmptyReport() {
  const today = new Date().toISOString().slice(0, 10);
  return {
    patient: {
      lastName: '',
      firstName: '',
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
  const updatePatient = (field, value) => {
    onChange({ ...report, patient: { ...report.patient, [field]: value } });
  };

  const updateField = (field, value) => {
    onChange({ ...report, [field]: value });
  };

  const isMale = report.patient.sex === 'M';
  const latestPsa = getLatestPsa(report.psaRows);

  return (
    <div>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
            <User size={18} /> Anagrafica Paziente
          </h2>
          <button
            type="button"
            className="btn"
            onClick={() => onChange(createEmptyReport())}
            style={{ fontSize: '0.82rem', padding: '6px 10px' }}
          >
            Nuovo referto vuoto
          </button>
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
          placeholder="Comorbidità, pregressi interventi, allergie, familiarità..."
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
          placeholder="Sintomatologia attuale, LUTS, nicturia, storia urologica..."
          style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid var(--border)', marginBottom: 14 }}
        />

        <label style={{ display: 'block', fontWeight: 700, fontSize: '0.88rem', marginBottom: 4 }}>
          ESAME OBIETTIVO
        </label>
        <textarea
          rows={2}
          value={report.esameObiettivo}
          onChange={(e) => updateField('esameObiettivo', e.target.value)}
          placeholder="DRE, esame obiettivo genitale/addominale..."
          style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid var(--border)', marginBottom: 14 }}
        />

        <label style={{ display: 'block', fontWeight: 700, fontSize: '0.88rem', marginBottom: 4 }}>
          ESAMI STRUMENTALI ED EMATOCHIMICI
        </label>
        <textarea
          rows={2}
          value={report.esamiStrumentali}
          onChange={(e) => updateField('esamiStrumentali', e.target.value)}
          placeholder="Esami in visione (i valori della tabella PSA vengono aggiunti automaticamente in stampa)..."
          style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid var(--border)', marginBottom: 14 }}
        />

        <label style={{ display: 'block', fontWeight: 700, fontSize: '0.88rem', marginBottom: 4 }}>
          ECOGRAFIA FAST
        </label>
        <textarea
          rows={2}
          value={report.ecografiaFast}
          onChange={(e) => updateField('ecografiaFast', e.target.value)}
          placeholder="Lascia vuoto se non eseguita (la sezione verrà nascosta automaticamente nel PDF)..."
          style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid var(--border)', marginBottom: 14 }}
        />

        <div style={{ padding: 14, borderRadius: 8, border: '1px solid #cbd5e1', background: '#f8fafc' }}>
          <h3 style={{ fontSize: '0.94rem', marginBottom: 10 }}>CONCLUSIONI E TERAPIA</h3>
          <textarea
            rows={2}
            value={report.conclusioni}
            onChange={(e) => updateField('conclusioni', e.target.value)}
            placeholder="Sintesi del quadro clinico..."
            style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid var(--border)', marginBottom: 10 }}
          />
          <textarea
            rows={2}
            value={report.terapia}
            onChange={(e) => updateField('terapia', e.target.value)}
            placeholder="Terapia consigliata (con dosaggi e orari)..."
            style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid var(--border)', marginBottom: 10 }}
          />
          <textarea
            rows={2}
            value={report.controlli}
            onChange={(e) => updateField('controlli', e.target.value)}
            placeholder="Controlli / accertamenti (lascia vuoto se nessuno)..."
            style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid var(--border)', marginBottom: 10 }}
          />
          <input
            type="text"
            value={report.notaSicurezza}
            onChange={(e) => updateField('notaSicurezza', e.target.value)}
            placeholder="Nota di sicurezza (es. segnali d'allarme per anticipare il controllo)..."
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
