import crypto from 'node:crypto';
import { BaseEntity } from './BaseEntity.js';

/**
 * <<entity>> DetailTransaksi
 * Merepresentasikan tabel `detail_transaksi` (komposisi dari Transaksi, memecah relasi M:N ke BatchStok).
 */
export class DetailTransaksi extends BaseEntity {
  #idDetailTransaksi;
  #idTransaksi;
  #idBatch;
  #qtyTerjual;
  #hargaSatuan;
  #subtotal;

  constructor({
    database = null,
    idDetailTransaksi = '',
    idTransaksi = '',
    idBatch = '',
    qtyTerjual = 0,
    hargaSatuan = 0,
    subtotal = 0
  } = {}) {
    super(database);
    this.#idDetailTransaksi = idDetailTransaksi;
    this.#idTransaksi = idTransaksi;
    this.#idBatch = idBatch;
    this.#qtyTerjual = qtyTerjual;
    this.#hargaSatuan = hargaSatuan;
    this.#subtotal = subtotal;
  }

  get idDetailTransaksi() { return this.#idDetailTransaksi; }
  get idTransaksi() { return this.#idTransaksi; }
  get idBatch() { return this.#idBatch; }
  get qtyTerjual() { return this.#qtyTerjual; }
  get hargaSatuan() { return this.#hargaSatuan; }
  get subtotal() { return this.#subtotal; }

  simpanItemTransaksi(items) {
    for (const item of items) {
      const idDetail = item.idDetailTransaksi || `DTL-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
      this.database.run(
        `INSERT INTO detail_transaksi (id_detail_transaksi, id_transaksi, id_batch, qty_terjual, harga_satuan, subtotal)
         VALUES (?, ?, ?, ?, ?, ?)`,
        idDetail,
        item.idTransaksi,
        item.idBatch,
        Number(item.qtyTerjual),
        Number(item.hargaSatuan),
        Number(item.subtotal)
      );
    }
    return true;
  }

  getTotalKuantitasTerjualByPeriode(tglMulai, tglSelesai) {
    const row = this.database.get(
      `SELECT COALESCE(SUM(dt.qty_terjual), 0) AS total_qty
       FROM detail_transaksi dt
       JOIN transaksi t ON t.id_transaksi = dt.id_transaksi
       WHERE t.status_transaksi = 'Selesai'
         AND substr(t.tgl_transaksi, 1, 10) >= ?
         AND substr(t.tgl_transaksi, 1, 10) <= ?`,
      tglMulai,
      tglSelesai
    );
    return row ? Number(row.total_qty) : 0;
  }
}
