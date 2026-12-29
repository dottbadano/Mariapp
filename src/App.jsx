import React, { useEffect, useState } from 'react';
import {
  Calendar,
  FileText,
  FolderOpen,
  Settings,
  Camera,
  LogIn,
  QrCode,
  ShieldCheck,
  X,
} from 'lucide-react';
import GmbLogoSvg from './components/GmbLogoSvg.jsx';
import InstallAppModal from './components/InstallAppModal.jsx';
import MobileModeChooser from './components/scanner/MobileModeChooser.jsx';
import PhoneScannerView from './components/scanner/PhoneScannerView.jsx';
import StudioSettingsView from './components/settings/StudioSettingsView.jsx';
import ReportEditor, { createEmptyReport } from './components/report/ReportEditor.jsx';
import AgendaView from './components/agenda/AgendaView.jsx';
import ArchiveView from './components/archive/ArchiveView.jsx';
import { DEFAULT_STUDIO_SETTINGS } from './config/studioDefaults.js';
import {
  getStoredClientId,
  initGoogleAuth,
  requestDriveToken,
  isDriveConnected,
  loadJsonFile,
} from './engine/googleDrive.js';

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
  settings: {
    title: 'Impostazioni Studio',
    subtitle: 'Intestazione, sedi ambulatoriali, segreterie e chiave AI personale',
  },
};

function loadLocalSettings() {
  try {
    const raw = localStorage.getItem('mariapp_studio_settings');
    if (raw) return { ...DEFAULT_STUDIO_SETTINGS, ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  return DEFAULT_STUDIO_SETTINGS;
}

function loadLocalVisits() {
  try {
    const raw = localStorage.getItem('mariapp_agenda_visits');
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return [];
}

export default function App() {
  const [activeTab, setActiveTab] = useState('agenda');
  const [mobileMode, setMobileMode] = useState(null);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const [driveConnected, setDriveConnected] = useState(() => isDriveConnected());
  const [studioSettings, setStudioSettings] = useState(loadLocalSettings);
  const [visits, setVisits] = useState(loadLocalVisits);
  const [reportData, setReportData] = useState(createEmptyReport);
  const [statusMsg, setStatusMsg] = useState('');
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showInstallModal, setShowInstallModal] = useState(false);

  const syncFromDrive = async () => {
    try {
      const savedSettings = await loadJsonFile('studio_settings.json');
      if (savedSettings) {
        const merged = { ...DEFAULT_STUDIO_SETTINGS, ...savedSettings };
        setStudioSettings(merged);
        localStorage.setItem('mariapp_studio_settings', JSON.stringify(merged));
        if (merged.geminiApiKey) {
          localStorage.setItem('mariapp_gemini_api_key', merged.geminiApiKey);
        }
      }
      const savedAgenda = await loadJsonFile('agenda_condivisa.json');
      if (Array.isArray(savedAgenda?.visits)) {
        setVisits(savedAgenda.visits);
        localStorage.setItem('mariapp_agenda_visits', JSON.stringify(savedAgenda.visits));
      }
    } catch {
      // Prima connessione o token scaduto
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

    if (isDriveConnected()) {
      syncFromDrive();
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
      setActiveTab('settings');
      setMobileMode('app');
      setStatusMsg('Inserisci prima il Google Client ID nelle Impostazioni Studio.');
      return;
    }
    const ok = initGoogleAuth(clientId, async () => {
      setDriveConnected(true);
      setStatusMsg('Google Drive connesso e sincronizzato.');
      await syncFromDrive();
    });
    if (ok) requestDriveToken();
  };

  const handleOpenVisitInReport = (visit) => {
    const fresh = createEmptyReport();
    fresh.patient = {
      ...fresh.patient,
      lastName: visit.lastName || '',
      firstName: visit.firstName || '',
      sex: visit.sex === 'F' ? 'F' : 'M',
      birthDate: visit.birthDate || '',
      phone: visit.phone || '',
      visitDate: visit.date || fresh.patient.visitDate,
      locationName: visit.locationName || '',
    };
    setReportData(fresh);
    setActiveTab('report');
  };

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

  const currentMeta = TAB_META[activeTab] || TAB_META.agenda;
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
                {studioSettings.doctorName} · {studioSettings.specialty}
              </div>
            </div>
          </div>

          <nav className="nav-tabs" aria-label="Navigazione principale">
            <button
              type="button"
              className={`nav-btn ${activeTab === 'agenda' ? 'active' : ''}`}
              onClick={() => setActiveTab('agenda')}
            >
              <Calendar size={15} /> Agenda
            </button>
            <button
              type="button"
              className={`nav-btn ${activeTab === 'report' ? 'active' : ''}`}
              onClick={() => setActiveTab('report')}
            >
              <FileText size={15} /> Referto
            </button>
            <button
              type="button"
              className={`nav-btn ${activeTab === 'archive' ? 'active' : ''}`}
              onClick={() => setActiveTab('archive')}
            >
              <FolderOpen size={15} /> Archivio
            </button>
            <button
              type="button"
              className={`nav-btn ${activeTab === 'settings' ? 'active' : ''}`}
              onClick={() => setActiveTab('settings')}
            >
              <Settings size={15} /> Impostazioni
            </button>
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
            {driveConnected ? (
              <span className="badge ok">
                <span className="live-dot" /> Drive attivo
              </span>
            ) : (
              <button type="button" className="btn btn-primary" onClick={handleConnectDrive}>
                <LogIn size={15} /> Accedi con Google
              </button>
            )}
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

        {activeTab === 'agenda' && (
          <AgendaView
            visits={visits}
            locations={studioSettings.locations || []}
            driveConnected={driveConnected}
            apiKey={studioSettings.geminiApiKey}
            onChangeVisits={setVisits}
            onOpenReport={handleOpenVisitInReport}
          />
        )}

        {activeTab === 'report' && (
          <ReportEditor
            report={reportData}
            locations={studioSettings.locations || []}
            studioSettings={studioSettings}
            driveConnected={driveConnected}
            onChange={setReportData}
          />
        )}

        {activeTab === 'archive' && (
          <ArchiveView driveConnected={driveConnected} />
        )}

        {activeTab === 'settings' && (
          <StudioSettingsView
            settings={studioSettings}
            onSaveSettings={setStudioSettings}
          />
        )}
      </main>

      <footer className="app-footer">
        <div className="app-footer-inner">
          <span>
            {studioSettings.doctorName} · {studioSettings.orderCode}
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
