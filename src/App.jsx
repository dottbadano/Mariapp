import React, { useEffect, useState } from 'react';
import {
  Calendar,
  FileText,
  FolderOpen,
  Receipt,
  Settings,
  Camera,
  LogIn,
  QrCode,
  ShieldCheck,
  KeyRound,
  Lock,
  LogOut,
  Users,
  X,
} from 'lucide-react';
import GmbLogoSvg from './components/GmbLogoSvg.jsx';
import InstallAppModal from './components/InstallAppModal.jsx';
import MobileModeChooser from './components/scanner/MobileModeChooser.jsx';
import PhoneScannerView from './components/scanner/PhoneScannerView.jsx';
import StudioSettingsView from './components/settings/StudioSettingsView.jsx';
import ReportEditor, { createEmptyReport } from './components/report/ReportEditor.jsx';
import AgendaView from './components/agenda/AgendaView.jsx';
import SecretaryPortalView from './components/agenda/SecretaryPortalView.jsx';
import ArchiveView from './components/archive/ArchiveView.jsx';
import BillingView from './components/billing/BillingView.jsx';
import LicenseManagerView from './components/admin/LicenseManagerView.jsx';
import { DEFAULT_STUDIO_SETTINGS } from './config/studioDefaults.js';
import {
  getStoredClientId,
  initGoogleAuth,
  requestDriveToken,
  isDriveConnected,
  loadJsonFile,
} from './engine/googleDrive.js';
import { fetchMyLicense } from './engine/licenseClient.js';
import {
  loadSecretarySession,
  clearSecretarySession,
  loginAsSecretary,
} from './engine/secretaryClient.js';

const TAB_META = {
  agenda: {
    title: 'Agenda & Ambulatori',
    subtitle: 'Gestione appuntamenti, sedi operative e importazione visite',
  },
  report: {
    title: 'Refertazione Specialistica',
    subtitle: 'Acquisizione documentale, calcolatori clinici ed esportazione PDF A4',
  },
  archive: {
    title: 'Archivio Pazienti',
    subtitle: 'Consultazione storico referti salvati sul tuo Google Drive',
  },
  billing: {
    title: 'Contabilità & Prestazioni',
    subtitle: 'Gestione economica dedicata (Intramoenia ALPI / Partita IVA) collegata all’Agenda',
  },
  settings: {
    title: 'Impostazioni Studio',
    subtitle: 'Carta intestata, sedi ambulatoriali, tariffario, segreterie e chiave AI personale',
  },
  licenses: {
    title: 'Gestione Licenze Medici',
    subtitle: 'Controllo accessi, creazione account medici, scadenze e profili contabili',
  },
};

function createBlankDoctorSettings(email = '', fullName = '') {
  return {
    ...DEFAULT_STUDIO_SETTINGS,
    doctorName: fullName || '',
    specialty: '',
    affiliation: '',
    phone: '',
    email: email || '',
    orderCode: '',
    useGmbLogo: false,
    locations: [],
    secretaries: [],
    geminiApiKey: '',
  };
}

function loadLocalJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return fallback;
}

function getInviteParams() {
  try {
    const params = new URLSearchParams(window.location.search);
    const sec = (params.get('sec') || '').trim();
    const doc = (params.get('doc') || '').trim();
    return { sec, doc, hasInvite: Boolean(sec || doc) };
  } catch {
    return { sec: '', doc: '', hasInvite: false };
  }
}

function resolveBillingProfile(lic) {
  if (!lic) return 'none';
  if (lic.role === 'owner') return 'both';
  if (lic.billingProfile && lic.billingProfile !== 'none') return lic.billingProfile;
  if (lic.proBilling) return 'intramoenia';
  return 'none';
}

