import { Icon } from './Icon.jsx';
import { Modal } from './CommonUI.jsx';

/**
 * UC-05 A1: Dialog Peringatan Dini Stok Kritis Otomatis saat Login.
 */
export function EarlyWarningDialog({ alertData, onReview, onClose }) {
  if (!alertData || !alertData.hasAlert) return null;

  return (
    <Modal title="Peringatan Dini Persediaan" onClose={onClose}>
      <div className="confirm-icon">
        <Icon name="bell" size={28} />
      </div>
      <div className="confirm-copy">
        <h3>{alertData.message}</h3>
        <p>
          Terdeteksi <b>{alertData.expiredCount} batch kedaluwarsa</b>,{' '}
          <b>{alertData.nearExpiryCount} batch hampir kedaluwarsa (≤ 90 hari)</b>, dan{' '}
          <b>{alertData.lowStockCount} batch stok menipis</b> pada database lokal.
        </p>
      </div>
      <div className="modal-actions">
        <button className="btn secondary" onClick={onClose}>
          Nanti Saja
        </button>
        <button className="btn primary" onClick={onReview}>
          Tinjau Rincian
        </button>
      </div>
    </Modal>
  );
}
