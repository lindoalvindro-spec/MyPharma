import { useEffect, useState } from 'react';
import { Icon } from '../../components/Icon.jsx';
import { Modal, Pagination, Toolbar, useTablePage } from '../../components/CommonUI.jsx';
import { formatDate, localISODate } from '../../utils/formatters.js';

/**
 * <<boundary>> HapusStokForm (UC-06 — Hapus Stok & Riwayat Penghapusan Permanen)
 * Terhubung ke StokManager.prosesHapusStok & StokManager.ambilRiwayatPenghapusan.
 */
export function HapusStokForm({ products, currentUser, onRefreshAll, onToast }) {
  const [logs, setLogs] = useState([]);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);

  const [selectedProductId, setSelectedProductId] = useState('');
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [alasanMutasi, setAlasanMutasi] = useState('Kedaluwarsa');
  const [qtyPengurangan, setQtyPengurangan] = useState('');
  const [catatan, setCatatan] = useState('');
  const [error, setError] = useState('');

  const loadLogs = async () => {
    const res = await window.myPharmaAPI.stok.removeHistory();
    if (res.ok) setLogs(res.data || []);
  };

  useEffect(() => {
    loadLogs();
  }, []);

  const productsWithStock = products.filter((p) => p.batches.some((b) => b.sisaStok > 0));
  const activeProduct =
    productsWithStock.find((p) => p.idProduk === selectedProductId) || productsWithStock[0] || null;
  const availableBatches = activeProduct ? activeProduct.batches.filter((b) => b.sisaStok > 0) : [];
  const activeBatch =
    availableBatches.find((b) => b.idBatch === selectedBatchId) || availableBatches[0] || null;

  const openModal = () => {
    const firstProd = productsWithStock[0] || null;
    const firstBatch = firstProd?.batches.find((b) => b.sisaStok > 0) || null;
    setSelectedProductId(firstProd?.idProduk || '');
    setSelectedBatchId(firstBatch?.idBatch || '');
    setAlasanMutasi('Kedaluwarsa');
    setQtyPengurangan('');
    setCatatan('');
    setError('');
    setOpen(true);
  };

  const isiFormHapusStokDanSimpan = async () => {
    setError('');
    if (!activeProduct || !activeBatch) {
      return setError('Pilih produk dan batch stok yang masih memiliki saldo.');
    }
    const qty = Number(qtyPengurangan);
    if (!Number.isInteger(qty) || qty <= 0) {
      return setError('Masukkan jumlah pengurangan yang valid (> 0).');
    }

    const res = await window.myPharmaAPI.stok.remove({
      idBatch: activeBatch.idBatch,
      alasanMutasi,
      qtyPengurangan: qty,
      catatan: catatan.trim() || null
    });

    if (!res.ok) {
      setError(res.message);
      return;
    }

    setOpen(false);
    onToast({ tone: 'success', text: res.message });
    await loadLogs();
    await onRefreshAll();
  };

  const shown = logs.filter((l) =>
    `${l.namaProduk} ${l.idBatch} ${l.alasanMutasi} ${l.namaOperator} ${l.catatan || ''}`
      .toLowerCase()
      .includes(query.trim().toLowerCase())
  );
  const page = useTablePage(shown, 6);

  return (
    <>
      <section className="card data-card">
        <Toolbar
          search="Cari produk, batch, alasan, atau operator..."
          query={query}
          onQueryChange={setQuery}
          showStatus={false}
          button="Form Hapus Stok"
          onButton={openModal}
        />

        <table>
          <thead>
            <tr>
              <th>Tanggal</th>
              <th>Produk</th>
              <th>ID Batch</th>
              <th>Jumlah</th>
              <th>Alasan Mutasi</th>
              <th>Catatan</th>
              <th>Operator</th>
            </tr>
          </thead>
          <tbody>
            {page.rows.map((item) => (
              <tr key={item.idLog}>
                <td>{formatDate(item.tanggalPenghapusan)}</td>
                <td>
                  <b>{item.namaProduk}</b>
                </td>
                <td>
                  <code>{item.idBatch}</code>
                </td>
                <td>
                  -{item.qtyPengurangan} {item.satuan}
                </td>
                <td>{item.alasanMutasi}</td>
                <td>{item.catatan || '—'}</td>
                <td>{item.namaOperator}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination {...page} />

        <div className="immutable-note">
          <Icon name="check" size={17} />
          <span>
            Berita acara penghapusan stok bersifat permanen (append-only) dan dilindungi trigger SQLite agar tidak dapat diubah atau dihapus.
          </span>
        </div>
      </section>

      {open && (
        <Modal title="Form Penghapusan Stok" onClose={() => setOpen(false)}>
          <div className="form-grid">
            <label className="field full">
              Tanggal Penghapusan
              <input value={formatDate(localISODate())} readOnly />
            </label>
            <label className="field full">
              Produk
              <select
                value={activeProduct?.idProduk || ''}
                onChange={(e) => {
                  const nextProd = productsWithStock.find((p) => p.idProduk === e.target.value);
                  setSelectedProductId(e.target.value);
                  setSelectedBatchId(nextProd?.batches.find((b) => b.sisaStok > 0)?.idBatch || '');
                }}
              >
                {productsWithStock.map((p) => (
                  <option key={p.idProduk} value={p.idProduk}>
                    {p.namaProduk} (Total {p.totalStok} {p.satuan})
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Batch Stok Spesifik
              <select
                value={activeBatch?.idBatch || ''}
                onChange={(e) => setSelectedBatchId(e.target.value)}
              >
                {availableBatches.map((b) => (
                  <option key={b.idBatch} value={b.idBatch}>
                    {b.idBatch} · Exp {formatDate(b.tanggalKedaluwarsa)} · Sisa {b.sisaStok}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Sisa Saldo Batch Terpilih
              <input
                value={activeBatch ? `${activeBatch.sisaStok} ${activeProduct?.satuan || ''}` : '0'}
                readOnly
              />
            </label>
            <label className="field">
              Kuantitas Pengurangan
              <input
                type="number"
                min="1"
                value={qtyPengurangan}
                onChange={(e) => setQtyPengurangan(e.target.value)}
                placeholder="Masukkan jumlah"
              />
            </label>
            <label className="field">
              Alasan Mutasi
              <select value={alasanMutasi} onChange={(e) => setAlasanMutasi(e.target.value)}>
                <option value="Kedaluwarsa">Kedaluwarsa</option>
                <option value="Barang Rusak">Barang Rusak</option>
                <option value="Retur ke Supplier">Retur ke Supplier</option>
              </select>
            </label>
            <label className="field full">
              Catatan Berita Acara
              <textarea
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Contoh: Pembersihan obat expired rak 2"
              />
            </label>
            <div className="form-hint full">
              Operator penanggung jawab: {currentUser?.namaLengkap} (@{currentUser?.username})
            </div>
          </div>

          {error && (
            <div className="form-error">
              <Icon name="x" size={15} />
              {error}
            </div>
          )}

          <div className="modal-actions">
            <button className="btn secondary" onClick={() => setOpen(false)}>
              Batal
            </button>
            <button className="btn primary" onClick={isiFormHapusStokDanSimpan}>
              Simpan
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
