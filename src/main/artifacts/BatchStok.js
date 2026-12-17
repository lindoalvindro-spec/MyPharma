import crypto from 'node:crypto';
import { BaseEntity } from './BaseEntity.js';

/**
 * <<entity>> BatchStok
 * Merepresentasikan tabel `batch_stok` pada mypharma_db.sqlite (UC-04, UC-05, UC-06, UC-07 FEFO).
 */
export class BatchStok extends BaseEntity {
  #idBatch;
  #idProduk;
  #idPembelian;
  #qtyMasuk;
  #sisaStok;
  #hargaBeliSatuan;
  #tanggalKedaluwarsa;

  constructor({
    database = null,
    idBatch = '',
    idProduk = '',
    idPembelian = '',
    qtyMasuk = 0,
    sisaStok = 0,
    hargaBeliSatuan = 0,
    tanggalKedaluwarsa = ''
  } = {}) {
    super(database);
    this.#idBatch = idBatch;
    this.#idProduk = idProduk;
    this.#idPembelian = idPembelian;
    this.#qtyMasuk = qtyMasuk;
    this.#sisaStok = sisaStok;
    this.#hargaBeliSatuan = hargaBeliSatuan;
    this.#tanggalKedaluwarsa = tanggalKedaluwarsa;
  }

