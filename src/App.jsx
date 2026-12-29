import React, { useEffect, useState } from 'react';
import { Calendar, FileText, FolderOpen, Settings, Camera, Cloud, LogIn, QrCode } from 'lucide-react';
import GmbLogoSvg from './components/GmbLogoSvg.jsx';
import InstallAppModal from './components/InstallAppModal.jsx';
import MobileModeChooser from './components/scanner/MobileModeChooser.jsx';
import PhoneScannerView from './components/scanner/PhoneScannerView.jsx';
import StudioSettingsView from './components/settings/StudioSettingsView.jsx';
import ReportEditor, { createEmptyReport } from './components/report/ReportEditor.jsx';
import { DEFAULT_STUDIO_SETTINGS } from './config/studioDefaults.js';
import {
  getStoredClientId,
  initGoogleAuth,
  requestDriveToken,
  loadJsonFile,
} from './engine/googleDrive.js';

function loadLocalSettings() {
  try {
    const raw = localStorage.getItem('mariapp_studio_settings');
    if (raw) return { ...DEFAULT_STUDIO_SETTINGS, ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  return DEFAULT_STUDIO_SETTINGS;
}

export default function App() {
  const [activeTab, setActiveTab] = useState('report');
  const [mobileMode, setMobileMode] = useState(null);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const [driveConnected, setDriveConnected] = useState(false);
  const [studioSettings, setStudioSettings] = useState(loadLocalSettings);
  const [reportData, setReportData] = useState(createEmptyReport);
  const [statusMsg, setStatusMsg] = useState('');
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showInstallModal, setShowInstallModal] = useState(false);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', onResize);

    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);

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
      setStatusMsg('Google Drive connesso.');
      try {
        const saved = await loadJsonFile('studio_settings.json');
        if (saved) {
          const merged = { ...DEFAULT_STUDIO_SETTINGS, ...saved };
          setStudioSettings(merged);
          localStorage.setItem('mariapp_studio_settings', JSON.stringify(merged));
          if (merged.geminiApiKey) {
            localStorage.setItem('mariapp_gemini_api_key', merged.geminiApiKey);
          }
        }
      } catch {
        // Prima connessione: file non ancora creato
      }
    });
    if (ok) requestDriveToken();
  };

  if (isMobile && mobileMode === null) {
    return (
      <MobileModeChooser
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

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <GmbLogoSvg width={48} />
          <div>
            <div className="brand-title">MariApp</div>
            <div className="brand-sub">{studioSettings.doctorName}</div>
          </div>
        </div>

        <nav className="nav-tabs">
          <button
            type="button"
            className={`nav-btn ${activeTab === 'agenda' ? 'active' : ''}`}
            onClick={() => setActiveTab('agenda')}
          >
            <Calendar size={16} /> Agenda
          </button>
          <button
            type="button"
            className={`nav-btn ${activeTab === 'report' ? 'active' : ''}`}
            onClick={() => setActiveTab('report')}
          >
            <FileText size={16} /> Referto
          </button>
          <button
            type="button"
            className={`nav-btn ${activeTab === 'archive' ? 'active' : ''}`}
            onClick={() => setActiveTab('archive')}
          >
            <FolderOpen size={16} /> Archivio
          </button>
          <button
            type="button"
            className={`nav-btn ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveTab('settings')}
          >
            <Settings size={16} /> Impostazioni
          </button>
        </nav>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            className="btn"
            onClick={() => setShowInstallModal(true)}
            title="Installa app e QR Code"
          >
            <QrCode size={16} /> Installa / QR
          </button>
          {isMobile && (
            <button type="button" className="btn" onClick={() => setMobileMode('scanner')}>
              <Camera size={16} /> Scanner
            </button>
          )}
          {driveConnected ? (
            <span className="badge ok">
              <Cloud size={14} /> Drive attivo
            </span>
          ) : (
            <button type="button" className="btn btn-primary" onClick={handleConnectDrive}>
              <LogIn size={15} /> Accedi con Google
            </button>
          )}
        </div>
      </header>

      <main className="main-content">
        {statusMsg && (
          <div className="card" style={{ padding: '12px 16px' }}>
            <strong>Stato:</strong> {statusMsg}
          </div>
        )}

        {activeTab === 'agenda' && (
          <div className="card">
            <h2>Agenda &amp; Ambulatori</h2>
            <p className="muted">
              Sedi configurate: {(studioSettings.locations || []).map((l) => l.name).join(' · ')}.
            </p>
          </div>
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
          <div className="card">
            <h2>Archivio Pazienti</h2>
            <p className="muted">Storico PDF salvati sul tuo Google Drive.</p>
          </div>
        )}

        {activeTab === 'settings' && (
          <StudioSettingsView
            settings={studioSettings}
            onSaveSettings={setStudioSettings}
          />
        )}
      </main>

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
