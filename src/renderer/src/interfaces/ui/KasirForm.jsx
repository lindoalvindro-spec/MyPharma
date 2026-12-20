import { useEffect, useState } from 'react';
import { Icon } from '../../components/Icon.jsx';
import { Logo } from '../../components/Logo.jsx';
import { Badge, Modal, PageHead } from '../../components/CommonUI.jsx';
import { useCartStore } from '../../store/useCartStore.js';
import { attachBarcodeScannerListener } from '../device/BarcodeScannerListener.js';
import { formatDate, formatNumber, localISODate, money, playWarningBeep, productVisual } from '../../utils/formatters.js';

/**
 * <<boundary>> KasirForm (UC-07 — Transaksi Penjualan POS dengan FEFO)
 * Menggunakan Zustand untuk UI state keranjang dan POSManager (Main Process) untuk verifikasi & FEFO atomik.
 */
export function KasirForm({ products, currentUser, onRefreshAll, onToast }) {
  const {
    items: cartItems,
    jenisPembeli,
    namaMitraMedis,
    cetakStruk,
    setJenisPembeli,
    setNamaMitraMedis,
    setCetakStruk,
    addOrIncrementItem,
    updateQty,
    removeItem,
    resetCart
  } = useCartStore();

  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Semua Kategori');
  const [productPage, setProductPage] = useState(1);
  const [paymentModal, setPaymentModal] = useState(false);
  const [nominalTunai, setNominalTunai] = useState('');
  const [paymentError, setPaymentError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [savedReceipt, setSavedReceipt] = useState(null);
  const [nextTrxNo, setNextTrxNo] = useState('');

  const refreshNextTrxNo = async () => {
    const res = await window.myPharmaAPI.pos.nextNumber();
    if (res?.ok && res.noTransaksi) {
      setNextTrxNo(res.noTransaksi);
    }
  };

  useEffect(() => {
    refreshNextTrxNo();
  }, []);

  const totalBelanja = cartItems.reduce((sum, item) => sum + item.hargaJual * item.qty, 0);
  const tunaiNum = Number(String(nominalTunai).replace(/\D/g, ''));
  const kembalian = Math.max(0, tunaiNum - totalBelanja);

  const tambahItemLewatPOSManager = async (barcodeOrId) => {
    const res = await window.myPharmaAPI.pos.verifyItem(barcodeOrId);
    if (!res.ok) {
      if (res.beep) playWarningBeep();
      onToast({ tone: 'danger', text: res.message });
      return;
    }
    const existing = cartItems.find((c) => c.idProduk === res.product.idProduk);
    if (existing && existing.qty >= res.availableQty) {
      playWarningBeep();
      onToast({
        tone: 'warning',
        text: `Stok aktif ${res.product.namaProduk} maksimal ${res.availableQty} ${res.product.satuan}.`
      });
      return;
    }
    addOrIncrementItem(res.product, res.availableQty);
    onToast({ tone: 'success', text: `${res.product.namaProduk} ditambahkan ke keranjang.` });
  };

  // Listener BarcodeScanner USB HID pada Kasir/POS
  useEffect(() => {
    return attachBarcodeScannerListener((scannedBarcode) => {
      tambahItemLewatPOSManager(scannedBarcode);
    });
  }, [cartItems]);

  const klikSelesai = async () => {
    setPaymentError('');
    if (jenisPembeli !== 'Umum' && !namaMitraMedis.trim()) {
      setPaymentError('Nama dokter / tenaga kesehatan wajib diisi.');
      return;
    }
    if (tunaiNum < totalBelanja) {
      setPaymentError(`Nominal tunai masih kurang ${money(totalBelanja - tunaiNum)}.`);
      return;
    }

    setSubmitting(true);
    try {
      const res = await window.myPharmaAPI.pos.checkout(cetakStruk, {
        jenisPembeli,
        namaMitraMedis: jenisPembeli === 'Umum' ? null : namaMitraMedis.trim(),
        nominalTunai: tunaiNum,
        items: cartItems.map((it) => ({ idProduk: it.idProduk, qty: it.qty }))
      });

      if (!res.ok) {
        if (res.beep) playWarningBeep();
        // UC-07 E2: Pertahankan isi keranjang dan tampilkan pesan kesalahan
        setPaymentError(res.message || 'Transaksi gagal dibukukan');
        return;
      }

      setSavedReceipt(res.transaksi);
      setPaymentModal(false);
      setNominalTunai('');
      resetCart();
      onToast({ tone: 'success', text: `Transaksi ${res.transaksi.noTransaksi} berhasil dibukukan.` });
      await onRefreshAll();
      await refreshNextTrxNo();
    } finally {
      setSubmitting(false);
    }
  };

  const activeProducts = products.filter((p) => p.status === 'Aktif');
  const categories = Array.from(new Set(activeProducts.map((p) => p.kategori))).sort((a, b) =>
    a.localeCompare(b, 'id')
  );

  const filtered = activeProducts.filter((p) => {
    const q = query.trim().toLowerCase();
    const matchText =
      !q || p.namaProduk.toLowerCase().includes(q) || p.barcode.toLowerCase().includes(q);
    const matchCat = selectedCategory === 'Semua Kategori' || p.kategori === selectedCategory;
    return matchText && matchCat;
  });

  const perPage = 10;
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const currentPage = Math.min(productPage, totalPages);
  const visible = filtered.slice((currentPage - 1) * perPage, currentPage * perPage);

  return (
    <div className="pos-layout">
      <div className="pos-workspace">
        <PageHead title="Kasir / POS" subtitle="Layani transaksi penjualan obat dengan mudah" />

        <div className="transaction-meta">
          <span>
            <b>{nextTrxNo || '—'}</b> No. transaksi
          </span>
          <span>
            <Icon name="clock" size={17} /> {formatDate(localISODate())}
          </span>
        </div>

        <section className="customer-row">
          <div>
            <b>Tipe Pelanggan</b>
            <p>Default Umum atau mitra tenaga kesehatan</p>
          </div>
          <div className="segmented">
            {['Umum', 'Dokter', 'Tenaga Kesehatan'].map((type) => (
              <button
                key={type}
                type="button"
                className={jenisPembeli === type ? 'active' : ''}
                onClick={() => setJenisPembeli(type)}
              >
                {type}
              </button>
            ))}
          </div>
          {jenisPembeli !== 'Umum' && (
            <input
              className="partner-input"
              aria-label="Nama mitra medis"
              placeholder="Contoh: dr. Ahmad Sp.PD"
              value={namaMitraMedis}
              onChange={(e) => setNamaMitraMedis(e.target.value)}
            />
          )}
        </section>

        <div className="search-row">
          <div className="big-search">
            <Icon name="search" />
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setProductPage(1);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && query.trim()) {
                  const exact = activeProducts.find((p) => p.barcode === query.trim());
                  if (exact) {
                    tambahItemLewatPOSManager(exact.barcode);
                    setQuery('');
                  }
                }
              }}
              placeholder="Cari nama obat atau scan/ketik kode barcode lalu Enter..."
            />
            <button
              type="button"
              title="Pindai / verifikasi barcode"
              onClick={() => {
                if (query.trim()) tambahItemLewatPOSManager(query.trim());
              }}
            >
              <Icon name="scan" />
            </button>
          </div>
          <select
            value={selectedCategory}
            onChange={(e) => {
              setSelectedCategory(e.target.value);
              setProductPage(1);
            }}
          >
            <option>Semua Kategori</option>
            {categories.map((cat) => (
              <option key={cat}>{cat}</option>
            ))}
          </select>
        </div>

        <div className="product-heading">
          <div>
            <h3>Pilih Produk</h3>
            <p>{filtered.length} produk ditemukan</p>
          </div>
          <div className="stock-legend">
            <i /> Stok tersedia
          </div>
        </div>

        <div className="product-grid">
          {visible.map((p) => {
            const vis = productVisual(p);
            const hasExpiredStockOnly = p.stokLayakJual === 0 && p.totalStok > 0;
            return (
              <button
                key={p.idProduk}
                className={`product-card ${p.stokLayakJual <= 0 ? 'disabled' : ''}`}
                onClick={() => tambahItemLewatPOSManager(p.barcode)}
              >
                <div className="product-art" style={{ background: vis.color, color: vis.accent }}>
                  <span className="product-category-icon" aria-hidden="true">
                    <Icon name={vis.icon} size={44} />
                  </span>
                  {p.stokLayakJual <= 0 && (
                    <Badge tone="danger">{hasExpiredStockOnly ? 'Kedaluwarsa' : 'Stok Habis'}</Badge>
                  )}
                </div>
                <div className="product-info">
                  <h3>{p.namaProduk}</h3>
                  <span>
                    {p.satuan} · {p.kategori}
                  </span>
                  <div className="product-price-stack">
                    <b>{money(p.hargaJual)}</b>
                    <small className={p.stokLayakJual <= p.batasStokMin ? 'low' : ''}>
                      Stok {p.stokLayakJual}
                    </small>
                  </div>
                </div>
                <span className="add-product">
                  <Icon name="plus" size={17} />
                </span>
              </button>
            );
          })}
        </div>

        {totalPages > 1 && (
          <nav className="product-pagination" aria-label="Halaman produk">
            <button disabled={currentPage === 1} onClick={() => setProductPage((p) => Math.max(1, p - 1))}>
              ‹ Sebelumnya
            </button>
            <div>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  className={currentPage === n ? 'active' : ''}
                  onClick={() => setProductPage(n)}
                >
                  {n}
                </button>
              ))}
            </div>
            <button
              disabled={currentPage === totalPages}
              onClick={() => setProductPage((p) => Math.min(totalPages, p + 1))}
            >
              Berikutnya ›
            </button>
          </nav>
        )}
      </div>

      <aside className="cart-panel">
        <div className="cart-head">
          <div>
            <span className="cart-icon">
              <Icon name="pos" />
            </span>
            <div>
              <h2>Keranjang Transaksi</h2>
              <p>{cartItems.length} jenis produk</p>
            </div>
          </div>
          <button onClick={resetCart}>Kosongkan</button>
        </div>

        <div className="cart-status">
          <span>
            <i /> Transaksi Baru
          </span>
          <Badge tone="info">{jenisPembeli}</Badge>
        </div>

        <div className="cart-items">
          {cartItems.length ? (
            cartItems.map((item) => {
              const vis = productVisual(item);
              return (
                <div className="cart-item" key={item.idProduk}>
                  <div className="cart-thumb" style={{ background: vis.color, color: vis.accent }}>
                    <span className="capsule" />
                  </div>
                  <div className="cart-item-body">
                    <div>
                      <h4>{item.namaProduk}</h4>
                      <button onClick={() => removeItem(item.idProduk)}>
                        <Icon name="x" size={15} />
                      </button>
                    </div>
                    <p>
                      {money(item.hargaJual)} / {item.satuan}
                    </p>
                    <div>
                      <div className="qty">
                        <button onClick={() => updateQty(item.idProduk, -1)}>
                          <Icon name="minus" size={13} />
                        </button>
                        <b>{item.qty}</b>
                        <button onClick={() => updateQty(item.idProduk, 1)}>
                          <Icon name="plus" size={13} />
                        </button>
                      </div>
                      <strong>{money(item.hargaJual * item.qty)}</strong>
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="empty-cart">
              <div>
                <Icon name="pos" size={28} />
              </div>
              <h3>Keranjang masih kosong</h3>
              <p>Scan barcode atau pilih produk dari katalog untuk memulai transaksi.</p>
            </div>
          )}
        </div>

        <div className="cart-summary">
          <div>
            <span>Subtotal</span>
            <b>{money(totalBelanja)}</b>
          </div>
          <hr />
          <div className="grand-total">
            <span>Total Pembayaran</span>
            <strong>{money(totalBelanja)}</strong>
          </div>
          <button
            className="btn primary wide pay"
            disabled={!cartItems.length}
            onClick={() => {
              if (jenisPembeli !== 'Umum' && !namaMitraMedis.trim()) {
                onToast({ tone: 'danger', text: 'Nama mitra medis wajib diisi sebelum pembayaran.' });
                return;
              }
              setPaymentError('');
              setNominalTunai(String(totalBelanja));
              setPaymentModal(true);
            }}
          >
            Bayar Sekarang <Icon name="chevron" size={18} />
          </button>
          <small>Stok dikeluarkan berdasarkan metode FEFO</small>
        </div>
      </aside>

      {paymentModal && (
        <Modal title="Konfirmasi Pembayaran Tunai" onClose={() => setPaymentModal(false)}>
          <div className="transaction-number">
            <span>Nomor Transaksi</span>
            <b>{nextTrxNo || '—'}</b>
          </div>
          <div className="payment-breakdown">
            <span>Kategori Pembeli</span>
            <b>
              {jenisPembeli}
              {namaMitraMedis ? ` (${namaMitraMedis})` : ''}
            </b>
          </div>
          <div className="payment-total">
            <span>Total Tagihan</span>
            <strong>{money(totalBelanja)}</strong>
          </div>

          <label className="field">
            Uang Tunai Diterima
            <div className="money-input">
              <span>Rp</span>
              <input
                autoFocus
                value={tunaiNum ? formatNumber(tunaiNum) : ''}
                onChange={(e) => setNominalTunai(e.target.value.replace(/\D/g, ''))}
                inputMode="numeric"
              />
            </div>
          </label>

          <div className={`change-box ${tunaiNum < totalBelanja ? 'negative' : ''}`}>
            <span>Kembalian</span>
            <strong>{money(kembalian)}</strong>
          </div>

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              marginTop: 12,
              fontSize: 14,
              cursor: 'pointer'
            }}
          >
            <input
              type="checkbox"
              checked={cetakStruk}
              onChange={(e) => setCetakStruk(e.target.checked)}
              style={{ width: 16, height: 16 }}
            />
            <span>Cetak struk belanja thermal 58mm (opsional, default aktif)</span>
          </label>

          {tunaiNum < totalBelanja && (
            <div className="form-error">
              <Icon name="x" size={15} />
              Nominal tunai masih kurang {money(totalBelanja - tunaiNum)}
            </div>
          )}

          {paymentError && (
            <div className="form-error payment-save-error">
              <Icon name="x" size={15} />
              <div>
                <b>{paymentError}</b>
                <small>Daftar keranjang tetap dipertahankan. Silakan coba lagi.</small>
              </div>
            </div>
          )}

          <div className="modal-actions">
            <button className="btn secondary" onClick={() => setPaymentModal(false)}>
              Batal
            </button>
            <button
              className="btn primary"
              disabled={submitting || tunaiNum < totalBelanja}
              onClick={klikSelesai}
            >
              {submitting ? 'Memproses FEFO...' : 'Selesai'}
            </button>
          </div>
        </Modal>
      )}

      {savedReceipt && (
        <Modal title="Transaksi Berhasil" onClose={() => setSavedReceipt(null)}>
          <div className="success-mark">
            <Icon name="check" size={30} />
          </div>
          <div className="success-copy">
            <h3>Pembayaran berhasil diproses</h3>
            <p>
              {savedReceipt.noTransaksi} · {savedReceipt.items.reduce((s, it) => s + it.qty, 0)} item
            </p>
          </div>

          <div className="receipt">
            <Logo />
            <div className="receipt-number">
              <span>NO. TRANSAKSI</span>
              <b>{savedReceipt.noTransaksi}</b>
            </div>
            <div className="receipt-meta">
              <span>{savedReceipt.tglTransaksi}</span>
              <span>Kasir: {savedReceipt.namaKasir}</span>
            </div>
            <div>
              Pelanggan: {savedReceipt.jenisPembeli} {savedReceipt.namaMitraMedis || ''}
            </div>
            {savedReceipt.items.map((it) => (
              <div key={it.idProduk}>
                <span>
                  {it.namaProduk} × {it.qty}
                </span>
                <b>{money(it.hargaSatuan * it.qty)}</b>
              </div>
            ))}
            <hr />
            <div>
              <strong>TOTAL</strong>
              <strong>{money(savedReceipt.totalBelanja)}</strong>
            </div>
            <div>
              <span>Tunai</span>
              <span>{money(savedReceipt.nominalTunai)}</span>
            </div>
            <div>
              <span>Kembali</span>
              <span>{money(savedReceipt.kembalian)}</span>
            </div>
          </div>

          <div className="modal-actions">
            <button
              className="btn secondary"
              onClick={async () => {
                await window.myPharmaAPI.pos.printReceipt(savedReceipt);
              }}
            >
              <Icon name="print" size={17} /> Cetak Struk
            </button>
            <button
              className="btn secondary"
              onClick={async () => {
                const res = await window.myPharmaAPI.pos.saveReceipt(savedReceipt);
                if (res && !res.canceled) {
                  onToast({
                    tone: res.ok ? 'success' : 'danger',
                    text: res.message || 'Struk berhasil disimpan di perangkat ini.'
                  });
                }
              }}
            >
              <Icon name="download" size={17} /> Simpan Struk
            </button>
            <button className="btn primary" onClick={() => setSavedReceipt(null)}>
              Selesai & Transaksi Baru
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
