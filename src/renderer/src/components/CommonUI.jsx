import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from './Icon.jsx';

export function PageHead({ title, subtitle, action }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {action}
    </div>
  );
}

export function Badge({ children, tone = 'safe' }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}

export function Stat({ label, value, note, tone = 'blue' }) {
  return (
    <section className={`stat-card card ${tone}`}>
      <div className="stat-icon">
        <Icon
          name={
            tone === 'mint'
              ? 'check'
              : tone === 'red'
                ? 'bell'
                : tone === 'amber' || tone === 'orange'
                  ? 'clock'
                  : 'chart'
          }
        />
      </div>
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
        <small>{note}</small>
      </div>
    </section>
  );
}

export function Toolbar({
  search = 'Cari data...',
  button,
  onButton,
  secondaryButton,
  onSecondaryButton,
  showStatus = true,
  statusOptions = ['Semua Status', 'Aktif', 'Nonaktif'],
  status,
  onStatusChange,
  query,
  onQueryChange
}) {
  return (
    <div className="toolbar">
      <div className="big-search compact">
        <Icon name="search" size={18} />
        <input
          placeholder={search}
          value={query}
          onChange={(event) => onQueryChange?.(event.target.value)}
        />
      </div>
      {showStatus && (
        <select value={status} onChange={(event) => onStatusChange?.(event.target.value)}>
          {statusOptions.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      )}
      {secondaryButton && (
        <button className="btn secondary" onClick={onSecondaryButton}>
          {secondaryButton}
        </button>
      )}
      {button && (
        <button className="btn primary" onClick={onButton}>
          <Icon name="plus" size={17} />
          {button}
        </button>
      )}
    </div>
  );
}

export function useTablePage(rows, pageSize = 8) {
  const [requested, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const page = Math.min(requested, pages);
  const start = (page - 1) * pageSize;
  return {
    rows: rows.slice(start, start + pageSize),
    count: rows.length,
    page,
    pages,
    start,
    pageSize,
    setPage
  };
}

export function Pagination({ count, page, pages, start, pageSize, setPage }) {
  return (
    <div className="pagination">
      <span>
        Menampilkan {count ? start + 1 : 0}–{Math.min(start + pageSize, count)} dari {count} data
      </span>
      <div>
        <button aria-label="Halaman sebelumnya" disabled={page <= 1} onClick={() => setPage(page - 1)}>
          ‹
        </button>
        <button className="active" aria-current="page" disabled>
          {page}
        </button>
        <button aria-label="Halaman berikutnya" disabled={page >= pages} onClick={() => setPage(page + 1)}>
          ›
        </button>
      </div>
    </div>
  );
}

export function Modal({ title, children, onClose }) {
  const titleId = useId();
  const dialog = useRef(null);

  useEffect(() => {
    const prior = document.activeElement;
    const node = dialog.current;
    if (node && !node.contains(document.activeElement)) node.focus();
    return () => {
      if (prior instanceof HTMLElement && prior.isConnected) prior.focus();
    };
  }, []);

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        ref={dialog}
        tabIndex={-1}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.stopPropagation();
            onClose();
          }
        }}
      >
        <div className="modal-head">
          <h2 id={titleId}>{title}</h2>
          <button aria-label="Tutup dialog" onClick={onClose}>
            <Icon name="x" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ToastView({ toast, close }) {
  if (!toast) return null;
  return (
    <button className={`toast ${toast.tone || 'success'}`} onClick={close}>
      <span>
        <Icon name={toast.tone === 'success' ? 'check' : 'x'} size={16} />
      </span>
      {toast.text}
    </button>
  );
}
