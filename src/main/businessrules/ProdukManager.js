/**
 * <<controller>> ProdukManager
 * Mengelola katalog master produk obat & alat kesehatan (UC-03).
 */
export class ProdukManager {
  #produkEntity;

  constructor({ produkEntity = null } = {}) {
    this.#produkEntity = produkEntity;
  }

  ambilDaftarKatalog() {
    throw new Error('Not implemented');
  }

  simpanProdukBaru(dataProduk) {
    throw new Error('Not implemented');
  }

  validasiHargaJualPositif(hargaJual) {
    throw new Error('Not implemented');
  }

  perbaruiProduk(idProduk, dataBaru) {
    throw new Error('Not implemented');
  }

  hapusProduk(idProduk) {
    throw new Error('Not implemented');
  }
}
