import React, { useState } from 'react';
import { Download, CloudUpload } from 'lucide-react';
import MagicLampIcon from '../icons/MagicLampIcon.jsx';
import { refineReportText } from '../../engine/aiRefine.js';
import { buildReportFileName, buildReportPdfBlob, downloadReportPdf } from '../../engine/printA4.js';
import { ensureFolder, ensureMariAppFolders, uploadBlobToFolder } from '../../engine/googleDrive.js';

export default function ReportActionBar({
  report,
  studioSettings,
  driveConnected,
  onApplyRefined,
}) {
  const [busyAi, setBusyAi] = useState(false);
  const [genieFlash, setGenieFlash] = useState(false);
  const [busyDrive, setBusyDrive] = useState(false);
  const [msg, setMsg] = useState('');

  const handleRefine = async () => {
    setGenieFlash(true);
    setTimeout(() => setGenieFlash(false), 1800);

    setBusyAi(true);
    setMsg('');
    try {
      const refined = await refineReportText(report, studioSettings.geminiApiKey);
      onApplyRefined(refined);
      setMsg('Referto strutturato pronto. Controllalo prima di stampare.');
    } catch (err) {
      setMsg(`Errore: ${err.message}`);
    } finally {
      setBusyAi(false);
    }
  };

  const handleDownload = () => {
    setMsg('');
    downloadReportPdf(report, studioSettings);
    setMsg('PDF A4 scaricato sul dispositivo.');
  };

  const handleSaveDrive = async () => {
    if (!driveConnected) {
      setMsg('Connetti prima Google Drive cliccando "Accedi con Google" in alto a destra.');
      return;
    }
    setBusyDrive(true);
    setMsg('');
    try {
      const blob = buildReportPdfBlob(report, studioSettings);
      const fileName = buildReportFileName(report);
      const { rootId } = await ensureMariAppFolders();
      const patientLabel = `${(report.patient.lastName || 'Paziente').trim().toUpperCase()} ${(report.patient.firstName || '').trim()}`.trim();
      const patientFolderId = await ensureFolder(patientLabel, rootId);
      await uploadBlobToFolder(fileName, blob, 'application/pdf', patientFolderId);
      setMsg(`Salvato su Google Drive in: MariApp Archivio Referti / ${patientLabel} / ${fileName}`);
    } catch (err) {
      setMsg(`Errore salvataggio Drive: ${err.message}`);
    } finally {
      setBusyDrive(false);
    }
  };

  return (
    <div className="card" style={{ background: '#f8fafc' }}>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <button type="button" className="btn" onClick={handleRefine} disabled={busyAi}>
          <MagicLampIcon size={20} active={busyAi || genieFlash} />
          {busyAi ? 'Creazione referto...' : 'Crea referto strutturato'}
        </button>

        <button type="button" className="btn btn-primary" onClick={handleDownload}>
          <Download size={16} /> Scarica PDF A4
        </button>

        <button type="button" className="btn" onClick={handleSaveDrive} disabled={busyDrive}>
          <CloudUpload size={16} /> {busyDrive ? 'Caricamento su Drive...' : 'Salva PDF su Drive'}
        </button>
      </div>

      {msg && <p style={{ marginTop: 10, fontSize: '0.88rem' }}>{msg}</p>}
    </div>
  );
}
