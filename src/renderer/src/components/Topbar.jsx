import { useState } from 'react';
import { Icon } from './Icon.jsx';
import { formatDate } from '../utils/formatters.js';

export function Topbar({ title, user, criticalBatches = [], onOpenMonitoring, onLogout }) {
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationsRead, setNotificationsRead] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const initials = (user?.namaLengkap || 'MP')
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <header className="topbar">
      <div>
        <span className="breadcrumb">
          My Pharma <b>/</b> {title}
        </span>
      </div>
      <div className="top-actions">
        <div className="notification-wrap">
          <button
            className="icon-btn"
            onClick={() => {
              setNotificationsOpen((open) => !open);
              setNotificationsRead(true);
            }}
            aria-label="Buka notifikasi inventaris"
          >
            <Icon name="bell" size={19} />
            {!notificationsRead && criticalBatches.length > 0 && (
              <span className="notification-count">{criticalBatches.length}</span>
            )}
          </button>
          {notificationsOpen && (
            <div className="notification-panel">
              <div className="notification-head">
                <div>
                  <b>Notifikasi Inventaris</b>
                  <span>{criticalBatches.length} batch memerlukan perhatian</span>
                </div>
                <button onClick={() => setNotificationsOpen(false)}>
                  <Icon name="x" size={16} />
                </button>
              </div>
              <div className="notification-list">
                {criticalBatches.length ? (
                  criticalBatches.slice(0, 8).map((batch) => (
                    <button
                      key={batch.idBatch}
                      onClick={() => {
                        onOpenMonitoring();
                        setNotificationsOpen(false);
                      }}
                    >
                      <span
                        className={`alert-icon ${batch.status === 'Kedaluwarsa' ? 'danger' : 'warning'}`}
                      >
                        !
                      </span>
                      <div>
                        <b>{batch.namaProduk}</b>
                        <small>
                          {batch.status} · {batch.idBatch} · Exp {formatDate(batch.tanggalKedaluwarsa)}
                        </small>
                      </div>
                    </button>
                  ))
                ) : (
                  <p className="notification-empty">Tidak ada peringatan inventaris.</p>
                )}
              </div>
            </div>
          )}
        </div>

        <button
          className="profile"
          onClick={() => setProfileOpen((open) => !open)}
          aria-expanded={profileOpen}
        >
          <div className="avatar">{initials}</div>
          <div>
            <b>{user?.namaLengkap || 'Pengguna'}</b>
            <span>{user?.role || '-'}</span>
          </div>
          <Icon name="chevron" size={14} />
        </button>

        {profileOpen && (
          <div className="profile-menu">
            <div>
              <b>{user?.namaLengkap}</b>
              <span>
                @{user?.username} · {user?.role}
              </span>
            </div>
            <button
              onClick={() => {
                setProfileOpen(false);
                onLogout();
              }}
            >
              <Icon name="logout" size={16} /> Logout
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
