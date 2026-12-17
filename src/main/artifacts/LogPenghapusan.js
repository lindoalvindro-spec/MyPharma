import { BaseEntity } from './BaseEntity.js';

/**
 * <<entity>> LogPenghapusan
 * Merepresentasikan tabel `log_penghapusan` (permanen / append-only — UC-06).
 */
export class LogPenghapusan extends BaseEntity {
  #idLog;
  #idBatch;
  #idOperator;
  #alasanMutasi;
  #qtyPengurangan;
  #catatan;
  #tanggalPenghapusan;

  constructor({
    database = null,
    idLog = '',
    idBatch = '',
    idOperator = '',
    alasanMutasi = '',
    qtyPengurangan = 0,
    catatan = null,
    tanggalPenghapusan = ''
  } = {}) {
    super(database);
    this.#idLog = idLog;
    this.#idBatch = idBatch;
    this.#idOperator = idOperator;
    this.#alasanMutasi = alasanMutasi;
    this.#qtyPengurangan = qtyPengurangan;
    this.#catatan = catatan;
    this.#tanggalPenghapusan = tanggalPenghapusan;
  }

  get idLog() { return this.#idLog; }
  get idBatch() { return this.#idBatch; }
  get idOperator() { return this.#idOperator; }
  get alasanMutasi() { return this.#alasanMutasi; }
  get qtyPengurangan() { return this.#qtyPengurangan; }
  get catatan() { return this.#catatan; }
  get tanggalPenghapusan() { return this.#tanggalPenghapusan; }

  catatBeritaAcaraPenghapusan(dataPenghapusan, idOperator) {
    throw new Error('Not implemented');
  }

  getSemuaLogHistoris() {
    throw new Error('Not implemented');
  }
}
