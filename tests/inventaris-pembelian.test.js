import test from 'node:test';
import assert from 'node:assert/strict';
import { createBackendContainer } from '../src/main/createBackendContainer.js';

test('UC-03: Kelola Produk (tambah, harga <= 0 ditolak, duplikasi barcode E1, ubah A1, tolak hapus berstok/berriwayat E2)', () => {
  const c = createBackendContainer({ dbPath: ':memory:' });
  try {
    // Rule: harga jual harus > 0
    const badPrice = c.produkManager.simpanProdukBaru({
      barcode: '8991234567890',
      namaProduk: 'Paracetamol Uji',
      kategori: 'Obat Bebas',
      satuan: 'Strip',
      hargaJual: 0,
      batasStokMin: 10
    });
    assert.equal(badPrice.ok, false);

    // Basic: Tambah produk baru -> stok awal 0, status Aktif
    const created = c.produkManager.simpanProdukBaru({
      barcode: '8991234567890',
      namaProduk: 'Paracetamol 500mg Strip Baru',
      kategori: 'Obat Bebas',
      satuan: 'Strip',
      hargaJual: 5000,
      batasStokMin: 20
    });
    assert.equal(created.ok, true);
    assert.equal(created.message, 'Produk berhasil disimpan');

    const stored = c.entities.produkEntity.getProdukById(created.idProduk);
    assert.equal(stored.totalStok, 0);
    assert.equal(stored.status, 'Aktif');

    // E1: Duplikasi barcode
    const dup = c.produkManager.simpanProdukBaru({
      barcode: '8991234567890',
      namaProduk: 'Produk Duplikat',
      kategori: 'Obat Bebas',
      satuan: 'Strip',
      hargaJual: 6000,
      batasStokMin: 5
    });
    assert.equal(dup.ok, false);
    assert.equal(dup.message, 'Kode barcode produk sudah terdaftar');

    // A1: Update harga produk
    const updated = c.produkManager.perbaruiProduk(created.idProduk, { hargaJual: 6000 });
    assert.equal(updated.ok, true);
    assert.equal(updated.message, 'Produk berhasil disimpan');
    assert.equal(c.entities.produkEntity.getProdukById(created.idProduk).hargaJual, 6000);

    // Produk baru tanpa batch/transaksi BOLEH dihapus fisik
    const delNew = c.produkManager.hapusProduk(created.idProduk);
    assert.equal(delNew.ok, true);

    // E2: Produk berstok/berriwayat (729415 Amoxicillin 500mg) DILARANG dihapus fisik
    const delBlocked = c.produkManager.hapusProduk('729415');
    assert.equal(delBlocked.ok, false);
    assert.equal(delBlocked.message, 'Produk berstok atau memiliki riwayat transaksi dilarang dihapus');
  } finally {
    c.database.close();
  }
});

test('UC-04: Catat Pembelian (atomik, riwayat A1, duplikasi faktur E1, dan rollback E2)', () => {
  const c = createBackendContainer({ dbPath: ':memory:' });
  try {
    // Basic: Catat pembelian baru dari PT Medika Jaya
    const res = c.pembelianManager.prosesPembelian({
      supplier: 'PT Medika Jaya',
      noFaktur: 'INV-MJ-2026-001',
      idOperator: 'AKN-002',
      items: [
        {
          idProduk: '583921',
          qty: 100,
          hargaBeliSatuan: 3500,
          tanggalKedaluwarsa: '2028-12-31'
        }
      ]
    });
    assert.equal(res.ok, true);
    assert.equal(res.message, 'Pembelian berhasil disimpan');
    assert.equal(res.batchIds.length, 1);

    // A1: Riwayat faktur memuat INV-MJ-2026-001
    const history = c.pembelianManager.ambilRiwayatFaktur();
    assert.equal(history.ok, true);
    assert.ok(history.data.some((f) => f.noFaktur === 'INV-MJ-2026-001' && f.supplier === 'PT Medika Jaya'));

    // E1: Duplikasi (supplier, no_faktur)
    const dup = c.pembelianManager.prosesPembelian({
      supplier: 'PT Medika Jaya',
      noFaktur: 'INV-MJ-2026-001',
      idOperator: 'AKN-002',
      items: [
        {
          idProduk: '583921',
          qty: 10,
          hargaBeliSatuan: 3500,
          tanggalKedaluwarsa: '2028-12-31'
        }
      ]
    });
    assert.equal(dup.ok, false);
    assert.equal(dup.message, 'Nomor faktur pembelian duplikat');

    // Validasi tanggal kalender kedaluwarsa tidak sah (mis. 31 Februari)
    const badDate = c.pembelianManager.prosesPembelian({
      supplier: 'PT Medika Jaya',
      noFaktur: 'INV-BAD-DATE-001',
      idOperator: 'AKN-002',
      items: [{ idProduk: '583921', qty: 10, hargaBeliSatuan: 3500, tanggalKedaluwarsa: '2026-02-31' }]
    });
    assert.equal(badDate.ok, false);

    // E2: Simulasi kegagalan integritas DB -> atomic rollback (header faktur tidak tersisa)
    const beforeCount = c.database.get('SELECT COUNT(*) AS cnt FROM pembelian').cnt;
    const beforeBatches = c.database.get('SELECT COUNT(*) AS cnt FROM batch_stok').cnt;

    // Paksa kegagalan pada item batch ke-2 (idProduk tidak ada -> FK violation setelah header & batch 1 masuk)
    const failed = c.pembelianManager.prosesPembelian({
      supplier: 'PT Medika Jaya',
      noFaktur: 'INV-ROLLBACK-001',
      idOperator: 'AKN-002',
      items: [
        { idProduk: '583921', qty: 20, hargaBeliSatuan: 3500, tanggalKedaluwarsa: '2028-10-01' },
        { idProduk: '999999', qty: 10, hargaBeliSatuan: 3500, tanggalKedaluwarsa: '2028-10-01' }
      ]
    });
    assert.equal(failed.ok, false);
    assert.equal(failed.message, 'Kesalahan penyimpanan data pembelian');
    assert.equal(c.database.get('SELECT COUNT(*) AS cnt FROM pembelian').cnt, beforeCount);
    assert.equal(c.database.get('SELECT COUNT(*) AS cnt FROM batch_stok').cnt, beforeBatches);
  } finally {
    c.database.close();
  }
});
