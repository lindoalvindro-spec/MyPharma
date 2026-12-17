import { useState } from 'react';
import { Icon } from '../../components/Icon.jsx';
import { Modal } from '../../components/CommonUI.jsx';
import { formatDate, formatNumber, localISODate, money } from '../../utils/formatters.js';

/**
 * <<boundary>> PembelianForm (UC-04 — Catat Pembelian Stok)
 * Mengirim transaksi pembelian atomik (pembelian + batch_stok) ke PembelianManager.
 */
export function PembelianForm({ open, products, suppliers = [], onClose, onSaved, onToast }) {
  const createLine = () => ({
    key: crypto.randomUUID(),
    idProduk: products[0]?.idProduk || '',
    qty: '10',
    hargaBeliSatuan: '',
    tanggalKedaluwarsa: ''
  });

  const generatePurchaseId = () => `BUY-${Math.floor(100000 + Math.random() * 900000)}`;

  const [idPembelian, setIdPembelian] = useState(generatePurchaseId);
  const [noFaktur, setNoFaktur] = useState('');
  const [supplier, setSupplier] = useState('');
  const [items, setItems] = useState(() => [createLine()]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const updateLine = (key, patch) => {
    setItems((curr) => curr.map((item) => (item.key === key ? { ...item, ...patch } : item)));
  };

  const resetAndClose = () => {
    setIdPembelian(generatePurchaseId());
    setNoFaktur('');
    setSupplier('');
    setItems([createLine()]);
    setError('');
    onClose();
  };

  const totalNilai = items.reduce(
    (sum, item) => sum + Number(item.qty || 0) * Number(String(item.hargaBeliSatuan || 0).replace(/\D/g, '')),
    0
  );

  const isiDataFakturDanSimpan = async () => {
    setError('');
    setSubmitting(true);
    try {
      const payload = {
        idPembelian: idPembelian.trim() || undefined,
        noFaktur: noFaktur.trim(),
        supplier: supplier.trim(),
        tanggalPembelian: localISODate(),
        items: items.map((item) => ({
          idProduk: item.idProduk,
          qty: Number(item.qty),
          hargaBeliSatuan: Number(String(item.hargaBeliSatuan).replace(/\D/g, '')),
          tanggalKedaluwarsa: item.tanggalKedaluwarsa
        }))
      };

      const res = await window.myPharmaAPI.pembelian.create(payload);
      if (!res.ok) {
        setError(res.message);
        return;
      }

      onToast({ tone: 'success', text: res.message });
      await onSaved();
      resetAndClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal title="Tambah Pembelian" onClose={resetAndClose}>
      <div className="purchase-form-scroll">
        <div className="form-grid purchase-header-fields">
          <label className="field">
            Tanggal Pembelian
            <input value={formatDate(localISODate())} readOnly />
          </label>
          <label className="field">
            ID Pembelian
            <div className="id-generator">
              <input value={idPembelian} readOnly />
              <button type="button" onClick={() => setIdPembelian(generatePurchaseId())}>
                ID Otomatis
              </button>
            </div>
          </label>
          <label className="field">
            Nomor Faktur
            <input
              value={noFaktur}
              onChange={(e) => setNoFaktur(e.target.value)}
              placeholder="Contoh: INV-MJ-2026-001"
            />
          </label>
          <label className="field">
            Supplier
            <input
              list="supplier-datalist"
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
              placeholder="Contoh: PT Medika Jaya"
            />
            <datalist id="supplier-datalist">
              {suppliers.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </label>
        </div>

        <div className="purchase-detail-heading">
          <div>
            <b>Detail Barang</b>
            <span>Satu nomor faktur dapat memuat beberapa produk.</span>
          </div>
          <strong>{money(totalNilai)}</strong>
        </div>

        <div className="purchase-detail-list">
          {items.map((item, idx) => (
            <section className="purchase-detail-card" key={item.key}>
              <div className="purchase-detail-title">
                <div>
                  <b>Produk {idx + 1}</b>
                </div>
                {items.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setItems((curr) => curr.filter((x) => x.key !== item.key))}
                    title="Hapus baris"
                  >
                    <Icon name="trash" size={16} />
                  </button>
                )}
              </div>
              <div className="form-grid">
                <label className="field full">
                  Pilih Produk
                  <select
                    value={item.idProduk}
                    onChange={(e) => updateLine(item.key, { idProduk: e.target.value })}
                  >
                    {products.map((p) => (
                      <option key={p.idProduk} value={p.idProduk}>
                        {p.namaProduk} ({p.satuan}) · {p.barcode}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  Kuantitas Masuk
                  <input
                    type="number"
                    min="1"
                    value={item.qty}
                    onChange={(e) => updateLine(item.key, { qty: e.target.value })}
                  />
                </label>
                <label className="field">
                  Harga Beli Satuan
                  <div className="rupiah-field">
                    <span>Rp</span>
                    <input
                      value={
                        item.hargaBeliSatuan
                          ? formatNumber(Number(String(item.hargaBeliSatuan).replace(/\D/g, '')))
                          : ''
                      }
                      onChange={(e) =>
                        updateLine(item.key, { hargaBeliSatuan: e.target.value.replace(/\D/g, '') })
                      }
                      inputMode="numeric"
                      placeholder="3.500"
                    />
                  </div>
                </label>
                <label className="field full">
                  Tanggal Kedaluwarsa Batch
                  <input
                    type="date"
                    value={item.tanggalKedaluwarsa}
                    onChange={(e) => updateLine(item.key, { tanggalKedaluwarsa: e.target.value })}
                  />
                </label>
              </div>
            </section>
          ))}
        </div>

        <button
          type="button"
          className="add-purchase-detail"
          onClick={() => setItems((curr) => [...curr, createLine()])}
        >
          <Icon name="plus" size={17} />
          <b>Tambah Detail Barang</b>
          <span>Tambahkan produk lain pada faktur pembelian yang sama.</span>
        </button>

        {error && (
          <div className="form-error">
            <Icon name="x" size={15} />
            {error}
          </div>
        )}
      </div>

      <div className="modal-actions">
        <button className="btn secondary" onClick={resetAndClose}>
          Batal
        </button>
        <button className="btn primary" disabled={submitting} onClick={isiDataFakturDanSimpan}>
          {submitting ? 'Menyimpan...' : 'Simpan'}
        </button>
      </div>
    </Modal>
  );
}
