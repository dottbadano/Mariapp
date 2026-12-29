import React, { useMemo, useState } from 'react';
import {
  Receipt,
  Download,
  Copy,
  Send,
  Trash2,
  Settings2,
  FileSpreadsheet,
  UserCheck,
  Save,
} from 'lucide-react';
import HealthCardScannerButton from '../tools/HealthCardScannerButton.jsx';
import { decodeCodiceFiscale } from '../../engine/codiceFiscale.js';
import {
  buildReceiptFileName,
  buildReceiptPdfBlob,
  downloadReceiptPdf,
} from '../../engine/receiptPdf.js';
import {
  ensureFolder,
  ensureMariAppFolders,
  saveJsonFile,
  uploadBlobToFolder,
} from '../../engine/googleDrive.js';

const SERVICE_PRESETS = [
  'Prima visita urologica',
  'Visita urologica di controllo',
  'Visita urologica + Ecografia FAST',
  'Biopsia prostatica',
  'Cistoscopia ambulatoriale',
];

function euro(n) {
  return `€ ${Number(n || 0).toLocaleString('it-IT', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function calcEntryAmounts(gross, structurePct, taxPct) {
  const g = Math.max(0, Number(gross) || 0);
  const sPct = Math.max(0, Math.min(100, Number(structurePct) || 0));
  const tPct = Math.max(0, Math.min(100, Number(taxPct) || 0));
  const structureFee = (g * sPct) / 100;
  const taxable = g - structureFee;
  const estTax = (taxable * tPct) / 100;
  const net = taxable - estTax;
  return { gross: g, structureFee, taxable, estTax, net };
}

export default function BillingView({
  entries = [],
  studioSettings,
  currentReport,
  driveConnected = false,
  onChangeEntries,
  onSaveStudioSettings,
}) {
  const currentYear = String(new Date().getFullYear());
  const currentMonth = new Date().toISOString().slice(0, 7);

  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [selectedLocation, setSelectedLocation] = useState('');
  const [showConfig, setShowConfig] = useState(false);
  const [busyFic, setBusyFic] = useState(false);
  const [msg, setMsg] = useState('');

  // Impostazioni fiscali / intramoenia salvate in studioSettings
  const [cfg, setCfg] = useState({
    billingRegime: studioSettings.billingRegime || 'intramoenia',
    structureFeePct: studioSettings.structureFeePct ?? 25,
    estimatedTaxPct: studioSettings.estimatedTaxPct ?? 38,
    fiscalVat: studioSettings.fiscalVat || '',
    fiscalCodeDoctor: studioSettings.fiscalCodeDoctor || '',
    ficToken: studioSettings.ficToken || '',
    ficCompanyId: studioSettings.ficCompanyId || '',
  });

  // Modulo registrazione prestazione
  const [form, setForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    lastName: '',
    firstName: '',
    fiscalCode: '',
    locationName: studioSettings.locations?.[0]?.name || '',
    service: 'Prima visita urologica',
    grossAmount: '150',
    structureFeePct: String(studioSettings.structureFeePct ?? 25),
    paymentMethod: 'POS / Carta (tracciabile)',
    bolloChargedToPatient: false,
    notes: '',
  });

  const persistEntries = async (next) => {
    onChangeEntries(next);
    localStorage.setItem('mariapp_billing_entries', JSON.stringify(next));
    if (driveConnected) {
      try {
        await saveJsonFile('registro_economico.json', {
          updatedAt: new Date().toISOString(),
          entries: next,
        });
      } catch {
        // silenzioso
      }
    }
  };

  const handleSaveConfig = async () => {
    const updated = {
      ...studioSettings,
      billingRegime: cfg.billingRegime,
      structureFeePct: Number(cfg.structureFeePct) || 0,
      estimatedTaxPct: Number(cfg.estimatedTaxPct) || 0,
      fiscalVat: cfg.fiscalVat.trim(),
      fiscalCodeDoctor: cfg.fiscalCodeDoctor.trim().toUpperCase(),
      ficToken: cfg.ficToken.trim(),
      ficCompanyId: cfg.ficCompanyId.trim(),
    };
    onSaveStudioSettings(updated);
    localStorage.setItem('mariapp_studio_settings', JSON.stringify(updated));
    setForm((prev) => ({ ...prev, structureFeePct: String(updated.structureFeePct) }));
    if (driveConnected) {
      try {
        await saveJsonFile('studio_settings.json', updated);
      } catch {
        // ignore
      }
    }
    setShowConfig(false);
    setMsg('Parametri Intramoenia / Fiscali salvati.');
  };

  const handleImportFromOpenReport = () => {
    const p = currentReport?.patient;
    if (!p || (!p.lastName && !p.firstName)) {
      setMsg('Nessun paziente compilato nel Referto aperto.');
      return;
    }
    setForm((prev) => ({
      ...prev,
      date: p.visitDate || prev.date,
      lastName: p.lastName || '',
      firstName: p.firstName || '',
      fiscalCode: p.fiscalCode || '',
      locationName: p.locationName || prev.locationName,
    }));
    setMsg(`Dati importati dal Referto: ${p.lastName} ${p.firstName}`);
  };

  const handleCardScanned = (data) => {
    setForm((prev) => ({
      ...prev,
      lastName: data.lastName || prev.lastName,
      firstName: data.firstName || prev.firstName,
      fiscalCode: data.fiscalCode || prev.fiscalCode,
    }));
    setMsg('Dati letti dalla Tessera Sanitaria.');
  };

  const buildNewEntry = () => {
    const year = (form.date || currentYear).slice(0, 4);
    const sameYearCount = entries.filter((e) => (e.date || '').startsWith(year)).length;
    return {
      id: `bill-${Date.now()}`,
      receiptNumber: sameYearCount + 1,
      date: form.date || new Date().toISOString().slice(0, 10),
      lastName: form.lastName.trim(),
      firstName: form.firstName.trim(),
      fiscalCode: form.fiscalCode.trim().toUpperCase(),
      locationName: form.locationName,
      service: form.service.trim() || 'Visita specialistica urologica',
      grossAmount: Number(String(form.grossAmount).replace(',', '.')) || 0,
      structureFeePct: Number(String(form.structureFeePct).replace(',', '.')) || 0,
      estimatedTaxPct: Number(cfg.estimatedTaxPct) || 0,
      paymentMethod: form.paymentMethod,
      bolloChargedToPatient: form.bolloChargedToPatient,
      notes: form.notes.trim(),
      regime: cfg.billingRegime,
    };
  };

  const resetPatientFields = () => {
    setForm((prev) => ({
      ...prev,
      lastName: '',
      firstName: '',
      fiscalCode: '',
      notes: '',
    }));
  };

  const handleSaveOnly = async () => {
    if (!form.lastName.trim()) {
      setMsg('Inserisci almeno il Cognome del paziente.');
      return;
    }
    const entry = buildNewEntry();
    if (entry.grossAmount <= 0) {
      setMsg('Inserisci un importo lordo maggiore di 0.');
      return;
    }
    await persistEntries([entry, ...entries]);
    resetPatientFields();
    setMsg(`Prestazione registrata nel conteggio annuo (${entry.lastName} · ${euro(entry.grossAmount)}).`);
  };

  const handleSaveAndPdf = async () => {
    if (!form.lastName.trim()) {
      setMsg('Inserisci almeno il Cognome del paziente.');
      return;
    }
    const entry = buildNewEntry();
    if (entry.grossAmount <= 0) {
      setMsg('Inserisci un importo lordo maggiore di 0.');
      return;
    }
    await persistEntries([entry, ...entries]);
    const mergedSettings = { ...studioSettings, ...cfg };
    downloadReceiptPdf(entry, mergedSettings);

    if (driveConnected) {
      try {
        const blob = buildReceiptPdfBlob(entry, mergedSettings);
        const { rootId } = await ensureMariAppFolders();
        const yearFolder = await ensureFolder(`Ricevute_${entry.date.slice(0, 4)}`, rootId);
        await uploadBlobToFolder(buildReceiptFileName(entry), blob, 'application/pdf', yearFolder);
        setMsg(`Ricevuta PDF scaricata e salvata su Drive in Ricevute_${entry.date.slice(0, 4)}.`);
      } catch {
        setMsg('Ricevuta PDF scaricata e salvata nel registro.');
      }
    } else {
      setMsg('Ricevuta PDF scaricata e salvata nel registro.');
    }
    resetPatientFields();
  };

  const handleSendToFic = async () => {
    if (!cfg.ficToken || !cfg.ficCompanyId) {
      setShowConfig(true);
      setMsg('Inserisci prima Token API e Company ID di Fatture in Cloud nella configurazione qui sopra.');
      return;
    }
    if (!form.lastName.trim()) {
      setMsg('Inserisci almeno il Cognome del paziente.');
      return;
    }
    const entry = buildNewEntry();
    setBusyFic(true);
    setMsg('');
    try {
      const res = await fetch('/api/fic', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-fic-token': cfg.ficToken,
          'x-fic-company-id': cfg.ficCompanyId,
        },
        body: JSON.stringify(entry),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Errore Fatture in Cloud');
      await persistEntries([{ ...entry, ficDocumentId: data.documentId }, ...entries]);
      resetPatientFields();
      setMsg(`Inviato a Fatture in Cloud (ID documento: ${data.documentId}) e salvato nel registro.`);
    } catch (err) {
      setMsg(err.message);
    } finally {
      setBusyFic(false);
    }
  };

  const handleCopyFiscal = async () => {
    const text = [
      `Paziente: ${form.lastName.toUpperCase()} ${form.firstName}`.trim(),
      `Codice Fiscale: ${form.fiscalCode.toUpperCase() || '-'}`,
      `Data: ${form.date}`,
      `Prestazione: ${form.service}`,
      `Importo: ${euro(Number(String(form.grossAmount).replace(',', '.')) || 0)}`,
      `Pagamento: ${form.paymentMethod}`,
    ].join('\n');
    await navigator.clipboard.writeText(text).catch(() => {});
    setMsg('Dati fiscali copiati negli appunti (pronti da incollare sul tuo gestionale).');
  };

  const handleExportCsv = () => {
    const header = 'Data;Cognome;Nome;Codice Fiscale;Sede;Prestazione;Lordo;Trattenuta %;Trattenuta €;Tasse Stimate %;Netto Stimato;Pagamento';
    const rows = filteredEntries.map((e) => {
      const calc = calcEntryAmounts(e.grossAmount, e.structureFeePct, e.estimatedTaxPct ?? cfg.estimatedTaxPct);
      return [
        e.date,
        e.lastName,
        e.firstName,
        e.fiscalCode || '',
        e.locationName || '',
        e.service,
        calc.gross.toFixed(2).replace('.', ','),
        e.structureFeePct,
        calc.structureFee.toFixed(2).replace('.', ','),
        e.estimatedTaxPct ?? cfg.estimatedTaxPct,
        calc.net.toFixed(2).replace('.', ','),
        e.paymentMethod || '',
      ].join(';');
    });
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Registro_Prestazioni_${selectedYear}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const availableYears = useMemo(() => {
    const set = new Set([currentYear]);
    entries.forEach((e) => {
      if (e.date) set.add(e.date.slice(0, 4));
    });
    return Array.from(set).sort().reverse();
  }, [entries, currentYear]);

  const filteredEntries = useMemo(() => {
    return entries
      .filter((e) => (!selectedYear || (e.date || '').startsWith(selectedYear)))
      .filter((e) => (!selectedLocation || e.locationName === selectedLocation))
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [entries, selectedYear, selectedLocation]);

  const totals = useMemo(() => {
    return filteredEntries.reduce(
      (acc, e) => {
        const c = calcEntryAmounts(e.grossAmount, e.structureFeePct, e.estimatedTaxPct ?? cfg.estimatedTaxPct);
        acc.gross += c.gross;
        acc.structureFee += c.structureFee;
        acc.estTax += c.estTax;
        acc.net += c.net;
        if ((e.date || '').startsWith(currentMonth)) acc.monthGross += c.gross;
        return acc;
      },
      { gross: 0, structureFee: 0, estTax: 0, net: 0, monthGross: 0 }
    );
  }, [filteredEntries, cfg.estimatedTaxPct, currentMonth]);

  const previewCalc = calcEntryAmounts(
    String(form.grossAmount).replace(',', '.'),
    String(form.structureFeePct).replace(',', '.'),
    cfg.estimatedTaxPct
  );

  return (
    <div>
      {/* Riepilogo KPI Annuo Lordo / Netto */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12, marginBottom: 16 }}>
        <div className="card" style={{ marginBottom: 0 }}>
          <div className="muted" style={{ fontSize: '0.78rem', fontWeight: 600 }}>LORDO ANNUO ({selectedYear})</div>
          <div style={{ fontSize: '1.45rem', fontWeight: 700, marginTop: 4 }}>{euro(totals.gross)}</div>
          <div className="muted" style={{ fontSize: '0.78rem', marginTop: 2 }}>
            {filteredEntries.length} prestazioni · Mese: {euro(totals.monthGross)}
          </div>
        </div>

        <div className="card" style={{ marginBottom: 0 }}>
          <div className="muted" style={{ fontSize: '0.78rem', fontWeight: 600 }}>TRATTENUTA STRUTTURA / ALPI</div>
          <div style={{ fontSize: '1.45rem', fontWeight: 700, marginTop: 4, color: '#b45309' }}>
            - {euro(totals.structureFee)}
          </div>
          <div className="muted" style={{ fontSize: '0.78rem', marginTop: 2 }}>
            Imponibile medico: {euro(totals.gross - totals.structureFee)}
          </div>
        </div>

        <div className="card" style={{ marginBottom: 0 }}>
          <div className="muted" style={{ fontSize: '0.78rem', fontWeight: 600 }}>
            STIMA TASSE ({cfg.estimatedTaxPct}%)
          </div>
          <div style={{ fontSize: '1.45rem', fontWeight: 700, marginTop: 4, color: '#64748b' }}>
            - {euro(totals.estTax)}
          </div>
          <div className="muted" style={{ fontSize: '0.78rem', marginTop: 2 }}>
            Aliquota stimata modificabile
          </div>
        </div>

        <div className="card" style={{ marginBottom: 0, borderColor: '#bbf7d0', background: '#f0fdf4' }}>
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#15803d' }}>NETTO STIMATO IN TASCA</div>
          <div style={{ fontSize: '1.45rem', fontWeight: 700, marginTop: 4, color: '#15803d' }}>
            {euro(totals.net)}
          </div>
          <div style={{ fontSize: '0.78rem', marginTop: 2, color: '#166534' }}>
            Al netto di struttura e tasse
          </div>
        </div>
      </div>

      {/* Configurazione Intramoenia / Aliquote / Fatture in Cloud */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div>
            <strong style={{ fontSize: '0.94rem' }}>
              Regime attivo: {cfg.billingRegime === 'intramoenia' ? 'Intramoenia (ALPI)' : 'Libera Professione / P.IVA'}
            </strong>
            <div className="muted" style={{ fontSize: '0.82rem' }}>
              Trattenuta struttura default: {cfg.structureFeePct}% · Stima tasse: {cfg.estimatedTaxPct}%
              {cfg.ficToken ? ' · Fatture in Cloud collegato' : ''}
            </div>
          </div>
          <button type="button" className="btn" onClick={() => setShowConfig((v) => !v)}>
            <Settings2 size={15} /> {showConfig ? 'Chiudi parametri' : 'Configura % Intramoenia / Fatture in Cloud'}
          </button>
        </div>

        {showConfig && (
          <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 10, marginBottom: 12 }}>
              <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                Modalità attività
                <select
                  value={cfg.billingRegime}
                  onChange={(e) => setCfg({ ...cfg, billingRegime: e.target.value })}
                  style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid var(--border)', marginTop: 4 }}
                >
                  <option value="intramoenia">Intramoenia (ALPI)</option>
                  <option value="private">Libera Professione (P.IVA)</option>
                </select>
              </label>
              <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                Trattenuta Struttura / Clinica (%)
                <input
                  type="number"
                  min="0"
                  max="90"
                  value={cfg.structureFeePct}
                  onChange={(e) => setCfg({ ...cfg, structureFeePct: e.target.value })}
                  style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid var(--border)', marginTop: 4 }}
                />
              </label>
              <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                Stima Tasse / IRPEF (%)
                <input
                  type="number"
                  min="0"
                  max="70"
                  value={cfg.estimatedTaxPct}
                  onChange={(e) => setCfg({ ...cfg, estimatedTaxPct: e.target.value })}
                  style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid var(--border)', marginTop: 4 }}
                />
              </label>
              <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                P.IVA Medico (per ricevute PDF)
                <input
                  type="text"
                  value={cfg.fiscalVat}
                  onChange={(e) => setCfg({ ...cfg, fiscalVat: e.target.value })}
                  placeholder="Opzionale in intramoenia"
                  style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid var(--border)', marginTop: 4 }}
                />
              </label>
              <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                C.F. Medico (per ricevute PDF)
                <input
                  type="text"
                  value={cfg.fiscalCodeDoctor}
                  onChange={(e) => setCfg({ ...cfg, fiscalCodeDoctor: e.target.value })}
                  placeholder="Opzionale"
                  style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid var(--border)', marginTop: 4 }}
                />
              </label>
              <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                Fatture in Cloud — Company ID
                <input
                  type="text"
                  value={cfg.ficCompanyId}
                  onChange={(e) => setCfg({ ...cfg, ficCompanyId: e.target.value })}
                  placeholder="Es. 123456"
                  style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid var(--border)', marginTop: 4 }}
                />
              </label>
              <label style={{ fontSize: '0.8rem', fontWeight: 600, gridColumn: '1 / -1' }}>
                Fatture in Cloud — Token API personale (salvato solo sul tuo Google Drive)
                <input
                  type="password"
                  value={cfg.ficToken}
                  onChange={(e) => setCfg({ ...cfg, ficToken: e.target.value })}
                  placeholder="Incolla il token generato in Fatture in Cloud → Impostazioni → API"
                  style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid var(--border)', marginTop: 4 }}
                />
              </label>
            </div>
            <button type="button" className="btn btn-primary" onClick={handleSaveConfig}>
              <Save size={15} /> Salva parametri
            </button>
          </div>
        )}
      </div>

      {/* Form Registra Prestazione / Ricevuta */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Receipt size={18} /> Registra Paziente / Prestazione
          </h2>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn" onClick={handleImportFromOpenReport} style={{ fontSize: '0.82rem', padding: '6px 11px' }}>
              <UserCheck size={14} /> Importa dal Referto aperto
            </button>
            <HealthCardScannerButton apiKey={studioSettings.geminiApiKey} onScanned={handleCardScanned} />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: 9, marginBottom: 10 }}>
          <input
            type="date"
            value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
            style={{ padding: 8, borderRadius: 7, border: '1px solid var(--border)' }}
          />
          <input
            type="text"
            placeholder="Cognome *"
            value={form.lastName}
            onChange={(e) => setForm({ ...form, lastName: e.target.value })}
            style={{ padding: 8, borderRadius: 7, border: '1px solid var(--border)' }}
          />
          <input
            type="text"
            placeholder="Nome"
            value={form.firstName}
            onChange={(e) => setForm({ ...form, firstName: e.target.value })}
            style={{ padding: 8, borderRadius: 7, border: '1px solid var(--border)' }}
          />
          <input
            type="text"
            placeholder="Codice Fiscale"
            maxLength={16}
            value={form.fiscalCode}
            onChange={(e) => {
              const clean = e.target.value.toUpperCase().replace(/\s+/g, '');
              decodeCodiceFiscale(clean);
              setForm({ ...form, fiscalCode: clean });
            }}
            style={{ padding: 8, borderRadius: 7, border: '1px solid var(--border)', textTransform: 'uppercase' }}
          />
          <select
            value={form.locationName}
            onChange={(e) => setForm({ ...form, locationName: e.target.value })}
            style={{ padding: 8, borderRadius: 7, border: '1px solid var(--border)' }}
          >
            <option value="">Sede...</option>
            {(studioSettings.locations || []).map((l) => (
              <option key={l.id} value={l.name}>{l.name}</option>
            ))}
          </select>
          <input
            type="text"
            list="mariapp-service-presets"
            placeholder="Prestazione"
            value={form.service}
            onChange={(e) => setForm({ ...form, service: e.target.value })}
            style={{ padding: 8, borderRadius: 7, border: '1px solid var(--border)' }}
          />
          <datalist id="mariapp-service-presets">
            {SERVICE_PRESETS.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
          <input
            type="text"
            placeholder="Importo Lordo (€)"
            value={form.grossAmount}
            onChange={(e) => setForm({ ...form, grossAmount: e.target.value })}
            style={{ padding: 8, borderRadius: 7, border: '1px solid var(--border)', fontWeight: 600 }}
          />
          <input
            type="number"
            min="0"
            max="90"
            title="Trattenuta struttura/clinica % per questa prestazione"
            placeholder="Trattenuta %"
            value={form.structureFeePct}
            onChange={(e) => setForm({ ...form, structureFeePct: e.target.value })}
            style={{ padding: 8, borderRadius: 7, border: '1px solid var(--border)' }}
          />
          <select
            value={form.paymentMethod}
            onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
            style={{ padding: 8, borderRadius: 7, border: '1px solid var(--border)' }}
          >
            <option value="POS / Carta (tracciabile)">POS / Carta</option>
            <option value="Bonifico bancario">Bonifico</option>
            <option value="Cassa Ospedale / ALPI">Cassa Ospedale / ALPI</option>
            <option value="Contanti">Contanti</option>
          </select>
        </div>

        <div style={{ fontSize: '0.84rem', padding: '8px 12px', borderRadius: 8, background: '#f8fafc', border: '1px solid var(--border)', marginBottom: 12 }}>
          Anteprima calcolo: <strong>Lordo {euro(previewCalc.gross)}</strong> → Trattenuta struttura ({form.structureFeePct || 0}%): <strong>-{euro(previewCalc.structureFee)}</strong> → Tasse stimate ({cfg.estimatedTaxPct}%): <strong>-{euro(previewCalc.estTax)}</strong> → <strong style={{ color: '#15803d' }}>Netto stimato: {euro(previewCalc.net)}</strong>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" onClick={handleSaveOnly}>
            <Save size={15} /> Salva nel Registro (Intramoenia / Conteggio)
          </button>
          <button type="button" className="btn" onClick={handleSaveAndPdf}>
            <Download size={15} /> Salva + Ricevuta PDF
          </button>
          <button type="button" className="btn" onClick={handleSendToFic} disabled={busyFic}>
            <Send size={15} /> {busyFic ? 'Invio...' : 'Invia a Fatture in Cloud'}
          </button>
          <button type="button" className="btn" onClick={handleCopyFiscal}>
            <Copy size={15} /> Copia dati fiscali
          </button>
        </div>

        {msg && <p style={{ marginTop: 10, fontSize: '0.86rem' }}>{msg}</p>}
      </div>

      {/* Storico Annuo */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <h2 style={{ margin: 0 }}>Registro Prestazioni ({filteredEntries.length})</h2>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              style={{ padding: 7, borderRadius: 6, border: '1px solid var(--border)' }}
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>Anno {y}</option>
              ))}
            </select>
            <select
              value={selectedLocation}
              onChange={(e) => setSelectedLocation(e.target.value)}
              style={{ padding: 7, borderRadius: 6, border: '1px solid var(--border)' }}
            >
              <option value="">Tutte le sedi</option>
              {(studioSettings.locations || []).map((l) => (
                <option key={l.id} value={l.name}>{l.name}</option>
              ))}
            </select>
            <button type="button" className="btn" onClick={handleExportCsv} disabled={filteredEntries.length === 0}>
              <FileSpreadsheet size={15} /> Esporta CSV
            </button>
          </div>
        </div>

        {filteredEntries.length === 0 ? (
          <p className="muted">Nessuna prestazione registrata per il {selectedYear}.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {filteredEntries.map((e) => {
              const calc = calcEntryAmounts(e.grossAmount, e.structureFeePct, e.estimatedTaxPct ?? cfg.estimatedTaxPct);
              return (
                <div
                  key={e.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 10,
                    padding: '10px 12px',
                    border: '1px solid var(--border)',
                    borderRadius: 8,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700 }}>
                      {e.lastName.toUpperCase()} {e.firstName} — <span style={{ fontWeight: 500 }}>{e.service}</span>
                    </div>
                    <div className="muted" style={{ fontSize: '0.8rem', marginTop: 2 }}>
                      {e.date}
                      {e.locationName ? ` · ${e.locationName}` : ''}
                      {e.fiscalCode ? ` · CF: ${e.fiscalCode}` : ''}
                      {e.paymentMethod ? ` · ${e.paymentMethod}` : ''}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                    <div style={{ textAlign: 'right', fontSize: '0.84rem' }}>
                      <div>Lordo: <strong>{euro(calc.gross)}</strong></div>
                      <div style={{ color: '#15803d', fontWeight: 600 }}>Netto stimato: {euro(calc.net)}</div>
                    </div>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => downloadReceiptPdf(e, { ...studioSettings, ...cfg })}
                      title="Scarica Ricevuta PDF"
                      style={{ padding: 7 }}
                    >
                      <Download size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => persistEntries(entries.filter((x) => x.id !== e.id))}
                      title="Elimina riga"
                      style={{ padding: 7 }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
