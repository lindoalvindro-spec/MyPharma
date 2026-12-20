import { useEffect, useState } from 'react';
import { Icon } from '../../components/Icon.jsx';
import { Badge, Modal, Pagination, Toolbar, useTablePage } from '../../components/CommonUI.jsx';
import { attachBarcodeScannerListener } from '../device/BarcodeScannerListener.js';
import { formatNumber, money } from '../../utils/formatters.js';

const DEFAULT_CATEGORIES = [
  'Analgesik',
  'Antibiotik',
  'Vitamin',
  'Batuk & Flu',
  'Antihistamin',
  'Lambung',
  'Elektrolit',
  'Antiseptik',
  'Suplemen',
  'Hipertensi',
  'Obat Bebas',
  'Obat Keras'
];

const DEFAULT_UNITS = ['Strip', 'Botol', 'Box', 'Tablet', 'Kaplet', 'Sachet', 'Tube', 'Pcs'];

/**
 * <<boundary>> InventarisForm (UC-03 — Kelola Produk)
 * Mendukung pemindaian barcode USB HID (BarcodeScannerListener) dan aturan proteksi hapus UC-03 E2.
 */
export function InventarisForm({ products, onRefresh, onToast }) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua Status');
  const [modalMode, setModalMode] = useState(null); // 'add' | 'edit'
  const [selected, setSelected] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);

  const [productId, setProductId] = useState('');
  const [barcode, setBarcode] = useState('');
  const [namaProduk, setNamaProduk] = useState('');
  const [kategori, setKategori] = useState('Obat Bebas');
  const [satuan, setSatuan] = useState('Strip');
  const [hargaJual, setHargaJual] = useState('');
  const [batasStokMin, setBatasStokMin] = useState('10');
  const [status, setStatus] = useState('Aktif');
  const [error, setError] = useState('');

  const createAutoProductId = () => {
    const existing = new Set(products.map((p) => p.idProduk));
    for (let i = 0; i < 20; i += 1) {
      const candidate = String(100000 + Math.floor(Math.random() * 900000));
      if (!existing.has(candidate)) return candidate;
    }
    return Date.now().toString().slice(-6);
  };

  // Tangkap barcode dari perangkat pemindai USB HID saat form tambah/edit terbuka
  useEffect(() => {
    return attachBarcodeScannerListener((scannedCode) => {
      if (modalMode) {
        setBarcode(scannedCode);
        setError('');
      } else {
        setQuery(scannedCode);
      }
    });
  }, [modalMode]);

  const openAdd = () => {
    setModalMode('add');
    setSelected(null);
    setProductId(createAutoProductId());
    setBarcode('');
    setNamaProduk('');
    setKategori('Obat Bebas');
    setSatuan('Strip');
    setHargaJual('');
    setBatasStokMin('10');
    setStatus('Aktif');
    setError('');
  };

  const openEdit = (p) => {
    setModalMode('edit');
    setSelected(p);
    setProductId(p.idProduk);
    setBarcode(p.barcode);
    setNamaProduk(p.namaProduk);
    setKategori(p.kategori);
    setSatuan(p.satuan);
    setHargaJual(String(p.hargaJual));
    setBatasStokMin(String(p.batasStokMin));
    setStatus(p.status);
    setError('');
  };

  const isiDetailProdukDanSimpan = async () => {
    setError('');
    const harga = Number(String(hargaJual).replace(/\D/g, ''));
    const minStok = Number(batasStokMin);

    let res;
    if (modalMode === 'add') {
      res = await window.myPharmaAPI.produk.create({
        idProduk: productId.trim() || undefined,
        barcode: barcode.trim(),
        namaProduk: namaProduk.trim(),
        kategori: kategori.trim(),
        satuan: satuan.trim(),
        hargaJual: harga,
        batasStokMin: Number.isNaN(minStok) ? 0 : minStok
      });
    } else {
      res = await window.myPharmaAPI.produk.update(selected.idProduk, {
        barcode: barcode.trim(),
        namaProduk: namaProduk.trim(),
        kategori: kategori.trim(),
        satuan: satuan.trim(),
        hargaJual: harga,
        batasStokMin: Number.isNaN(minStok) ? 0 : minStok,
        status
      });
    }

    if (!res.ok) {
      setError(res.message);
      return;
    }

    setModalMode(null);
    onToast({ tone: 'success', text: res.message });
    await onRefresh();
  };

  const toggleStatus = async (p) => {
    const nextStatus = p.status === 'Aktif' ? 'Nonaktif' : 'Aktif';
    const res = await window.myPharmaAPI.produk.update(p.idProduk, { status: nextStatus });
    if (!res.ok) {
      onToast({ tone: 'danger', text: res.message });
      return;
    }
    onToast({
      tone: 'success',
      text: nextStatus === 'Aktif' ? 'Produk kembali aktif' : 'Produk dinonaktifkan'
    });
    await onRefresh();
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const res = await window.myPharmaAPI.produk.delete(pendingDelete.idProduk);
    if (!res.ok) {
      onToast({ tone: 'danger', text: res.message });
      setPendingDelete(null);
      return;
    }
    onToast({ tone: 'success', text: res.message });
    setPendingDelete(null);
    await onRefresh();
  };

  const filtered = products.filter((p) => {
    const matchesStatus = statusFilter === 'Semua Status' || p.status === statusFilter;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      p.namaProduk.toLowerCase().includes(q) ||
      p.barcode.toLowerCase().includes(q) ||
      p.idProduk.toLowerCase().includes(q) ||
      p.kategori.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  const page = useTablePage(filtered, 6);
  const allCategories = Array.from(new Set([...DEFAULT_CATEGORIES, ...products.map((p) => p.kategori)]));

  return (
    <>
      <section className="card data-card">
        <Toolbar
          search="Cari nama produk, barcode, atau kategori..."
          query={query}
          onQueryChange={setQuery}
          status={statusFilter}
          statusOptions={['Semua Status', 'Aktif', 'Nonaktif']}
          onStatusChange={setStatusFilter}
          button="Tambah Produk"
          onButton={openAdd}
        />

        <table>
          <thead>
            <tr>
              <th>ID Produk</th>
              <th>Barcode</th>
              <th>Nama Produk</th>
              <th>Kategori</th>
              <th>Satuan</th>
              <th>Harga Jual</th>
              <th>Total Stok</th>
              <th>Min</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {page.rows.map((p) => (
              <tr key={p.idProduk} className={p.status === 'Nonaktif' ? 'inactive-product-row' : ''}>
                <td>
                  <code>{p.idProduk}</code>
                </td>
                <td>
                  <code>{p.barcode}</code>
                </td>
                <td>
                  <b>{p.namaProduk}</b>
                </td>
                <td>{p.kategori}</td>
                <td>{p.satuan}</td>
                <td>
                  <b>{money(p.hargaJual)}</b>
                </td>
                <td>
                  <b>{p.totalStok}</b>
                </td>
                <td>{p.batasStokMin}</td>
                <td>
                  <Badge tone={p.status === 'Aktif' ? 'safe' : 'neutral'}>{p.status}</Badge>
                </td>
                <td>
                  <div className="row-actions icon-actions">
                    <button className="icon-btn" onClick={() => openEdit(p)} title="Ubah produk">
                      <Icon name="edit" size={17} />
                    </button>
                    <button
                      className="icon-btn"
                      onClick={() => toggleStatus(p)}
                      title={p.status === 'Aktif' ? 'Nonaktifkan produk' : 'Aktifkan produk'}
                    >
                      <Icon name={p.status === 'Aktif' ? 'unpublish' : 'publish'} size={17} />
                    </button>
                    <button
                      className="icon-btn danger-action"
                      onClick={() => setPendingDelete(p)}
                      title="Hapus permanen"
                    >
                      <Icon name="trash" size={17} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination {...page} />
      </section>

      {modalMode && (
        <Modal
          title={modalMode === 'add' ? 'Tambah Produk Baru' : 'Edit Produk'}
          onClose={() => setModalMode(null)}
        >
          <div className="form-grid">
            <label className="field full">
              ID Produk
              <div className="id-generator">
                <input
                  value={productId}
                  onChange={(e) => setProductId(e.target.value)}
                  readOnly={modalMode === 'edit'}
                  placeholder="Contoh: 583921"
                />
                {modalMode === 'add' && (
                  <button type="button" onClick={() => setProductId(createAutoProductId())}>
                    Buat Otomatis
                  </button>
                )}
              </div>
            </label>
            <label className="field full">
              Nama Produk
              <input
                value={namaProduk}
                onChange={(e) => setNamaProduk(e.target.value)}
                placeholder="Nama merek atau produk"
              />
            </label>
            <label className="field full">
              Barcode
              <div className="id-generator">
                <input
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                  placeholder="Masukkan atau pindai barcode"
                />
                <button
                  type="button"
                  onClick={() => setError('Arahkan pemindai ke barcode produk')}
                >
                  <Icon name="scan" size={15} /> Pindai
                </button>
              </div>
            </label>
            <label className="field">
              Kategori
              <input
                list="kategori-list"
                value={kategori}
                onChange={(e) => setKategori(e.target.value)}
                placeholder="Ketik kategori produk"
              />
              <datalist id="kategori-list">
                {allCategories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </label>
            <label className="field">
              Satuan
              <select value={satuan} onChange={(e) => setSatuan(e.target.value)}>
                {DEFAULT_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Harga Jual
              <div className="rupiah-field">
                <span>Rp</span>
                <input
                  value={hargaJual ? formatNumber(Number(String(hargaJual).replace(/\D/g, ''))) : ''}
                  onChange={(e) => setHargaJual(e.target.value.replace(/\D/g, ''))}
                  inputMode="numeric"
                />
              </div>
            </label>
            <label className="field">
              <span>
                Batas Stok Minimum{' '}
                {modalMode === 'edit' && (
                  <small className="stock-minimum-note">
                    Stok saat ini: {selected?.totalStok ?? 0}
                  </small>
                )}
              </span>
              <input
                type="number"
                min="0"
                value={batasStokMin}
                onChange={(e) => setBatasStokMin(e.target.value)}
                placeholder="Masukkan stok minimum"
              />
            </label>
            <div className="form-hint full">
              {modalMode === 'add'
                ? 'Stok awal 0 — ditambah lewat Pembelian'
                : 'Stok tidak dapat diubah dari form produk.'}
            </div>
          </div>

          {error && (
            <div className="form-error">
              <Icon name="x" size={15} />
              {error}
            </div>
          )}

          <div className="modal-actions">
            <button className="btn secondary" onClick={() => setModalMode(null)}>
              Batal
            </button>
            <button className="btn primary" onClick={isiDetailProdukDanSimpan}>
              Simpan
            </button>
          </div>
        </Modal>
      )}

      {pendingDelete && (
        <Modal title="Hapus Permanen Produk?" onClose={() => setPendingDelete(null)}>
          <div className="confirm-icon">
            <Icon name="trash" size={27} />
          </div>
          <div className="confirm-copy">
            <h3>Hapus {pendingDelete.namaProduk}?</h3>
            <p>
              {pendingDelete.hasHistory || pendingDelete.totalStok > 0
                ? 'Produk ini memiliki stok/riwayat batch — sistem akan menolak penghapusan permanen sesuai aturan UC-03 E2. Anda dapat mengalihkan status ke Nonaktif.'
                : 'Produk belum memiliki riwayat batch dan akan dihapus permanen dari database SQLite.'}
            </p>
          </div>
          <div className="modal-actions">
            <button className="btn secondary" onClick={() => setPendingDelete(null)}>
              Batal
            </button>
            <button className="btn danger" onClick={confirmDelete}>
              Hapus Permanen
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
