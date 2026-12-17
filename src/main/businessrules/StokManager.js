/**
 * <<controller>> StokManager
 * Mengelola pemantauan stok & masa kedaluwarsa (UC-05) serta penghapusan stok permanen (UC-06).
 */
export class StokManager {
  #ambangHariExpired = 90;
  #database;
  #batchStokEntity;
  #logPenghapusanEntity;

  constructor({
    ambangHariExpired = 90,
    database = null,
    batchStokEntity = null,
    logPenghapusanEntity = null
  } = {}) {
    this.#ambangHariExpired = ambangHariExpired;
    this.#database = database;
    this.#batchStokEntity = batchStokEntity;
    this.#logPenghapusanEntity = logPenghapusanEntity;
  }

  get ambangHariExpired() {
    return this.#ambangHariExpired;
  }

  cekKondisiPersediaan() {
    throw new Error('Not implemented');
  }

  kalkulasiMasaSimpanDanBatasMinimum(tglSistem, ambangHari = this.#ambangHariExpired) {
    throw new Error('Not implemented');
  }

  deteksiStokKritisOtomatis() {
    throw new Error('Not implemented');
  }

  prosesHapusStok(dataPenghapusan) {
    throw new Error('Not implemented');
  }

  validasiKuantitasBatch(qty, sisaStok) {
    throw new Error('Not implemented');
  }

  ambilRiwayatPenghapusan() {
    throw new Error('Not implemented');
  }
}
