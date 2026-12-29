import React, { useRef, useState } from 'react';
import { Calendar, Mail, FileUp, FileSpreadsheet, MapPin, Clock, Trash2, ArrowRight } from 'lucide-react';
import ManualVisitForm from './ManualVisitForm.jsx';
import { parseAgendaFile } from '../../engine/importers/importIcsCsv.js';
import { importVisitsFromPdf } from '../../engine/importers/importPdfAgenda.js';
import { importVisitsFromGmail } from '../../engine/importers/importGmail.js';
import { saveJsonFile } from '../../engine/googleDrive.js';

export default function AgendaView({
  visits = [],
  locations = [],
  driveConnected = false,
  apiKey = '',
  onChangeVisits,
  onOpenReport,
}) {
  const icsCsvRef = useRef(null);
  const pdfRef = useRef(null);
  const [filterDate, setFilterDate] = useState('');
  const [filterLocation, setFilterLocation] = useState('');
  const [gmailQuery, setGmailQuery] = useState('prenotazione OR visita OR Montallegro newer_than:14d');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const persistVisits = async (nextVisits) => {
    onChangeVisits(nextVisits);
    localStorage.setItem('mariapp_agenda_visits', JSON.stringify(nextVisits));
    if (driveConnected) {
      try {
        await saveJsonFile('agenda_condivisa.json', {
          updatedAt: new Date().toISOString(),
          visits: nextVisits,
        });
      } catch {
        // silenzioso se offline temporaneo
      }
    }
  };

  const handleAddSingle = (visit) => {
    persistVisits([...visits, visit]);
    setMsg(`Appuntamento aggiunto: ${visit.lastName} ${visit.firstName}`);
  };

  const handleRemove = (id) => {
    persistVisits(visits.filter((v) => v.id !== id));
  };

  const handleImportIcsCsv = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMsg('');
    try {
      const imported = await parseAgendaFile(file);
      if (!imported.length) {
        setMsg('Nessuna visita trovata nel file selezionato.');
      } else {
        await persistVisits([...visits, ...imported]);
        setMsg(`Importate ${imported.length} visite da ${file.name}.`);
      }
    } catch (err) {
      setMsg(`Errore importazione file: ${err.message}`);
    }
    e.target.value = '';
  };

  const handleImportPdf = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setMsg('');
    try {
      const imported = await importVisitsFromPdf(file, apiKey);
      if (!imported.length) {
        setMsg('Nessuna visita rilevata nel PDF.');
      } else {
        await persistVisits([...visits, ...imported]);
        setMsg(`Importate ${imported.length} visite dal PDF ${file.name}.`);
      }
    } catch (err) {
      setMsg(`Errore PDF agenda: ${err.message}`);
    } finally {
      setBusy(false);
    }
    e.target.value = '';
  };

  const handleImportGmail = async () => {
    setBusy(true);
    setMsg('');
    try {
      const imported = await importVisitsFromGmail({ query: gmailQuery, apiKey });
      if (!imported.length) {
        setMsg('Nessuna nuova prenotazione trovata in Gmail con questo filtro.');
      } else {
        await persistVisits([...visits, ...imported]);
        setMsg(`Importate ${imported.length} prenotazioni da Gmail.`);
      }
    } catch (err) {
      setMsg(`Errore Gmail: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  const filtered = visits
    .filter((v) => (!filterDate || v.date === filterDate))
    .filter((v) => (!filterLocation || v.locationName === filterLocation))
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));

  return (
    <div>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Calendar size={18} /> Importazione Visite
          </h2>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input ref={icsCsvRef} type="file" accept=".ics,.csv" onChange={handleImportIcsCsv} style={{ display: 'none' }} />
            <input ref={pdfRef} type="file" accept="application/pdf" onChange={handleImportPdf} style={{ display: 'none' }} />

            <button type="button" className="btn" onClick={() => icsCsvRef.current?.click()} disabled={busy}>
              <FileSpreadsheet size={15} /> Importa .ICS / .CSV
            </button>
            <button type="button" className="btn" onClick={() => pdfRef.current?.click()} disabled={busy}>
              <FileUp size={15} /> Importa lista PDF
            </button>
            <button type="button" className="btn btn-primary" onClick={handleImportGmail} disabled={busy}>
              <Mail size={15} /> {busy ? 'Lettura...' : 'Sincronizza da Gmail'}
            </button>
          </div>
        </div>

        <input
          type="text"
          value={gmailQuery}
          onChange={(e) => setGmailQuery(e.target.value)}
          placeholder="Filtro ricerca Gmail"
          style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid var(--border)', fontSize: '0.84rem' }}
        />
        {msg && <p style={{ marginTop: 8, fontSize: '0.86rem' }}>{msg}</p>}
      </div>

      <ManualVisitForm locations={locations} defaultDate={filterDate} onAdd={handleAddSingle} />

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <h2 style={{ margin: 0 }}>Visite in Agenda ({filtered.length})</h2>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              style={{ padding: 7, borderRadius: 6, border: '1px solid var(--border)' }}
            />
            <select
              value={filterLocation}
              onChange={(e) => setFilterLocation(e.target.value)}
              style={{ padding: 7, borderRadius: 6, border: '1px solid var(--border)' }}
            >
              <option value="">Tutte le sedi</option>
              {locations.map((l) => (
                <option key={l.id} value={l.name}>{l.name}</option>
              ))}
            </select>
            {(filterDate || filterLocation) && (
              <button type="button" className="btn" onClick={() => { setFilterDate(''); setFilterLocation(''); }}>
                Mostra tutte
              </button>
            )}
          </div>
        </div>

        {filtered.length === 0 ? (
          <p className="muted">Nessun appuntamento presente per i filtri selezionati.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {filtered.map((v) => {
              const locObj = locations.find((l) => l.name === v.locationName);
              return (
                <div
                  key={v.id}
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
                      {v.lastName.toUpperCase()} {v.firstName} ({v.sex}) — <span style={{ fontWeight: 500 }}>{v.visitType}</span>
                    </div>
                    <div className="muted" style={{ fontSize: '0.84rem', display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 2 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Clock size={13} /> {v.date} · {v.time}
                      </span>
                      {v.locationName && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <MapPin size={13} /> {v.locationName}{locObj?.address ? ` (${locObj.address})` : ''}
                        </span>
                      )}
                      {v.phone && <span>Tel: {v.phone}</span>}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="btn btn-primary" onClick={() => onOpenReport(v)} style={{ padding: '7px 12px', fontSize: '0.84rem' }}>
                      Apri Referto <ArrowRight size={14} />
                    </button>
                    <button type="button" className="btn" onClick={() => handleRemove(v.id)} style={{ padding: 7 }}>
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
