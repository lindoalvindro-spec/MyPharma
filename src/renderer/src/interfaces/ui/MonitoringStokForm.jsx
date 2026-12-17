import { useState } from 'react';
import { Icon } from '../../components/Icon.jsx';
import { Badge, Modal, Pagination, Stat, useTablePage } from '../../components/CommonUI.jsx';
import { formatDate, localISODate } from '../../utils/formatters.js';

/**
 * <<boundary>> MonitoringStokForm (UC-05 — Pantau Stok & Expired)
 * Menyajikan tabel 4 indikator warna (Hijau, Kuning, Oranye, Merah), panel rekapitulasi,
 * tombol Muat Ulang saat galat (E1), serta aksi cepat Hapus Stok.
 */
export function MonitoringStokForm({ monitoring, currentUser, onReload, onRefreshAll, onToast }) {
  const [filter, setFilter] = useState('Semua');
  const [query, setQuery] = useState('');
  const [quickBatch, setQuickBatch] = useState(null);
  const [quickNote, setQuickNote] = useState('');
  const [quickError, setQuickError] = useState('');

  if (monitoring && monitoring.ok === false) {
    return (
      <section className="card data-card" style={{ padding: 32, textAlign: 'center' }}>
        <div className="form-error" style={{ justifyContent: 'center', marginBottom: 16 }}>
          <Icon name="x" size={16} />
          {monitoring.message || 'Data inventaris gagal dimuat'}
        </div>
        <button className="btn primary" onClick={onReload}>
          Muat Ulang
        </button>
      </section>
    );
  }

  const rows = monitoring?.data || [];
  const rekap = monitoring?.rekap || {
    totalBatch: 0,
    aman: 0,
    stokMenipis: 0,
    hampirKedaluwarsa: 0,
    kedaluwarsa: 0
  };

  const q = query.trim().toLowerCase();
  const shown = rows.filter(
    (row) =>
      (filter === 'Semua' || row.status === filter) &&
      (!q ||
        row.namaProduk.toLowerCase().includes(q) ||
        row.idBatch.toLowerCase().includes(q) ||
        row.status.toLowerCase().includes(q))
  );
  const page = useTablePage(shown, 6);

  const submitQuickRemoval = async () => {
    if (!quickBatch) return;
    setQuickError('');
    const res = await window.myPharmaAPI.stok.remove({
      idBatch: quickBatch.idBatch,
      alasanMutasi: 'Kedaluwarsa',
      qtyPengurangan: quickBatch.sisaStok,
      catatan: quickNote.trim() || 'Pembersihan obat kedaluwarsa'
    });
    if (!res.ok) {
      setQuickError(res.message);
      return;
    }
    setQuickBatch(null);
    setQuickNote('');
    onToast({ tone: 'success', text: res.message });
    await onRefreshAll();
  };

  const badgeTone = (status) => {
    if (status === 'Aman') return 'safe';
    if (status === 'Hampir Kedaluwarsa') return 'orange';
    if (status === 'Stok Menipis') return 'warning';
    return 'danger';
  };

  return (
    <>
      <div className="inventory-summary">
        <Icon name="bell" size={18} />
        <span>
          {rows.filter((r) => r.status !== 'Aman').length} batch memerlukan perhatian (ambang hampir kedaluwarsa ≤ 90 hari).
        </span>
      </div>

      <div className="stats-grid five">
        <Stat label="Total Batch" value={String(rekap.totalBatch)} note="Batch aktif berstok" tone="blue" />
        <Stat label="Aman" value={String(rekap.aman)} note="Masa simpan & stok aman" tone="mint" />
        <Stat label="Hampir Kedaluwarsa" value={String(rekap.hampirKedaluwarsa)} note="≤ 90 hari" tone="orange" />
        <Stat label="Kedaluwarsa" value={String(rekap.kedaluwarsa)} note="Terkunci di Kasir/POS" tone="red" />
        <Stat label="Stok Menipis" value={String(rekap.stokMenipis)} note="≤ batas stok minimum" tone="amber" />
      </div>

      <section className="card data-card">
        <div className="monitoring-controls">
          <div className="big-search compact">
            <Icon name="search" size={18} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama produk atau ID batch..."
            />
          </div>
          <div className="filter-row">
            {['Semua', 'Aman', 'Stok Menipis', 'Hampir Kedaluwarsa', 'Kedaluwarsa'].map((item) => (
              <button
                key={item}
                className={filter === item ? 'active' : ''}
                onClick={() => setFilter(item)}
              >
                {item}
              </button>
            ))}
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>Nama Produk</th>
              <th>ID Batch</th>
              <th>Stok Saat Ini</th>
              <th>Stok Minimum</th>
              <th>Tanggal Kedaluwarsa</th>
              <th>Sisa Waktu</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {page.rows.map((row) => (
              <tr key={row.idBatch}>
                <td>
                  <b>{row.namaProduk}</b>
                </td>
                <td>
                  <code>{row.idBatch}</code>
                </td>
                <td>
                  {row.sisaStok} {row.satuan}
                </td>
                <td>{row.batasStokMin}</td>
                <td>{formatDate(row.tanggalKedaluwarsa)}</td>
                <td>
                  {row.sisaHari === 0
                    ? 'Kedaluwarsa hari ini'
                    : row.sisaHari < 0
                      ? `Lewat ${Math.abs(row.sisaHari)} hari`
                      : `${row.sisaHari} hari lagi`}
                </td>
                <td>
                  <Badge tone={badgeTone(row.status)}>{row.status}</Badge>
                </td>
                <td>
                  {row.status === 'Kedaluwarsa' && row.sisaStok > 0 && (
                    <button
                      className="btn secondary small"
                      onClick={() => {
                        setQuickBatch(row);
                        setQuickNote('');
                        setQuickError('');
                      }}
                    >
                      Hapus Stok
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination {...page} />
      </section>

      {quickBatch && (
        <Modal title="Hapus Stok Kedaluwarsa" onClose={() => setQuickBatch(null)}>
          <div className="form-grid">
            <label className="field">
              Nama Produk
              <input value={quickBatch.namaProduk} readOnly />
            </label>
            <label className="field">
              ID Batch
              <input value={quickBatch.idBatch} readOnly />
            </label>
            <label className="field">
              Alasan Mutasi
              <input value="Kedaluwarsa" readOnly />
            </label>
            <label className="field">
              Jumlah Pengurangan
              <input value={`${quickBatch.sisaStok} ${quickBatch.satuan}`} readOnly />
            </label>
            <label className="field full">
              Catatan
              <textarea
                value={quickNote}
                onChange={(e) => setQuickNote(e.target.value)}
                placeholder="Tambahkan catatan penghapusan"
              />
            </label>
            <div className="form-hint full">
              Tanggal {formatDate(localISODate())} · Operator {currentUser?.namaLengkap}
            </div>
          </div>

          {quickError && (
            <div className="form-error">
              <Icon name="x" size={15} />
              {quickError}
            </div>
          )}

          <div className="modal-actions">
            <button className="btn secondary" onClick={() => setQuickBatch(null)}>
              Batal
            </button>
            <button className="btn danger" onClick={submitQuickRemoval}>
              Hapus Stok
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
