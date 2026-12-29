import React, { useEffect, useState } from 'react';
import { FolderOpen, Search, FileText, Download, ExternalLink, RefreshCw } from 'lucide-react';
import {
  listPatientFolders,
  listPatientPdfs,
  openDrivePdf,
} from '../../engine/driveArchive.js';

function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('it-IT');
}

export default function ArchiveView({ driveConnected }) {
  const [folders, setFolders] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedFolder, setSelectedFolder] = useState(null);
  const [pdfs, setPdfs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingPdfs, setLoadingPdfs] = useState(false);
  const [msg, setMsg] = useState('');

  const loadFolders = async () => {
    if (!driveConnected) return;
    setLoading(true);
    setMsg('');
    try {
      const list = await listPatientFolders();
      setFolders(list);
    } catch (err) {
      setMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (driveConnected) loadFolders();
  }, [driveConnected]);

  const handleSelectFolder = async (folder) => {
    setSelectedFolder(folder);
    setPdfs([]);
    setLoadingPdfs(true);
    setMsg('');
    try {
      const list = await listPatientPdfs(folder.id);
      setPdfs(list);
    } catch (err) {
      setMsg(err.message);
    } finally {
      setLoadingPdfs(false);
    }
  };

  const handleOpen = async (file, download = false) => {
    setMsg('');
    try {
      await openDrivePdf(file.id, file.name, download);
    } catch (err) {
      setMsg(err.message);
    }
  };

  if (!driveConnected) {
    return (
      <div className="card">
        <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <FolderOpen size={18} /> Archivio Pazienti
        </h2>
        <p className="muted">
          Connetti Google Drive cliccando su &ldquo;Accedi con Google&rdquo; in alto a destra per consultare i referti salvati.
        </p>
      </div>
    );
  }

  const filtered = folders.filter((f) =>
    f.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <FolderOpen size={18} /> Pazienti ({filtered.length})
          </h2>
          <button type="button" className="btn" onClick={loadFolders} disabled={loading} style={{ padding: '6px 10px', fontSize: '0.82rem' }}>
            <RefreshCw size={14} /> {loading ? 'Carico...' : 'Aggiorna'}
          </button>
        </div>

        <div style={{ position: 'relative', marginBottom: 12 }}>
          <Search size={15} style={{ position: 'absolute', left: 10, top: 11, color: 'var(--muted)' }} />
          <input
            type="text"
            placeholder="Cerca paziente per cognome o nome..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: '100%', padding: '8px 10px 8px 32px', borderRadius: 8, border: '1px solid var(--border)' }}
          />
        </div>

        {filtered.length === 0 ? (
          <p className="muted">
            {loading ? 'Lettura cartelle da Google Drive...' : 'Nessuna cartella paziente trovata.'}
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 460, overflowY: 'auto' }}>
            {filtered.map((f) => {
              const active = selectedFolder?.id === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => handleSelectFolder(f)}
                  style={{
                    textAlign: 'left',
                    padding: '10px 12px',
                    borderRadius: 8,
                    border: active ? '1px solid var(--primary)' : '1px solid var(--border)',
                    background: active ? '#f1f5f9' : '#ffffff',
                    cursor: 'pointer',
                    fontWeight: active ? 700 : 600,
                  }}
                >
                  {f.name}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="card">
        <h2 style={{ marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
          <FileText size={18} /> {selectedFolder ? selectedFolder.name : 'Referti PDF'}
        </h2>

        {msg && <p style={{ marginBottom: 10, fontSize: '0.86rem', color: 'var(--danger)' }}>{msg}</p>}

        {!selectedFolder ? (
          <p className="muted">Seleziona un paziente a sinistra per visualizzare i suoi referti PDF salvati su Google Drive.</p>
        ) : loadingPdfs ? (
          <p className="muted">Caricamento PDF in corso...</p>
        ) : pdfs.length === 0 ? (
          <p className="muted">Nessun PDF presente in questa cartella.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {pdfs.map((file) => (
              <div
                key={file.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 8,
                  padding: '10px 12px',
                  border: '1px solid var(--border)',
                  borderRadius: 8,
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{file.name}</div>
                  <div className="muted" style={{ fontSize: '0.8rem' }}>
                    Salvato il {formatDate(file.createdTime)}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => handleOpen(file, false)}
                    style={{ padding: '6px 10px', fontSize: '0.82rem' }}
                  >
                    <ExternalLink size={14} /> Apri
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => handleOpen(file, true)}
                    style={{ padding: '6px 10px', fontSize: '0.82rem' }}
                  >
                    <Download size={14} /> Scarica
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
