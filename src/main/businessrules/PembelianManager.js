/**
 * <<controller>> PembelianManager
 * Mengelola pencatatan faktur pengadaan barang masuk & alokasi batch secara atomik (UC-04).
 */
export class PembelianManager {
  #database;
  #pembelianEntity;
  #batchStokEntity;

  constructor({ database = null, pembelianEntity = null, batchStokEntity = null } = {}) {
    this.#database = database;
    this.#pembelianEntity = pembelianEntity;
    this.#batchStokEntity = batchStokEntity;
  }

  prosesPembelian(dataFaktur) {
    throw new Error('Not implemented');
  }

  ambilRiwayatFaktur() {
    throw new Error('Not implemented');
  }
}
