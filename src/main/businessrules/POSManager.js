/**
 * <<controller>> POSManager
 * Mengelola transaksi penjualan kasir, verifikasi stok non-expired, pemotongan FEFO, dan struk (UC-07).
 */
export class POSManager {
  #database;
  #produkEntity;
  #batchStokEntity;
  #transaksiEntity;
  #detailTransaksiEntity;
  #printerThermal;

  constructor({
    database = null,
    produkEntity = null,
    batchStokEntity = null,
    transaksiEntity = null,
    detailTransaksiEntity = null,
    printerThermal = null
  } = {}) {
    this.#database = database;
    this.#produkEntity = produkEntity;
    this.#batchStokEntity = batchStokEntity;
    this.#transaksiEntity = transaksiEntity;
    this.#detailTransaksiEntity = detailTransaksiEntity;
    this.#printerThermal = printerThermal;
  }

  tambahItemKeranjang(barcode) {
    throw new Error('Not implemented');
  }

  cariProdukManual(keyword) {
    throw new Error('Not implemented');
  }

  lanjutkanVerifikasiItem(idProduk) {
    throw new Error('Not implemented');
  }

  tetapkanKategoriMitraMedis(jenisPembeli, namaMitraMedis) {
    throw new Error('Not implemented');
  }

  validasiPembayaranDanHitungKembalian(nominalTunai, totalBelanja) {
    throw new Error('Not implemented');
  }

  finalisasiTransaksi(cetakStruk = true) {
    throw new Error('Not implemented');
  }
}