export default function App() {
  const invite = getInviteParams();

  const [secretarySession, setSecretarySession] = useState(() => loadSecretarySession());
  const [showSecretaryLogin, setShowSecretaryLogin] = useState(() => invite.hasInvite);
  const [secEmail, setSecEmail] = useState(() => invite.sec);
  const [secDoctor, setSecDoctor] = useState(() => invite.doc);
  const [secCode, setSecCode] = useState('');
  const [secBusy, setSecBusy] = useState(false);
  const [secError, setSecError] = useState('');

  const [activeTab, setActiveTab] = useState('agenda');
  const [mobileMode, setMobileMode] = useState(null);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const [driveConnected, setDriveConnected] = useState(() => isDriveConnected());
  const [license, setLicense] = useState(null);
  const [checkingLicense, setCheckingLicense] = useState(() => isDriveConnected());
  const [licenseError, setLicenseError] = useState('');
  const [studioSettings, setStudioSettings] = useState(() => ({
    ...DEFAULT_STUDIO_SETTINGS,
    ...loadLocalJson('mariapp_studio_settings', {}),
  }));
  const [visits, setVisits] = useState(() => loadLocalJson('mariapp_agenda_visits', []));
  const [billingEntries, setBillingEntries] = useState(() => loadLocalJson('mariapp_billing_entries', []));
  const [reportData, setReportData] = useState(createEmptyReport);
  const [statusMsg, setStatusMsg] = useState('');
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showInstallModal, setShowInstallModal] = useState(false);

  const handleLogout = () => {
    localStorage.removeItem('mariapp_google_token');
    localStorage.removeItem('mariapp_google_token_exp');
    localStorage.removeItem('mariapp_google_consented');
    window.location.reload();
  };

  const handleSecretaryLogout = () => {
    clearSecretarySession();
    setSecretarySession(null);
    setSecCode('');
  };

  const handleSecretaryLogin = async (e) => {
    e.preventDefault();
    setSecBusy(true);
    setSecError('');
    try {
      const session = await loginAsSecretary({
        secretaryEmail: secEmail.trim(),
        doctorEmail: secDoctor.trim(),
        accessCode: secCode.trim().toUpperCase(),
      });
      setSecretarySession(session);
      if (window.location.search) {
        window.history.replaceState({}, '', window.location.pathname);
      }
    } catch (err) {
      setSecError(err.message);
    } finally {
      setSecBusy(false);
    }
  };

  const verifyAndSync = async () => {
    setCheckingLicense(true);
    setLicenseError('');
    try {
      const lic = await fetchMyLicense();
      setLicense(lic);
      if (!lic.allowed) return;

      const isOwner = lic.role === 'owner';
      const billingProfile = resolveBillingProfile(lic);
      const hasProBilling = billingProfile !== 'none';
      const baseDefaults = isOwner
        ? DEFAULT_STUDIO_SETTINGS
        : createBlankDoctorSettings(lic.email, lic.fullName);

      try {
        const savedSettings = await loadJsonFile('studio_settings.json');
        const merged = savedSettings ? { ...baseDefaults, ...savedSettings } : baseDefaults;
        setStudioSettings(merged);
        localStorage.setItem('mariapp_studio_settings', JSON.stringify(merged));
        if (merged.geminiApiKey) {
          localStorage.setItem('mariapp_gemini_api_key', merged.geminiApiKey);
        }
      } catch {
        setStudioSettings(baseDefaults);
      }

      try {
        const savedAgenda = await loadJsonFile('agenda_condivisa.json');
        if (Array.isArray(savedAgenda?.visits)) {
          setVisits(savedAgenda.visits);
          localStorage.setItem('mariapp_agenda_visits', JSON.stringify(savedAgenda.visits));
        }
      } catch {
        // Prima connessione
      }

      if (hasProBilling) {
        try {
          const savedBilling = await loadJsonFile('registro_economico.json');
          if (Array.isArray(savedBilling?.entries)) {
            setBillingEntries(savedBilling.entries);
            localStorage.setItem('mariapp_billing_entries', JSON.stringify(savedBilling.entries));
          }
        } catch {
          // Prima connessione
        }
      }
    } catch (err) {
      setLicenseError(err.message);
    } finally {
      setCheckingLicense(false);
    }
  };

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', onResize);

    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);

    if (isDriveConnected() && !loadSecretarySession()) {
      verifyAndSync();
    }

    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
    };
  }, []);

  const handleInstallApp = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    setShowInstallModal(false);
  };

  const handleConnectDrive = () => {
    const clientId = getStoredClientId();
    if (!clientId) {
      setLicenseError('Google Client ID non configurato su Vercel (VITE_GOOGLE_CLIENT_ID).');
      return;
    }
    const ok = initGoogleAuth(clientId, async () => {
      setDriveConnected(true);
      await verifyAndSync();
    });
    if (ok) requestDriveToken();
  };

  const handleOpenVisitInReport = (visit) => {
    const fresh = createEmptyReport();
    fresh.patient = {
      ...fresh.patient,
      lastName: visit.lastName || '',
      firstName: visit.firstName || '',
      fiscalCode: visit.fiscalCode || '',
      sex: visit.sex === 'F' ? 'F' : 'M',
      birthDate: visit.birthDate || '',
      phone: visit.phone || '',
      visitDate: visit.date || fresh.patient.visitDate,
      locationName: visit.locationName || '',
    };
    setReportData(fresh);
    setActiveTab('report');
  };

  // Portale isolato per la Segreteria (senza Gmail, solo Agenda)
  if (secretarySession) {
    return (
      <SecretaryPortalView
        session={secretarySession}
        onLogout={handleSecretaryLogout}
      />
    );
  }

  if (!driveConnected) {
    return (
      <div className="mobile-chooser">
        <GmbLogoSvg width={104} />
        <div className="card" style={{ maxWidth: 430, width: '100%', textAlign: 'center', marginTop: 8 }}>
          <h1 style={{ fontSize: '1.35rem', marginBottom: 6 }}>MariApp</h1>

          {!showSecretaryLogin ? (
            <>
              <p className="muted" style={{ marginBottom: 18 }}>
                Accedi con il tuo account Google autorizzato per aprire l’ambulatorio e collegare il tuo Google Drive personale.
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleConnectDrive}
                style={{ width: '100%', padding: '12px 16px', marginBottom: 10 }}
              >
                <LogIn size={16} /> Accedi con Google (Medico)
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setSecError('');
                  setShowSecretaryLogin(true);
                }}
                style={{ width: '100%', marginBottom: 10 }}
              >
                <Users size={15} /> Accesso Segreteria (senza Gmail)
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => setShowInstallModal(true)}
                style={{ width: '100%' }}
              >
                <QrCode size={15} /> Installa App / QR Code
              </button>
              {licenseError && (
                <p style={{ marginTop: 12, fontSize: '0.84rem', color: 'var(--danger)' }}>{licenseError}</p>
              )}
            </>
          ) : (
            <form onSubmit={handleSecretaryLogin} style={{ textAlign: 'left' }}>
              <p className="muted" style={{ marginBottom: 14, textAlign: 'center' }}>
                Inserisci la tua email aziendale, l’email del medico e il codice di invito ricevuto.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 9, marginBottom: 14 }}>
                <input
                  type="email"
                  placeholder="Email segreteria (anche non-Gmail)"
                  value={secEmail}
                  onChange={(e) => setSecEmail(e.target.value)}
                  required
                  style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--border)' }}
                />
                <input
                  type="email"
                  placeholder="Email Google del medico"
                  value={secDoctor}
                  onChange={(e) => setSecDoctor(e.target.value)}
                  required
                  style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid var(--border)' }}
                />
                <input
                  type="text"
                  placeholder="Codice di accesso (es. ABCD-1234)"
                  value={secCode}
                  onChange={(e) => setSecCode(e.target.value.toUpperCase())}
                  required
                  style={{
                    width: '100%',
                    padding: 10,
                    borderRadius: 8,
                    border: '1px solid var(--border)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    fontWeight: 600,
                  }}
                />
              </div>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={secBusy}
                style={{ width: '100%', padding: '11px 16px', marginBottom: 8 }}
              >
                <Users size={15} /> {secBusy ? 'Accesso in corso...' : 'Entra in Agenda Segreteria'}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => setShowSecretaryLogin(false)}
                style={{ width: '100%' }}
              >
                Torna all’accesso Medico
              </button>
              {secError && (
                <p style={{ marginTop: 10, fontSize: '0.84rem', color: 'var(--danger)', textAlign: 'center' }}>
                  {secError}
                </p>
              )}
            </form>
          )}
        </div>
        {showInstallModal && (
          <InstallAppModal
            deferredPrompt={deferredPrompt}
            onInstallClick={handleInstallApp}
            onClose={() => setShowInstallModal(false)}
          />
        )}
      </div>
    );
  }

  if (checkingLicense) {
    return (
      <div className="mobile-chooser">
        <GmbLogoSvg width={86} />
        <p className="muted">Verifica licenza e connessione a Google Drive in corso...</p>
      </div>
    );
  }

  if (!license?.allowed) {
    const reasonText =
      license?.reason === 'expired'
        ? `La tua licenza è scaduta il ${license.expiresAt}.`
        : license?.reason === 'suspended'
        ? 'Il tuo account è attualmente sospeso.'
        : licenseError || 'Questo account Google non risulta ancora abilitato all’uso di MariApp.';

    return (
      <div className="mobile-chooser">
        <div className="card" style={{ maxWidth: 440, width: '100%', textAlign: 'center' }}>
          <Lock size={32} style={{ marginBottom: 10, color: 'var(--muted)' }} />
          <h2 style={{ fontSize: '1.18rem', marginBottom: 6 }}>Accesso riservato su licenza</h2>
          <p className="muted" style={{ marginBottom: 8 }}>{reasonText}</p>
          {license?.email && (
            <p style={{ fontSize: '0.84rem', fontWeight: 600, marginBottom: 16 }}>
              Account rilevato: {license.email}
            </p>
          )}
          <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" onClick={verifyAndSync}>
              Riprova verifica
            </button>
            <button type="button" className="btn" onClick={handleLogout}>
              <LogOut size={15} /> Cambia account Google
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (isMobile && mobileMode === null) {
    return (
      <MobileModeChooser
        deferredPrompt={deferredPrompt}
        onInstallClick={handleInstallApp}
        onChooseApp={() => setMobileMode('app')}
        onChooseScanner={() => setMobileMode('scanner')}
      />
    );
  }

  if (mobileMode === 'scanner') {
    return (
      <PhoneScannerView
        driveConnected={driveConnected}
        onConnectDrive={handleConnectDrive}
        onSwitchToApp={() => setMobileMode('app')}
      />
    );
  }

  const isOwner = license.role === 'owner';
  const billingProfile = resolveBillingProfile(license);
  const hasProBilling = billingProfile !== 'none';
  const safeTab = activeTab === 'billing' && !hasProBilling ? 'agenda' : activeTab;
  const currentMeta = TAB_META[safeTab] || TAB_META.agenda;
  const todayLabel = new Date().toLocaleDateString('it-IT', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <div className="brand-logo-wrap">
              <GmbLogoSvg width={42} />
            </div>
            <div>
              <div className="brand-title">MariApp</div>
              <div className="brand-sub">
                {studioSettings.doctorName || license.email}
                {studioSettings.specialty ? ` · ${studioSettings.specialty}` : ''}
              </div>
            </div>
          </div>

          <nav className="nav-tabs" aria-label="Navigazione principale">
            <button
              type="button"
              className={`nav-btn ${safeTab === 'agenda' ? 'active' : ''}`}
              onClick={() => setActiveTab('agenda')}
            >
              <Calendar size={15} /> Agenda
            </button>
            <button
              type="button"
              className={`nav-btn ${safeTab === 'report' ? 'active' : ''}`}
              onClick={() => setActiveTab('report')}
            >
              <FileText size={15} /> Referto
            </button>
            <button
              type="button"
              className={`nav-btn ${safeTab === 'archive' ? 'active' : ''}`}
              onClick={() => setActiveTab('archive')}
            >
              <FolderOpen size={15} /> Archivio
            </button>
            {hasProBilling && (
              <button
                type="button"
                className={`nav-btn ${safeTab === 'billing' ? 'active' : ''}`}
                onClick={() => setActiveTab('billing')}
              >
                <Receipt size={15} /> Contabilità
              </button>
            )}
            <button
              type="button"
              className={`nav-btn ${safeTab === 'settings' ? 'active' : ''}`}
              onClick={() => setActiveTab('settings')}
            >
              <Settings size={15} /> Impostazioni
            </button>
            {isOwner && (
              <button
                type="button"
                className={`nav-btn ${safeTab === 'licenses' ? 'active' : ''}`}
                onClick={() => setActiveTab('licenses')}
              >
                <KeyRound size={15} /> Licenze
              </button>
            )}
          </nav>

          <div className="topbar-actions">
            <button
              type="button"
              className="btn"
              onClick={() => setShowInstallModal(true)}
              title="Installa app e QR Code"
            >
              <QrCode size={15} /> Installa / QR
            </button>
            {isMobile && (
              <button type="button" className="btn" onClick={() => setMobileMode('scanner')}>
                <Camera size={15} /> Scanner
              </button>
            )}
            <span className="badge ok">
              <span className="live-dot" /> Drive attivo
            </span>
            <button type="button" className="btn" onClick={handleLogout} title="Esci" style={{ padding: '7px 9px' }}>
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </header>

      <main className="main-content">
        <div className="page-header">
          <div>
            <h1 className="page-title">{currentMeta.title}</h1>
            <p className="page-subtitle">{currentMeta.subtitle}</p>
          </div>
          <span className="page-meta-pill">{todayLabel}</span>
        </div>

        {license.daysLeft !== null && license.daysLeft <= 15 && (
          <div className="status-banner" style={{ borderLeftColor: '#d97706' }}>
            <span>
              Promemoria: la tua licenza scade tra <strong>{license.daysLeft} giorni</strong> ({license.expiresAt}).
            </span>
          </div>
        )}

        {statusMsg && (
          <div className="status-banner">
            <span>{statusMsg}</span>
            <button
              type="button"
              onClick={() => setStatusMsg('')}
              style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--muted)', display: 'inline-flex' }}
              aria-label="Chiudi avviso"
            >
              <X size={15} />
            </button>
          </div>
        )}

        {safeTab === 'agenda' && (
          <AgendaView
            visits={visits}
            locations={studioSettings.locations || []}
            driveConnected={driveConnected}
            apiKey={studioSettings.geminiApiKey}
            onChangeVisits={setVisits}
            onOpenReport={handleOpenVisitInReport}
          />
        )}

        {safeTab === 'report' && (
          <ReportEditor
            report={reportData}
            locations={studioSettings.locations || []}
            studioSettings={studioSettings}
            driveConnected={driveConnected}
            onChange={setReportData}
          />
        )}

        {safeTab === 'archive' && (
          <ArchiveView driveConnected={driveConnected} />
        )}

        {safeTab === 'billing' && hasProBilling && (
          <BillingView
            entries={billingEntries}
            visits={visits}
            studioSettings={studioSettings}
            currentReport={reportData}
            driveConnected={driveConnected}
            billingProfile={billingProfile}
            onChangeEntries={setBillingEntries}
            onSaveStudioSettings={setStudioSettings}
          />
        )}

        {safeTab === 'settings' && (
          <StudioSettingsView
            settings={studioSettings}
            onSaveSettings={setStudioSettings}
          />
        )}

        {safeTab === 'licenses' && isOwner && (
          <LicenseManagerView />
        )}
      </main>

      <footer className="app-footer">
        <div className="app-footer-inner">
          <span>
            {studioSettings.doctorName || license.email}
            {studioSettings.orderCode ? ` · ${studioSettings.orderCode}` : ''}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <ShieldCheck size={14} /> Zero server clinici · Archivio diretto su Google Drive
          </span>
        </div>
      </footer>

      {showInstallModal && (
        <InstallAppModal
          deferredPrompt={deferredPrompt}
          onInstallClick={handleInstallApp}
          onClose={() => setShowInstallModal(false)}
        />
      )}
    </div>
  );
}
