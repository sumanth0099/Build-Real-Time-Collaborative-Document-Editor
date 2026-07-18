import React from 'react';
import type { CollabUser } from '../../hooks/useCollaboration';
import { Users, Wifi, WifiOff, FileText } from 'lucide-react';

interface LayoutProps {
  connected: boolean;
  users: CollabUser[];
  children: React.ReactNode;
  sidebar: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ connected, users, children, sidebar }) => {
  const onlineCount = users.length;

  return (
    <div className="app-shell">
      {/* ── Header ── */}
      <header className="app-header" role="banner">
        <div className="app-logo" aria-label="CollabDoc application">
          <div className="app-logo-icon" aria-hidden="true">✦</div>
          <span className="app-logo-text">CollabDoc</span>
        </div>

        <nav className="app-header-doc-name" aria-label="Document info">
          <FileText size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} aria-hidden="true" />
          <span>Shared Document</span>
          <span style={{ color: 'var(--text-muted)' }}>·</span>
          <span style={{ color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Users size={13} aria-hidden="true" />
            <span aria-label={`${onlineCount} users online`}>
              {onlineCount} online
            </span>
          </span>
        </nav>

        {/* Connection Status */}
        <div
          className={`connection-status ${connected ? 'connected' : 'disconnected'}`}
          role="status"
          aria-live="polite"
          aria-label={connected ? 'Connected to collaboration server' : 'Disconnected — working offline'}
        >
          <span className="status-dot" aria-hidden="true" />
          {connected
            ? (<><Wifi size={11} aria-hidden="true" /> Live</>)
            : (<><WifiOff size={11} aria-hidden="true" /> Offline</>)}
        </div>
      </header>

      {/* ── Editor Area ── */}
      <main className="editor-area" id="main-content" role="main" aria-label="Document editor area">
        {children}
      </main>

      {/* ── Sidebar ── */}
      <aside className="app-sidebar" aria-label="Collaboration panel">
        {sidebar}

        {/* Status bar */}
        <div className="status-bar">
          <div className="status-bar-item">
            <span className="status-bar-dot" style={{ background: connected ? 'var(--accent-success)' : 'var(--accent-warning)' }} />
            <span>{connected ? 'Synced with server' : 'Offline mode — changes saved locally'}</span>
          </div>
          <div className="status-bar-item">
            <span className="status-bar-dot" style={{ background: 'var(--accent-secondary)' }} />
            <span>Auto-saving to localStorage</span>
          </div>
        </div>
      </aside>
    </div>
  );
};
