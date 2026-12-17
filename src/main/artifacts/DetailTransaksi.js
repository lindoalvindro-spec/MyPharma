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
    throw new Error('Not implemented');
  }

  getTotalKuantitasTerjualByPeriode(tglMulai, tglSelesai) {
    throw new Error('Not implemented');
  }
}
