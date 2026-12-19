import { Icon } from './Icon.jsx';

/**
 * UC-05 A1: Banner Peringatan Dini Stok Kritis Otomatis di atas Dashboard (selaras desain Figma).
 */
export function EarlyWarningDialog({ alertData, onReview, onClose }) {
  if (!alertData || !alertData.hasAlert) return null;

  return (
    <div className="expiry-dashboard-toast" role="alert" title={alertData.message}>
      <span className="alert-icon warning">!</span>
      <div>
        <b>Peringatan Inventaris</b>
        <small>
          {alertData.lowStockCount} stok menipis · {alertData.nearExpiryCount} hampir kedaluwarsa ·{' '}
          {alertData.expiredCount} sudah kedaluwarsa
        </small>
      </div>
      <button type="button" onClick={onReview}>
        Tinjau Rincian
      </button>
      <button
        type="button"
        className="toast-close"
        aria-label="Tutup peringatan"
        onClick={onClose}
      >
        <Icon name="x" size={15} />
      </button>
    </div>
  );
}
