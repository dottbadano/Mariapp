import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Plus,
  Trash2,
  RefreshCw,
  LogOut,
  Clock,
  MapPin,
  ShieldCheck,
  Ticket,
  CalendarPlus,
  MessageCircle,
  Mail,
  Share2,
} from 'lucide-react';
import { decodeCodiceFiscale } from '../../engine/codiceFiscale.js';
import { fetchSecretaryAgenda, saveSecretaryAgenda } from '../../engine/secretaryClient.js';
import {
  downloadAppointmentTicketPdf,
  downloadAppointmentIcs,
  openAppointmentWhatsApp,
  openAppointmentEmail,
  shareTicketFileIfSupported,
} from '../../engine/appointmentTicket.js';

const FALLBACK_SERVICES = [
  { id: 'srv-1', name: 'Prima visita urologica', price: 150, durationMin: 30, prepNotes: '' },
  { id: 'srv-2', name: 'Visita urologica di controllo', price: 100, durationMin: 20, prepNotes: '' },
];

export default function SecretaryPortalView({ session, onLogout }) {
  const [visits, setVisits] = useState([]);
  const [locations, setLocations] = useState(session.locations || []);
  const [services, setServices] = useState(FALLBACK_SERVICES);
  const [doctorInfo, setDoctorInfo] = useState({
    doctorName: session.doctorName || session.doctorEmail,
    specialty: '',
    phone: '',
    email: session.doctorEmail,
    locations: session.locations || [],
  });
  const [filterDate, setFilterDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [lastBooked, setLastBooked] = useState(null);

  const assignedLocation = session.locationName || '';

  const [form, setForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    time: '09:00',
    lastName: '',
    firstName: '',
    fiscalCode: '',
    sex: 'M',
    birthDate: '',
    phone: '',
    serviceId: '',
    visitType: 'Prima visita urologica',
    price: '150',
    durationMin: 30,
    prepNotes: '',
    locationName: assignedLocation || session.locations?.[0]?.name || '',
  });

  const loadAgenda = async () => {
    setLoading(true);
    setMsg('');
    try {
      const data = await fetchSecretaryAgenda(session.token);
      setVisits(data.visits || []);

      const nextLocs = Array.isArray(data.locations) && data.locations.length
        ? data.locations
        : session.locations || [];
      setLocations(nextLocs);

      const nextServices = Array.isArray(data.services) && data.services.length
        ? data.services
        : FALLBACK_SERVICES;
      setServices(nextServices);

      if (data.doctorInfo) {
        setDoctorInfo({
          ...data.doctorInfo,
          locations: nextLocs,
        });
      }

      setForm((prev) => {
        const firstSrv = nextServices[0];
        return {
          ...prev,
          locationName: assignedLocation || prev.locationName || nextLocs[0]?.name || '',
          serviceId: prev.serviceId || firstSrv?.id || '',
          visitType: prev.serviceId ? prev.visitType : firstSrv?.name || prev.visitType,
          price: prev.serviceId ? prev.price : String(firstSrv?.price ?? prev.price),
          durationMin: prev.serviceId ? prev.durationMin : firstSrv?.durationMin || 30,
          prepNotes: prev.serviceId ? prev.prepNotes : firstSrv?.prepNotes || '',
        };
      });
    } catch (err) {
      setMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAgenda();
  }, []);

  const handleServiceSelect = (serviceId) => {
    const found = services.find((s) => s.id === serviceId);
    if (!found) {
      setForm((prev) => ({ ...prev, serviceId: '' }));
      return;
    }
    setForm((prev) => ({
      ...prev,
      serviceId: found.id,
      visitType: found.name,
      price: String(found.price ?? 0),
      durationMin: found.durationMin || 30,
      prepNotes: found.prepNotes || '',
    }));
  };

  const handleCfChange = (val) => {
    const clean = val.toUpperCase().replace(/\s+/g, '');
    const decoded = decodeCodiceFiscale(clean);
    if (decoded) {
      setForm((prev) => ({
        ...prev,
        fiscalCode: clean,
        birthDate: prev.birthDate || decoded.birthDate,
        sex: decoded.sex,
      }));
    } else {
      setForm((prev) => ({ ...prev, fiscalCode: clean }));
    }
  };

  const persist = async (nextVisits, okMsg) => {
    setSaving(true);
    setMsg('');
    try {
      await saveSecretaryAgenda(session.token, nextVisits);
      setVisits(nextVisits);
      setMsg(okMsg);
    } catch (err) {
      setMsg(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!form.lastName.trim()) return;
    const locName = assignedLocation || form.locationName;
    const locObj = locations.find((l) => l.name === locName);
    const numericPrice = Number(String(form.price).replace(',', '.')) || 0;

    const newVisit = {
      id: `sec-${Date.now()}`,
      date: form.date,
      time: form.time,
      lastName: form.lastName.trim(),
      firstName: form.firstName.trim(),
      fiscalCode: form.fiscalCode.trim().toUpperCase(),
      sex: form.sex,
      birthDate: form.birthDate,
      phone: form.phone.trim(),
      visitType: form.visitType.trim() || 'Visita specialistica',
      price: numericPrice,
      durationMin: Number(form.durationMin) || 30,
      prepNotes: form.prepNotes || '',
      locationName: locName,
      locationAddress: locObj?.address || '',
    };

    await persist(
      [...visits, newVisit],
      `Appuntamento salvato sul Drive del medico: ${newVisit.lastName} ${newVisit.firstName}. Ora puoi inviare il biglietto al paziente qui sotto.`
    );
    setLastBooked(newVisit);
    setForm((prev) => ({
      ...prev,
      lastName: '',
      firstName: '',
      fiscalCode: '',
      birthDate: '',
      phone: '',
    }));
  };

  const handleRemove = async (id) => {
    const next = visits.filter((v) => v.id !== id);
    if (lastBooked?.id === id) setLastBooked(null);
    await persist(next, 'Appuntamento rimosso dall’Agenda.');
  };

  const handleSharePdf = async (visit) => {
    try {
      const shared = await shareTicketFileIfSupported(visit, doctorInfo);
      if (!shared) {
        setMsg(`Biglietto PDF scaricato per ${visit.lastName}: ora puoi allegarlo su WhatsApp o Email.`);
      }
    } catch {
      downloadAppointmentTicketPdf(visit, doctorInfo);
    }
  };

  const filtered = visits
    .filter((v) => (!filterDate || v.date === filterDate))
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div>
            <div className="brand-title">MariApp · Portale Segreteria</div>
            <div className="brand-sub">
              Agenda di {doctorInfo.doctorName}
              {assignedLocation ? ` · Sede: ${assignedLocation}` : ' · Tutte le sedi'}
            </div>
          </div>

          <div className="topbar-actions">
            <span className="badge ok">
              <span className="live-dot" /> {session.secretaryEmail}
            </span>
            <button type="button" className="btn" onClick={loadAgenda} disabled={loading}>
              <RefreshCw size={14} /> Aggiorna
            </button>
            <button type="button" className="btn" onClick={onLogout}>
              <LogOut size={14} /> Esci
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        <div className="page-header">
          <div>
            <h1 className="page-title">Gestione Appuntamenti &amp; Biglietti Paziente</h1>
            <p className="page-subtitle">
              Prenota con il tariffario del medico e invia subito il biglietto PDF + promemoria calendario su WhatsApp o Email.
            </p>
          </div>
        </div>

        {msg && <div className="status-banner">{msg}</div>}

        {/* Barra rapida invio biglietto subito dopo la prenotazione */}
        {lastBooked && (
          <div
            className="card"
            style={{
              background: '#f0fdf4',
              borderColor: '#bbf7d0',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <div>
              <div style={{ fontWeight: 700, color: '#15803d' }}>
                Biglietto pronto per {lastBooked.lastName.toUpperCase()} {lastBooked.firstName}
              </div>
              <div style={{ fontSize: '0.82rem', color: '#166534' }}>
                {lastBooked.date} · {lastBooked.time} — {lastBooked.visitType}
                {Number(lastBooked.price) > 0 ? ` (€ ${Number(lastBooked.price).toFixed(2).replace('.', ',')})` : ''}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary" onClick={() => downloadAppointmentTicketPdf(lastBooked, doctorInfo)}>
                <Ticket size={14} /> Scarica Biglietto PDF
              </button>
              <button type="button" className="btn" onClick={() => downloadAppointmentIcs(lastBooked, doctorInfo)}>
                <CalendarPlus size={14} /> File Calendario (.ics)
              </button>
              <button type="button" className="btn" onClick={() => openAppointmentWhatsApp(lastBooked, doctorInfo)}>
                <MessageCircle size={14} /> WhatsApp
              </button>
              <button type="button" className="btn" onClick={() => openAppointmentEmail(lastBooked, doctorInfo)}>
                <Mail size={14} /> Email
              </button>
              <button type="button" className="btn" onClick={() => handleSharePdf(lastBooked)} title="Condividi file PDF da mobile/tablet">
                <Share2 size={14} /> Condividi PDF
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleAdd} className="card">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <Calendar size={18} /> Nuova Prenotazione
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))', gap: 8 }}>
            <input
              type="date"
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
            />
            <input
              type="time"
              value={form.time}
              onChange={(e) => setForm({ ...form, time: e.target.value })}
              style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
            />
            <input
              type="text"
              placeholder="Cognome *"
              value={form.lastName}
              onChange={(e) => setForm({ ...form, lastName: e.target.value })}
              required
              style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
            />
            <input
              type="text"
              placeholder="Nome"
              value={form.firstName}
              onChange={(e) => setForm({ ...form, firstName: e.target.value })}
              style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
            />
            <input
              type="text"
              placeholder="Codice Fiscale"
              maxLength={16}
              value={form.fiscalCode}
              onChange={(e) => handleCfChange(e.target.value)}
              style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)', textTransform: 'uppercase' }}
            />
            <select
              value={form.sex}
              onChange={(e) => setForm({ ...form, sex: e.target.value })}
              style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
            >
              <option value="M">M</option>
              <option value="F">F</option>
            </select>
            <input
              type="date"
              title="Data di nascita"
              value={form.birthDate}
              onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
              style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
            />
            <input
              type="text"
              placeholder="Telefono (per WhatsApp)"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
            />

            {/* Selezione dal Tariffario del Medico */}
            <select
              value={form.serviceId}
              onChange={(e) => handleServiceSelect(e.target.value)}
              style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)', gridColumn: 'span 2' }}
            >
              <option value="">-- Seleziona dal Tariffario del medico --</option>
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} — € {Number(s.price || 0).toFixed(2).replace('.', ',')} ({s.durationMin || 30} min)
                </option>
              ))}
            </select>

            <input
              type="text"
              placeholder="Tariffa preimpostata €"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
              title="Tariffa preimpostata per la fattura"
              style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)', fontWeight: 600 }}
            />

            {assignedLocation ? (
              <input
                type="text"
                value={assignedLocation}
                disabled
                style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)', background: '#f1f5f9' }}
              />
            ) : (
              <select
                value={form.locationName}
                onChange={(e) => setForm({ ...form, locationName: e.target.value })}
                style={{ padding: 8, borderRadius: 6, border: '1px solid var(--border)' }}
              >
                <option value="">Sede...</option>
                {locations.map((l) => (
                  <option key={l.id || l.name} value={l.name}>{l.name}</option>
                ))}
              </select>
            )}

            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Plus size={15} /> {saving ? 'Salvataggio...' : 'Prenota'}
            </button>
          </div>
        </form>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
            <h2 style={{ margin: 0 }}>Appuntamenti in Agenda ({filtered.length})</h2>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                style={{ padding: 7, borderRadius: 6, border: '1px solid var(--border)' }}
              />
              {filterDate && (
                <button type="button" className="btn" onClick={() => setFilterDate('')}>
                  Tutte le date
                </button>
              )}
            </div>
          </div>

          {loading ? (
            <p className="muted">Caricamento agenda dal Drive del medico...</p>
          ) : filtered.length === 0 ? (
            <p className="muted">Nessun appuntamento presente.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {filtered.map((v) => (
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
                      {v.lastName.toUpperCase()} {v.firstName} ({v.sex}) —{' '}
                      <span style={{ fontWeight: 500 }}>{v.visitType}</span>
                      {Number(v.price) > 0 && (
                        <span className="badge" style={{ marginLeft: 8, fontSize: '0.74rem', padding: '2px 7px' }}>
                          € {Number(v.price).toFixed(2).replace('.', ',')}
                        </span>
                      )}
                    </div>
                    <div className="muted" style={{ fontSize: '0.84rem', display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 2 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Clock size={13} /> {v.date} · {v.time}
                      </span>
                      {v.locationName && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <MapPin size={13} /> {v.locationName}
                        </span>
                      )}
                      {v.phone && <span>Tel: {v.phone}</span>}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => downloadAppointmentTicketPdf(v, doctorInfo)}
                      title="Scarica Biglietto PDF stile treno"
                      style={{ padding: '6px 9px', fontSize: '0.78rem' }}
                    >
                      <Ticket size={14} /> PDF
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => downloadAppointmentIcs(v, doctorInfo)}
                      title="Scarica file Calendario .ics"
                      style={{ padding: '6px 9px', fontSize: '0.78rem' }}
                    >
                      <CalendarPlus size={14} /> .ics
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => openAppointmentWhatsApp(v, doctorInfo)}
                      title="Invia su WhatsApp con link calendario"
                      style={{ padding: '6px 9px', fontSize: '0.78rem' }}
                    >
                      <MessageCircle size={14} /> WA
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => openAppointmentEmail(v, doctorInfo)}
                      title="Invia via Email"
                      style={{ padding: '6px 9px', fontSize: '0.78rem' }}
                    >
                      <Mail size={14} /> Mail
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => handleRemove(v.id)}
                      disabled={saving}
                      title="Elimina appuntamento"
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
      </main>

      <footer className="app-footer">
        <div className="app-footer-inner">
          <span>Accesso Segreteria limitato alla sola Agenda</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <ShieldCheck size={14} /> Zero dati clinici accessibili · Salvataggio diretto su Drive del medico
          </span>
        </div>
      </footer>
    </div>
  );
}
