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

  tambahBatchStokBaru(produk, qty, harga, tglExp) {
    throw new Error('Not implemented');
  }

  getSemuaBatchPersediaan() {
    throw new Error('Not implemented');
  }

  getBatchExpiredDanMenipis() {
    throw new Error('Not implemented');
  }

  cekSisaUnitBatch(batch) {
    throw new Error('Not implemented');
  }

  validasiDanKurangiSaldoBatch(batch, qty) {
    throw new Error('Not implemented');
  }

  verifikasiStokAktifNonExpired(barcode) {
    throw new Error('Not implemented');
  }

  potongSaldoStokFEFO(listItem) {
    throw new Error('Not implemented');
  }
}
