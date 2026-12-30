import React, { useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import {
  Receipt,
  Plus,
  Trash2,
  Download,
  FileText,
  Copy,
  Send,
  Calendar,
  Save,
  Building2,
  Briefcase,
} from 'lucide-react';
import { saveJsonFile } from '../../engine/googleDrive.js';
import { DEFAULT_SERVICES } from '../settings/ServiceTariffManager.jsx';

function formatEur(n) {
  return `€ ${Number(n || 0).toFixed(2).replace('.', ',')}`;
}

function formatDateIt(iso) {
  if (!iso || !iso.includes('-')) return iso || '-';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function downloadReceiptPdf(entry, studioSettings) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210;
  const marginX = 18;
  const gross = Number(entry.grossAmount || 0);
  const needsStamp = gross > 77.47;
  const stampAmount = needsStamp ? 2 : 0;
  const total = gross + stampAmount;

  let y = 20;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(studioSettings.doctorName || 'Medico Specialista', marginX, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  y += 5.5;
  if (studioSettings.specialty) {
    doc.text(studioSettings.specialty, marginX, y);
    y += 4.8;
  }
  const fiscalLine = [
    studioSettings.vatNumber ? `P.IVA: ${studioSettings.vatNumber}` : '',
    studioSettings.doctorFiscalCode ? `C.F.: ${studioSettings.doctorFiscalCode}` : '',
    studioSettings.orderCode || '',
  ]
    .filter(Boolean)
    .join('  ·  ');
  if (fiscalLine) {
    doc.text(fiscalLine, marginX, y);
    y += 4.8;
  }
  if (studioSettings.phone || studioSettings.email) {
    doc.text(
      [studioSettings.phone ? `Tel: ${studioSettings.phone}` : '', studioSettings.email || '']
        .filter(Boolean)
        .join('  ·  '),
      marginX,
      y
    );
    y += 5;
  }

  doc.setDrawColor(30, 41, 59);
  doc.setLineWidth(0.4);
  doc.line(marginX, y + 2, W - marginX, y + 2);
  y += 12;

  // Intestazione Ricevuta
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(`RICEVUTA SANITARIA N. ${entry.receiptNumber || '-'}`, marginX, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Data: ${formatDateIt(entry.date)}`, W - marginX, y, { align: 'right' });
  y += 10;

  // Dati paziente
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.rect(marginX, y, W - marginX * 2, 20, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(`PAZIENTE: ${entry.patientName || '-'}`, marginX + 4, y + 7);
  doc.setFont('helvetica', 'normal');
  doc.text(`Codice Fiscale: ${entry.fiscalCode || 'Non indicato'}`, marginX + 4, y + 13);
  if (entry.locationName) {
    doc.text(`Sede: ${entry.locationName}`, W - marginX - 4, y + 13, { align: 'right' });
  }
  y += 28;

  // Tabella prestazione
  doc.setFillColor(241, 245, 249);
  doc.rect(marginX, y, W - marginX * 2, 8, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('Descrizione prestazione sanitaria', marginX + 3, y + 5.5);
  doc.text('Importo', W - marginX - 3, y + 5.5, { align: 'right' });
  y += 8;

  doc.rect(marginX, y, W - marginX * 2, 16);
  doc.setFont('helvetica', 'normal');
  const descLines = doc.splitTextToSize(entry.serviceName || 'Visita specialistica', W - marginX * 2 - 42);
  doc.text(descLines.slice(0, 2), marginX + 3, y + 6.5);
  doc.text(formatEur(gross), W - marginX - 3, y + 6.5, { align: 'right' });
  y += 16;

  if (needsStamp) {
    doc.rect(marginX, y, W - marginX * 2, 9);
    doc.text('Imposta di bollo (assolta sull’originale per importi > € 77,47)', marginX + 3, y + 6);
    doc.text(formatEur(stampAmount), W - marginX - 3, y + 6, { align: 'right' });
    y += 9;
  }

  doc.setFillColor(15, 23, 42);
  doc.rect(marginX, y, W - marginX * 2, 10, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('TOTALE QUIETANZATO', marginX + 3, y + 6.8);
  doc.text(formatEur(total), W - marginX - 3, y + 6.8, { align: 'right' });
  doc.setTextColor(15, 23, 42);
  y += 18;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Modalità di pagamento: ${entry.paymentMethod || 'Tracciabile (POS / Bonifico)'}`, marginX, y);
  y += 7;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  doc.text(
    'Prestazione sanitaria esente IVA ai sensi dell’art. 10, n. 18 del D.P.R. 633/1972.',
    marginX,
    y
  );
  y += 5;
  if (needsStamp) {
    doc.text(
      'Imposta di bollo € 2,00 applicata ai sensi del D.P.R. 642/1972 (spesa detraibile se pagata con mezzo tracciabile).',
      marginX,
      y
    );
  }

  const safeName = String(entry.patientName || 'Paziente').trim().replace(/\s+/g, '_');
  doc.save(`Ricevuta_${entry.receiptNumber || 'N'}_${safeName}_${entry.date || ''}.pdf`);
}

export default function BillingView({
  entries = [],
  visits = [],
  studioSettings = {},
  currentReport = null,
  driveConnected = false,
  billingProfile = 'intramoenia',
  onChangeEntries,
  onSaveStudioSettings,
}) {
  const canAlpi = billingProfile === 'intramoenia' || billingProfile === 'both';
  const canPrivate = billingProfile === 'private' || billingProfile === 'both';

  const [activeMode, setActiveMode] = useState(() =>
    billingProfile === 'private' ? 'private' : 'intramoenia'
  );
  const currentMode = billingProfile === 'both' ? activeMode : billingProfile;

  const currentYear = String(new Date().getFullYear());
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [selectedAgendaId, setSelectedAgendaId] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  // Parametri fiscali salvati in studioSettings
  const [alpiRetentionPct, setAlpiRetentionPct] = useState(
    () => String(studioSettings.alpiRetentionPct ?? 25)
  );
  const [taxEstimatePct, setTaxEstimatePct] = useState(
    () => String(studioSettings.taxEstimatePct ?? 35)
  );
  const [vatNumber, setVatNumber] = useState(() => studioSettings.vatNumber || '');
  const [doctorFiscalCode, setDoctorFiscalCode] = useState(
    () => studioSettings.doctorFiscalCode || ''
  );
  const [ficCompanyId, setFicCompanyId] = useState(() => studioSettings.ficCompanyId || '');
  const [ficToken, setFicToken] = useState(() => studioSettings.ficToken || '');

  const services = useMemo(() => {
    return Array.isArray(studioSettings.services) && studioSettings.services.length
      ? studioSettings.services
      : DEFAULT_SERVICES;
  }, [studioSettings.services]);

  const [form, setForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    patientName: '',
    fiscalCode: '',
    locationName: studioSettings.locations?.[0]?.name || '',
    serviceName: services[0]?.name || 'Prima visita urologica',
    grossAmount: String(services[0]?.price ?? 150),
    paymentMethod: 'POS / Carta',
    notes: '',
  });

  const persistEntries = async (nextEntries, okMsg = '') => {
    onChangeEntries(nextEntries);
    localStorage.setItem('mariapp_billing_entries', JSON.stringify(nextEntries));
    if (driveConnected) {
      try {
        await saveJsonFile('registro_economico.json', {
          updatedAt: new Date().toISOString(),
          entries: nextEntries,
        });
      } catch {
        // silenzioso se offline
      }
    }
    if (okMsg) setMsg(okMsg);
  };

  const handleSaveFiscalConfig = async () => {
    setBusy(true);
    setMsg('');
    try {
      const updated = {
        ...studioSettings,
        alpiRetentionPct: Number(String(alpiRetentionPct).replace(',', '.')) || 0,
        taxEstimatePct: Number(String(taxEstimatePct).replace(',', '.')) || 0,
        vatNumber: vatNumber.trim(),
        doctorFiscalCode: doctorFiscalCode.trim().toUpperCase(),
        ficCompanyId: ficCompanyId.trim(),
        ficToken: ficToken.trim(),
      };
      onSaveStudioSettings(updated);
      localStorage.setItem('mariapp_studio_settings', JSON.stringify(updated));
      if (driveConnected) {
        await saveJsonFile('studio_settings.json', updated);
      }
      setMsg('Parametri contabili salvati sul tuo Google Drive.');
    } catch (err) {
      setMsg(`Errore salvataggio parametri: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  const handleImportFromAgenda = (visitId) => {
    setSelectedAgendaId(visitId);
    const v = visits.find((item) => item.id === visitId);
    if (!v) return;
    const matchedService = services.find((s) => s.name === v.visitType);
    const priceToUse =
      Number(v.price) > 0
        ? Number(v.price)
        : matchedService
        ? Number(matchedService.price || 0)
        : Number(form.grossAmount || 0);

    setForm((prev) => ({
      ...prev,
      date: v.date || prev.date,
      patientName: `${(v.lastName || '').toUpperCase()} ${v.firstName || ''}`.trim(),
      fiscalCode: (v.fiscalCode || '').toUpperCase(),
      locationName: v.locationName || prev.locationName,
      serviceName: v.visitType || prev.serviceName,
      grossAmount: String(priceToUse),
    }));
    setMsg(`Dati precompilati dall’Agenda: ${v.lastName} ${v.firstName} (€ ${priceToUse.toFixed(2).replace('.', ',')}).`);
  };

  const handleImportFromCurrentReport = () => {
    const p = currentReport?.patient;
    if (!p?.lastName) {
      setMsg('Nessun paziente compilato nel Referto aperto.');
      return;
    }
    setForm((prev) => ({
      ...prev,
      date: p.visitDate || prev.date,
      patientName: `${(p.lastName || '').toUpperCase()} ${p.firstName || ''}`.trim(),
      fiscalCode: (p.fiscalCode || '').toUpperCase(),
      locationName: p.locationName || prev.locationName,
    }));
    setMsg(`Dati importati dal Referto aperto (${p.lastName} ${p.firstName}).`);
  };

  const handleSelectTariff = (serviceName) => {
    const found = services.find((s) => s.name === serviceName);
    setForm((prev) => ({
      ...prev,
      serviceName,
      grossAmount: found ? String(found.price ?? 0) : prev.grossAmount,
    }));
  };

  const handleAddEntry = async (e) => {
    e.preventDefault();
    if (!form.patientName.trim()) return;
    const gross = Number(String(form.grossAmount).replace(',', '.')) || 0;
    const yearPrefix = (form.date || currentYear).slice(0, 4);
    const sameYearPrivate = entries.filter(
      (en) => en.regime === 'private' && String(en.date || '').startsWith(yearPrefix)
    );
    const nextReceiptNum = `${sameYearPrivate.length + 1}/${yearPrefix}`;

    const entry = {
      id: `bill-${Date.now()}`,
      regime: currentMode,
      receiptNumber: currentMode === 'private' ? nextReceiptNum : '',
      date: form.date,
      patientName: form.patientName.trim(),
      fiscalCode: form.fiscalCode.trim().toUpperCase(),
      locationName: form.locationName,
      serviceName: form.serviceName.trim() || 'Visita specialistica',
      grossAmount: gross,
      paymentMethod: form.paymentMethod,
      notes: form.notes.trim(),
    };

    await persistEntries(
      [entry, ...entries],
      `Prestazione registrata (${currentMode === 'intramoenia' ? 'Intramoenia ALPI' : `Ricevuta ${nextReceiptNum}`}).`
    );
    setSelectedAgendaId('');
    setForm((prev) => ({
      ...prev,
      patientName: '',
      fiscalCode: '',
      notes: '',
    }));
  };

  const handleDeleteEntry = async (id) => {
    await persistEntries(
      entries.filter((en) => en.id !== id),
      'Voce rimossa dal registro.'
    );
  };

  const handleCopyFiscalData = async (en) => {
    const text = `Paziente: ${en.patientName}\nCF: ${en.fiscalCode || '-'}\nData: ${formatDateIt(en.date)}\nPrestazione: ${en.serviceName}\nImporto: ${formatEur(en.grossAmount)}\nPagamento: ${en.paymentMethod || '-'}`;
    await navigator.clipboard.writeText(text).catch(() => {});
    setMsg(`Dati fiscali copiati negli appunti per ${en.patientName}.`);
  };

  const handleSendFicDraft = async (en) => {
    if (!ficCompanyId.trim() || !ficToken.trim()) {
      setMsg('Inserisci prima Company ID e Access Token di Fatture in Cloud qui sopra e clicca Salva parametri.');
      return;
    }
    setBusy(true);
    setMsg('');
    try {
      const res = await fetch('/api/fic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyId: ficCompanyId.trim(),
          accessToken: ficToken.trim(),
          entry: en,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Errore Fatture in Cloud (${res.status})`);
      setMsg(`Bozza inviata su Fatture in Cloud per ${en.patientName}!`);
    } catch (err) {
      setMsg(`Fatture in Cloud: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  const visibleEntries = useMemo(() => {
    return entries
      .filter((en) => {
        const reg = en.regime || 'intramoenia';
        if (reg !== currentMode) return false;
        if (selectedYear && !String(en.date || '').startsWith(selectedYear)) return false;
        return true;
      })
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  }, [entries, currentMode, selectedYear]);

  const totals = useMemo(() => {
    const gross = visibleEntries.reduce((acc, en) => acc + (Number(en.grossAmount) || 0), 0);
    const retPct = Number(String(alpiRetentionPct).replace(',', '.')) || 0;
    const taxPct = Number(String(taxEstimatePct).replace(',', '.')) || 0;
    const retention = (gross * retPct) / 100;
    const taxable = Math.max(0, gross - retention);
    const taxes = (taxable * taxPct) / 100;
    const net = Math.max(0, taxable - taxes);
    return { gross, retention, taxable, taxes, net, count: visibleEntries.length };
  }, [visibleEntries, alpiRetentionPct, taxEstimatePct]);

  const handleExportCsv = () => {
    const header = [
      'Data',
      'Regime',
      'N_Ricevuta',
      'Paziente',
      'Codice_Fiscale',
      'Sede',
      'Prestazione',
      'Lordo_EUR',
      'Pagamento',
      'Note',
    ];
    const rows = visibleEntries.map((en) => [
      en.date || '',
      en.regime || currentMode,
      en.receiptNumber || '',
      `"${String(en.patientName || '').replace(/"/g, '""')}"`,
      en.fiscalCode || '',
      `"${String(en.locationName || '').replace(/"/g, '""')}"`,
      `"${String(en.serviceName || '').replace(/"/g, '""')}"`,
      Number(en.grossAmount || 0).toFixed(2).replace('.', ','),
      `"${String(en.paymentMethod || '').replace(/"/g, '""')}"`,
      `"${String(en.notes || '').replace(/"/g, '""')}"`,
    ]);
    const csv = [header.join(';'), ...rows.map((r) => r.join(';'))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Registro_${currentMode}_${selectedYear || 'tutti'}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const sortedAgenda = useMemo(() => {
    return [...visits].sort((a, b) =>
      `${b.date || ''} ${b.time || ''}`.localeCompare(`${a.date || ''} ${a.time || ''}`)
    );
  }, [visits]);

  return (
    <div>
      {/* Intestazione profilo attivo (Master può commutare; i colleghi vedono solo il profilo assegnato) */}
      <div
        className="card"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span className="badge ok" style={{ fontSize: '0.82rem' }}>
            {currentMode === 'intramoenia' ? (
              <>
                <Building2 size={14} /> Profilo attivo: Intramoenia (ALPI)
              </>
            ) : (
              <>
                <Briefcase size={14} /> Profilo attivo: Partita IVA (Libera Professione)
              </>
            )}
          </span>
          {billingProfile === 'both' && canAlpi && canPrivate && (
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className={`btn ${currentMode === 'intramoenia' ? 'btn-primary' : ''}`}
                onClick={() => setActiveMode('intramoenia')}
                style={{ padding: '6px 11px', fontSize: '0.8rem' }}
              >
                <Building2 size={14} /> Intramoenia (ALPI)
              </button>
              <button
                type="button"
                className={`btn ${currentMode === 'private' ? 'btn-primary' : ''}`}
                onClick={() => setActiveMode('private')}
                style={{ padding: '6px 11px', fontSize: '0.8rem' }}
              >
                <Briefcase size={14} /> Partita IVA
              </button>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Anno:</label>
          <input
            type="number"
            min="2020"
            max="2040"
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            style={{ width: 84, padding: 7, borderRadius: 6, border: '1px solid var(--border)' }}
          />
          <button type="button" className="btn" onClick={handleExportCsv}>
            <Download size={14} /> Export CSV
          </button>
        </div>
      </div>

      {msg && <div className="status-banner">{msg}</div>}

      {/* KPI Riepilogo Annuo */}
      {currentMode === 'intramoenia' ? (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <div className="card" style={{ margin: 0 }}>
            <div className="muted" style={{ fontSize: '0.78rem' }}>Lordo Annuo ({totals.count} visite)</div>
            <div style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: 4 }}>{formatEur(totals.gross)}</div>
          </div>
          <div className="card" style={{ margin: 0 }}>
            <div className="muted" style={{ fontSize: '0.78rem' }}>Trattenuta ALPI ({alpiRetentionPct}%)</div>
            <div style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: 4, color: '#b45309' }}>
              - {formatEur(totals.retention)}
            </div>
          </div>
          <div className="card" style={{ margin: 0 }}>
            <div className="muted" style={{ fontSize: '0.78rem' }}>Stima Tasse ({taxEstimatePct}%)</div>
            <div style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: 4, color: '#dc2626' }}>
              - {formatEur(totals.taxes)}
            </div>
          </div>
          <div className="card" style={{ margin: 0, background: '#f0fdf4', borderColor: '#bbf7d0' }}>
            <div style={{ fontSize: '0.78rem', color: '#166534', fontWeight: 600 }}>Netto Stimato in Tasca</div>
            <div style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: 4, color: '#15803d' }}>
              {formatEur(totals.net)}
            </div>
          </div>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <div className="card" style={{ margin: 0 }}>
            <div className="muted" style={{ fontSize: '0.78rem' }}>Fatturato Annuo P.IVA ({selectedYear})</div>
            <div style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: 4 }}>{formatEur(totals.gross)}</div>
          </div>
          <div className="card" style={{ margin: 0 }}>
            <div className="muted" style={{ fontSize: '0.78rem' }}>Ricevute Emesse</div>
            <div style={{ fontSize: '1.35rem', fontWeight: 700, marginTop: 4 }}>{totals.count}</div>
          </div>
        </div>
      )}

      {/* Parametri fiscali specifici del profilo */}
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
          <h2 style={{ margin: 0 }}>
            {currentMode === 'intramoenia'
              ? 'Parametri Calcolo Intramoenia (ALPI)'
              : 'Dati Fiscali Partita IVA & Fatture in Cloud'}
          </h2>
          <button type="button" className="btn btn-primary" onClick={handleSaveFiscalConfig} disabled={busy} style={{ padding: '6px 12px', fontSize: '0.82rem' }}>
            <Save size={14} /> Salva parametri
          </button>
        </div>

        {currentMode === 'intramoenia' ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: 4 }}>
                Trattenuta Azienda / Clinica (%)
              </label>
              <input
                type="number"
                step="0.5"
                value={alpiRetentionPct}
                onChange={(e) => setAlpiRetentionPct(e.target.value)}
                style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: 4 }}>
                Stima Aliquota IRPEF / Tasse (%)
              </label>
              <input
                type="number"
                step="0.5"
                value={taxEstimatePct}
                onChange={(e) => setTaxEstimatePct(e.target.value)}
                style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
              />
            </div>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
            <input
              type="text"
              placeholder="Partita IVA medico"
              value={vatNumber}
              onChange={(e) => setVatNumber(e.target.value)}
              style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
            />
            <input
              type="text"
              placeholder="Codice Fiscale medico"
              value={doctorFiscalCode}
              onChange={(e) => setDoctorFiscalCode(e.target.value.toUpperCase())}
              style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)', textTransform: 'uppercase' }}
            />
            <input
              type="text"
              placeholder="Fatture in Cloud: Company ID (opzionale)"
              value={ficCompanyId}
              onChange={(e) => setFicCompanyId(e.target.value)}
              style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
            />
            <input
              type="password"
              placeholder="Fatture in Cloud: Access Token (opzionale)"
              value={ficToken}
              onChange={(e) => setFicToken(e.target.value)}
              style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
            />
          </div>
        )}
      </div>

      {/* Form nuova registrazione con importazione 1-clic da Agenda (tariffa preimpostata) */}
      <form onSubmit={handleAddEntry} className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Receipt size={18} /> Nuova Prestazione
          </h2>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <select
              value={selectedAgendaId}
              onChange={(e) => handleImportFromAgenda(e.target.value)}
              style={{ padding: '7px 10px', borderRadius: 6, border: '1px solid var(--border)', fontSize: '0.82rem', maxWidth: 320 }}
            >
              <option value="">📅 Importa da Agenda (tariffa preimpostata)...</option>
              {sortedAgenda.slice(0, 40).map((v) => (
                <option key={v.id} value={v.id}>
                  {v.date} {v.time} · {(v.lastName || '').toUpperCase()} {v.firstName} — {v.visitType}
                  {Number(v.price) > 0 ? ` (€ ${Number(v.price).toFixed(0)})` : ''}
                </option>
              ))}
            </select>
            <button type="button" className="btn" onClick={handleImportFromCurrentReport} style={{ padding: '7px 10px', fontSize: '0.82rem' }}>
              <Calendar size={14} /> Da Referto aperto
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: 8 }}>
          <input
            type="date"
            value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
            style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
          />
          <input
            type="text"
            placeholder="Cognome e Nome paziente *"
            value={form.patientName}
            onChange={(e) => setForm({ ...form, patientName: e.target.value })}
            required
            style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
          />
          <input
            type="text"
            placeholder="Codice Fiscale paziente"
            maxLength={16}
            value={form.fiscalCode}
            onChange={(e) => setForm({ ...form, fiscalCode: e.target.value.toUpperCase() })}
            style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)', textTransform: 'uppercase' }}
          />
          <select
            value={form.serviceName}
            onChange={(e) => handleSelectTariff(e.target.value)}
            style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
          >
            {services.map((s) => (
              <option key={s.id} value={s.name}>
                {s.name} (€ {Number(s.price || 0).toFixed(0)})
              </option>
            ))}
            {!services.some((s) => s.name === form.serviceName) && form.serviceName && (
              <option value={form.serviceName}>{form.serviceName}</option>
            )}
          </select>
          <input
            type="text"
            placeholder="Importo Lordo € *"
            value={form.grossAmount}
            onChange={(e) => setForm({ ...form, grossAmount: e.target.value })}
            required
            style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)', fontWeight: 700 }}
          />
          <select
            value={form.locationName}
            onChange={(e) => setForm({ ...form, locationName: e.target.value })}
            style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
          >
            <option value="">Sede...</option>
            {(studioSettings.locations || []).map((l) => (
              <option key={l.id || l.name} value={l.name}>{l.name}</option>
            ))}
          </select>
          <select
            value={form.paymentMethod}
            onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
            style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
          >
            <option value="POS / Carta">POS / Carta</option>
            <option value="Bonifico">Bonifico</option>
            <option value="Cassa Aziendale / CUP">Cassa Aziendale / CUP</option>
            <option value="Contanti">Contanti</option>
          </select>
          <button type="submit" className="btn btn-primary">
            <Plus size={15} /> Registra
          </button>
        </div>
      </form>

      {/* Elenco movimenti */}
      <div className="card">
        <h2 style={{ marginBottom: 12 }}>
          {currentMode === 'intramoenia'
            ? `Registro Intramoenia ${selectedYear} (${visibleEntries.length})`
            : `Ricevute & Prestazioni P.IVA ${selectedYear} (${visibleEntries.length})`}
        </h2>

        {visibleEntries.length === 0 ? (
          <p className="muted">Nessuna prestazione registrata per questo anno.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {visibleEntries.map((en) => (
              <div
                key={en.id}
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
                    {en.receiptNumber ? `[Ric. ${en.receiptNumber}] ` : ''}
                    {en.patientName} — <span style={{ color: '#0f172a' }}>{formatEur(en.grossAmount)}</span>
                  </div>
                  <div className="muted" style={{ fontSize: '0.82rem', display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 2 }}>
                    <span>{formatDateIt(en.date)}</span>
                    <span>{en.serviceName}</span>
                    {en.locationName && <span>Sede: {en.locationName}</span>}
                    {en.fiscalCode && <span>CF: {en.fiscalCode}</span>}
                    {en.paymentMethod && <span>{en.paymentMethod}</span>}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {currentMode === 'private' && (
                    <>
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => downloadReceiptPdf(en, studioSettings)}
                        style={{ padding: '6px 10px', fontSize: '0.78rem' }}
                      >
                        <FileText size={13} /> Ricevuta PDF
                      </button>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => handleCopyFiscalData(en)}
                        style={{ padding: '6px 9px', fontSize: '0.78rem' }}
                      >
                        <Copy size={13} /> Copia dati
                      </button>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => handleSendFicDraft(en)}
                        disabled={busy}
                        style={{ padding: '6px 9px', fontSize: '0.78rem' }}
                      >
                        <Send size={13} /> Fatture in Cloud
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    className="btn"
                    onClick={() => handleDeleteEntry(en.id)}
                    title="Elimina voce"
                    style={{ padding: 7 }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