  get idBatch() { return this.#idBatch; }
  get idProduk() { return this.#idProduk; }
  get idPembelian() { return this.#idPembelian; }
  get qtyMasuk() { return this.#qtyMasuk; }
  get sisaStok() { return this.#sisaStok; }
  get hargaBeliSatuan() { return this.#hargaBeliSatuan; }
  get tanggalKedaluwarsa() { return this.#tanggalKedaluwarsa; }

  tambahBatchStokBaru(produk, qty, harga, tglExp, idPembelian, idBatch = null) {
    const idProduk = typeof produk === 'string' ? produk : produk.idProduk;
    const batchId = idBatch || `BATCH-${crypto.randomInt(100000, 999999)}`;
    this.database.run(
      `INSERT INTO batch_stok (id_batch, id_produk, id_pembelian, qty_masuk, sisa_stok, harga_beli_satuan, tanggal_kedaluwarsa)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      batchId,
      idProduk,
      idPembelian,
      Number(qty),
      Number(qty),
      Number(harga),
      String(tglExp).trim()
    );
    return batchId;
  }

  getSemuaBatchPersediaan() {
    const rows = this.database.all(
      `SELECT b.id_batch, b.id_produk, b.id_pembelian, b.qty_masuk, b.sisa_stok,
              b.harga_beli_satuan, b.tanggal_kedaluwarsa,
              pr.barcode, pr.nama_produk, pr.kategori, pr.satuan, pr.harga_jual, pr.batas_stok_min, pr.status AS status_produk,
              pm.no_faktur, pm.supplier, pm.tanggal_pembelian,
              CAST(julianday(b.tanggal_kedaluwarsa) - julianday(date('now', 'localtime')) AS INTEGER) AS sisa_hari,
              (SELECT COALESCE(SUM(b2.sisa_stok), 0)
               FROM batch_stok b2
               WHERE b2.id_produk = b.id_produk
                 AND b2.tanggal_kedaluwarsa > date('now', 'localtime')) AS total_stok_layak_produk,
              (SELECT COALESCE(SUM(b3.sisa_stok), 0)
               FROM batch_stok b3
               WHERE b3.id_produk = b.id_produk) AS total_stok_produk
       FROM batch_stok b
       JOIN produk pr ON pr.id_produk = b.id_produk
       JOIN pembelian pm ON pm.id_pembelian = b.id_pembelian
       WHERE b.sisa_stok > 0
       ORDER BY b.tanggal_kedaluwarsa ASC, b.id_batch ASC`
    );

    return rows.map((r) => ({
      idBatch: r.id_batch,
      idProduk: r.id_produk,
      idPembelian: r.id_pembelian,
      barcode: r.barcode,
      namaProduk: r.nama_produk,
      kategori: r.kategori,
      satuan: r.satuan,
      hargaJual: Number(r.harga_jual),
      batasStokMin: Number(r.batas_stok_min),
      statusProduk: r.status_produk,
      noFaktur: r.no_faktur,
      supplier: r.supplier,
      tanggalPembelian: r.tanggal_pembelian,
      qtyMasuk: Number(r.qty_masuk),
      sisaStok: Number(r.sisa_stok),
      hargaBeliSatuan: Number(r.harga_beli_satuan),
      tanggalKedaluwarsa: r.tanggal_kedaluwarsa,
      sisaHari: Number(r.sisa_hari),
      totalStokLayakProduk: Number(r.total_stok_layak_produk),
      totalStokProduk: Number(r.total_stok_produk)
    }));
  }

  getBatchExpiredDanMenipis(ambangHari = 90) {
    const allBatches = this.getSemuaBatchPersediaan();
    return allBatches.filter(
      (b) =>
        b.sisaHari <= 0 ||
        (b.sisaHari > 0 && b.sisaHari <= ambangHari) ||
        b.totalStokLayakProduk <= b.batasStokMin
    );
  }

  cekSisaUnitBatch(idBatch) {
    const row = this.database.get(
      'SELECT sisa_stok FROM batch_stok WHERE id_batch = ?',
      idBatch
    );
    return row ? Number(row.sisa_stok) : 0;
  }

  validasiDanKurangiSaldoBatch(idBatch, qty) {
    const amount = Number(qty);
    if (!Number.isInteger(amount) || amount <= 0) return false;
    const sisa = this.cekSisaUnitBatch(idBatch);
    if (amount > sisa) return false;

    const result = this.database.run(
      'UPDATE batch_stok SET sisa_stok = sisa_stok - ? WHERE id_batch = ? AND sisa_stok >= ?',
      amount,
      idBatch,
      amount
    );
    return result.changes === 1;
  }

  /**
   * Memverifikasi apakah produk aktif dan memiliki stok aktif yang BELUM kedaluwarsa (UC-07).
   */
  verifikasiStokAktifNonExpired(barcodeOrIdProduk) {
    const key = String(barcodeOrIdProduk || '').trim();
    const product = this.database.get(
      `SELECT id_produk, barcode, nama_produk, kategori, satuan, harga_jual, batas_stok_min, status
       FROM produk
       WHERE barcode = ? OR id_produk = ?`,
      key,
      key
    );
    if (!product || product.status !== 'Aktif') {
      return { eligible: false, expired: false, outOfStock: true, product: null, availableQty: 0 };
    }

    const summary = this.database.get(
      `SELECT
         COALESCE(SUM(CASE WHEN tanggal_kedaluwarsa > date('now', 'localtime') THEN sisa_stok ELSE 0 END), 0) AS layak_jual,
         COALESCE(SUM(CASE WHEN tanggal_kedaluwarsa <= date('now', 'localtime') THEN sisa_stok ELSE 0 END), 0) AS expired_stok
       FROM batch_stok
       WHERE id_produk = ? AND sisa_stok > 0`,
      product.id_produk
    );

    const availableQty = Number(summary?.layak_jual || 0);
    const expiredQty = Number(summary?.expired_stok || 0);

    return {
      eligible: availableQty > 0,
      expired: availableQty === 0 && expiredQty > 0,
      outOfStock: availableQty === 0 && expiredQty === 0,
      availableQty,
      product: {
        idProduk: product.id_produk,
        barcode: product.barcode,
        namaProduk: product.nama_produk,
        kategori: product.kategori,
        satuan: product.satuan,
        hargaJual: Number(product.harga_jual),
        batasStokMin: Number(product.batas_stok_min),
        status: product.status
      }
    };
  }

  /**
   * Memotong saldo stok berdasarkan prinsip FEFO (First Expired, First Out) lintas multi-batch.
   * Wajib dipanggil di dalam transaksi atomik SQLite (BEGIN IMMEDIATE ... COMMIT/ROLLBACK).
   */
  potongSaldoStokFEFO(listItem) {
    const allocations = [];

    for (const item of listItem) {
      const idProduk = item.idProduk;
      let remaining = Number(item.qty);
      const hargaSatuan = Number(item.hargaSatuan);

      if (!Number.isInteger(remaining) || remaining <= 0) {
        throw new Error('Kuantitas item transaksi tidak valid.');
      }

      const batches = this.database.all(
        `SELECT id_batch, sisa_stok, tanggal_kedaluwarsa
         FROM batch_stok
         WHERE id_produk = ?
           AND sisa_stok > 0
           AND tanggal_kedaluwarsa > date('now', 'localtime')
         ORDER BY tanggal_kedaluwarsa ASC, id_batch ASC`,
        idProduk
      );

      for (const batch of batches) {
        if (remaining <= 0) break;
        const available = Number(batch.sisa_stok);
        const take = Math.min(remaining, available);

        const updated = this.database.run(
          'UPDATE batch_stok SET sisa_stok = sisa_stok - ? WHERE id_batch = ? AND sisa_stok >= ?',
          take,
          batch.id_batch,
          take
        );
        if (updated.changes !== 1) {
          throw new Error('Gagal memperbarui saldo stok batch FEFO.');
        }

        allocations.push({
          idBatch: batch.id_batch,
          idProduk,
          qtyTerjual: take,
          hargaSatuan,
          subtotal: take * hargaSatuan
        });
        remaining -= take;
      }

      if (remaining > 0) {
        throw new Error('Stok aktif non-expired tidak mencukupi untuk pemotongan FEFO.');
      }
    }

    return allocations;
  }
}
