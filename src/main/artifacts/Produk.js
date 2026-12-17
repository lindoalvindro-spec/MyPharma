import crypto from 'node:crypto';
import { BaseEntity } from './BaseEntity.js';

/**
 * <<entity>> Produk
 * Merepresentasikan tabel `produk` pada mypharma_db.sqlite (UC-03).
 * Kuantitas stok selalu diagregasi secara dinamis dari `batch_stok.sisa_stok`.
 */
export class Produk extends BaseEntity {
  #idProduk;
  #barcode;
  #namaProduk;
  #kategori;
  #satuan;
  #hargaJual;
  #batasStokMin;
  #status;

  constructor({
    database = null,
    idProduk = '',
    barcode = '',
    namaProduk = '',
    kategori = '',
    satuan = '',
    hargaJual = 0,
    batasStokMin = 0,
    status = 'Aktif'
  } = {}) {
    super(database);
    this.#idProduk = idProduk;
    this.#barcode = barcode;
    this.#namaProduk = namaProduk;
    this.#kategori = kategori;
    this.#satuan = satuan;
    this.#hargaJual = hargaJual;
    this.#batasStokMin = batasStokMin;
    this.#status = status;
  }

  get idProduk() { return this.#idProduk; }
  get barcode() { return this.#barcode; }
  get namaProduk() { return this.#namaProduk; }
  get kategori() { return this.#kategori; }
  get satuan() { return this.#satuan; }
  get hargaJual() { return this.#hargaJual; }
  get batasStokMin() { return this.#batasStokMin; }
  get status() { return this.#status; }

  #hydrateProducts(rows) {
    const batchRows = this.database.all(
      `SELECT b.id_batch, b.id_produk, b.id_pembelian, b.qty_masuk, b.sisa_stok,
              b.harga_beli_satuan, b.tanggal_kedaluwarsa, p.no_faktur, p.supplier
       FROM batch_stok b
       JOIN pembelian p ON p.id_pembelian = b.id_pembelian
       ORDER BY b.tanggal_kedaluwarsa ASC, b.id_batch ASC`
    );

    const batchesByProduct = new Map();
    for (const b of batchRows) {
      if (!batchesByProduct.has(b.id_produk)) batchesByProduct.set(b.id_produk, []);
      batchesByProduct.get(b.id_produk).push({
        idBatch: b.id_batch,
        idProduk: b.id_produk,
        idPembelian: b.id_pembelian,
        noFaktur: b.no_faktur,
        supplier: b.supplier,
        qtyMasuk: Number(b.qty_masuk),
        sisaStok: Number(b.sisa_stok),
        hargaBeliSatuan: Number(b.harga_beli_satuan),
        tanggalKedaluwarsa: b.tanggal_kedaluwarsa
      });
    }

    const todayRow = this.database.get("SELECT date('now', 'localtime') AS today");
    const today = todayRow.today;

    return rows.map((row) => {
      const batches = batchesByProduct.get(row.id_produk) || [];
      const totalStok = batches.reduce((sum, b) => sum + b.sisaStok, 0);
      const stokLayakJual = batches
        .filter((b) => b.sisaStok > 0 && b.tanggalKedaluwarsa > today)
        .reduce((sum, b) => sum + b.sisaStok, 0);
      const activeNonEmpty = batches.filter((b) => b.sisaStok > 0);
      const nearestExpiry = activeNonEmpty.length ? activeNonEmpty[0].tanggalKedaluwarsa : null;
      const latestPurchasePrice = batches.length ? batches[batches.length - 1].hargaBeliSatuan : 0;

      return {
        idProduk: row.id_produk,
        barcode: row.barcode,
        namaProduk: row.nama_produk,
        kategori: row.kategori,
        satuan: row.satuan,
        hargaJual: Number(row.harga_jual),
        batasStokMin: Number(row.batas_stok_min),
        status: row.status,
        totalStok,
        stokLayakJual,
        hargaBeliTerakhir: latestPurchasePrice,
        tanggalKedaluwarsaTerdekat: nearestExpiry,
        hasHistory: Boolean(row.has_history),
        batches
      };
    });
  }

  getSemuaProduk() {
    const rows = this.database.all(
      `SELECT pr.id_produk, pr.barcode, pr.nama_produk, pr.kategori, pr.satuan,
              pr.harga_jual, pr.batas_stok_min, pr.status,
              EXISTS(SELECT 1 FROM batch_stok b WHERE b.id_produk = pr.id_produk) AS has_history
       FROM produk pr
       ORDER BY pr.nama_produk ASC`
    );
    return this.#hydrateProducts(rows);
  }

  getProdukById(idProduk) {
    const rows = this.database.all(
      `SELECT pr.id_produk, pr.barcode, pr.nama_produk, pr.kategori, pr.satuan,
              pr.harga_jual, pr.batas_stok_min, pr.status,
              EXISTS(SELECT 1 FROM batch_stok b WHERE b.id_produk = pr.id_produk) AS has_history
       FROM produk pr
       WHERE pr.id_produk = ?`,
      idProduk
    );
    return rows.length ? this.#hydrateProducts(rows)[0] : null;
  }

  getProdukByBarcode(barcode) {
    const rows = this.database.all(
      `SELECT pr.id_produk, pr.barcode, pr.nama_produk, pr.kategori, pr.satuan,
              pr.harga_jual, pr.batas_stok_min, pr.status,
              EXISTS(SELECT 1 FROM batch_stok b WHERE b.id_produk = pr.id_produk) AS has_history
       FROM produk pr
       WHERE pr.barcode = ?`,
      String(barcode || '').trim()
    );
    return rows.length ? this.#hydrateProducts(rows)[0] : null;
  }

  /**
   * Mengembalikan true jika kode barcode UNIK (belum terdaftar).
   */
  cekKeunikanBarcode(barcode, excludeIdProduk = null) {
    const clean = String(barcode || '').trim();
    const row = excludeIdProduk
      ? this.database.get(
          'SELECT id_produk FROM produk WHERE barcode = ? AND id_produk <> ?',
          clean,
          excludeIdProduk
        )
      : this.database.get('SELECT id_produk FROM produk WHERE barcode = ?', clean);
    return !row;
  }

  insertProduk(dataProduk, stok = 0, status = 'Aktif') {
    void stok; // Rule UC-03: stok awal master produk selalu 0 (mutasi hanya lewat UC-04/UC-06/UC-07)
    const idProduk = dataProduk.idProduk || `PRD-${crypto.randomInt(100000, 999999)}`;
    this.database.run(
      `INSERT INTO produk (id_produk, barcode, nama_produk, kategori, satuan, harga_jual, batas_stok_min, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      idProduk,
      String(dataProduk.barcode).trim(),
      String(dataProduk.namaProduk).trim(),
      String(dataProduk.kategori).trim(),
      String(dataProduk.satuan).trim(),
      Number(dataProduk.hargaJual),
      Number(dataProduk.batasStokMin ?? 0),
      status
    );
    return idProduk;
  }

  updateDataProduk(idProduk, dataBaru) {
    const existing = this.getProdukById(idProduk);
    if (!existing) return false;

    const barcode = dataBaru.barcode !== undefined ? String(dataBaru.barcode).trim() : existing.barcode;
    const namaProduk = dataBaru.namaProduk !== undefined ? String(dataBaru.namaProduk).trim() : existing.namaProduk;
    const kategori = dataBaru.kategori !== undefined ? String(dataBaru.kategori).trim() : existing.kategori;
    const satuan = dataBaru.satuan !== undefined ? String(dataBaru.satuan).trim() : existing.satuan;
    const hargaJual = dataBaru.hargaJual !== undefined ? Number(dataBaru.hargaJual) : existing.hargaJual;
    const batasStokMin = dataBaru.batasStokMin !== undefined ? Number(dataBaru.batasStokMin) : existing.batasStokMin;
    const status = dataBaru.status !== undefined ? dataBaru.status : existing.status;

    const result = this.database.run(
      `UPDATE produk
       SET barcode = ?, nama_produk = ?, kategori = ?, satuan = ?, harga_jual = ?, batas_stok_min = ?, status = ?
       WHERE id_produk = ?`,
      barcode,
      namaProduk,
      kategori,
      satuan,
      hargaJual,
      batasStokMin,
      status,
      idProduk
    );
    return result.changes > 0;
  }

  /**
   * Mengembalikan true jika produk masih memiliki stok fisik ATAU riwayat batch/transaksi/penghapusan (UC-03 E2).
   */
  cekStokDanRiwayatTransaksi(idProduk) {
    const row = this.database.get(
      `SELECT
         (SELECT COUNT(*) FROM batch_stok WHERE id_produk = ?) AS batch_count,
         (SELECT COALESCE(SUM(sisa_stok), 0) FROM batch_stok WHERE id_produk = ?) AS total_stok,
         (SELECT COUNT(*) FROM detail_transaksi dt
          JOIN batch_stok b ON b.id_batch = dt.id_batch
          WHERE b.id_produk = ?) AS trx_count`,
      idProduk,
      idProduk,
      idProduk
    );
    if (!row) return false;
    return Number(row.batch_count) > 0 || Number(row.total_stok) > 0 || Number(row.trx_count) > 0;
  }

  deleteProduk(idProduk) {
    const result = this.database.run('DELETE FROM produk WHERE id_produk = ?', idProduk);
    return result.changes > 0;
  }

  saringDataProduk(keyword) {
    const term = `%${String(keyword || '').trim().toLowerCase()}%`;
    const rows = this.database.all(
      `SELECT pr.id_produk, pr.barcode, pr.nama_produk, pr.kategori, pr.satuan,
              pr.harga_jual, pr.batas_stok_min, pr.status,
              EXISTS(SELECT 1 FROM batch_stok b WHERE b.id_produk = pr.id_produk) AS has_history
       FROM produk pr
       WHERE pr.status = 'Aktif'
         AND (LOWER(pr.nama_produk) LIKE ? OR LOWER(pr.barcode) LIKE ? OR LOWER(pr.kategori) LIKE ?)
       ORDER BY pr.nama_produk ASC`,
      term,
      term,
      term
    );
    return this.#hydrateProducts(rows);
  }
}
