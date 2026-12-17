import { BaseEntity } from './BaseEntity.js';

/**
 * <<entity>> Pembelian
 * Merepresentasikan tabel `pembelian` pada mypharma_db.sqlite (UC-04).
 */
export class Pembelian extends BaseEntity {
  #idPembelian;
  #noFaktur;
  #supplier;
  #tanggalPembelian;
  #idOperator;

  constructor({
    database = null,
    idPembelian = '',
    noFaktur = '',
    supplier = '',
    tanggalPembelian = '',
    idOperator = ''
  } = {}) {
    super(database);
    this.#idPembelian = idPembelian;
    this.#noFaktur = noFaktur;
    this.#supplier = supplier;
    this.#tanggalPembelian = tanggalPembelian;
    this.#idOperator = idOperator;
  }

  get idPembelian() { return this.#idPembelian; }
  get noFaktur() { return this.#noFaktur; }
  get supplier() { return this.#supplier; }
  get tanggalPembelian() { return this.#tanggalPembelian; }
  get idOperator() { return this.#idOperator; }

  cekKeunikanFaktur(noFaktur, supplier) {
    throw new Error('Not implemented');
  }

  insertRiwayatPembelian(dataFaktur) {
    throw new Error('Not implemented');
  }

  getSemuaFakturDanBatch() {
    throw new Error('Not implemented');
  }
}
