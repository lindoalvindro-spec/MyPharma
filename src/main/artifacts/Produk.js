import { BaseEntity } from './BaseEntity.js';

/**
 * <<entity>> Produk
 * Merepresentasikan tabel `produk` pada mypharma_db.sqlite (UC-03).
 */
export class Produk extends BaseEntity {
  #idProduk;
  #barcode;
  #namaProduk;
  #kategori;
  #satuan;
  #hargaJual;
  #batasStokMin;
  #status;

  constructor({
    database = null,
    idProduk = '',
    barcode = '',
    namaProduk = '',
    kategori = '',
    satuan = '',
    hargaJual = 0,
    batasStokMin = 0,
    status = 'Aktif'
  } = {}) {
    super(database);
    this.#idProduk = idProduk;
    this.#barcode = barcode;
    this.#namaProduk = namaProduk;
    this.#kategori = kategori;
    this.#satuan = satuan;
    this.#hargaJual = hargaJual;
    this.#batasStokMin = batasStokMin;
    this.#status = status;
  }

  get idProduk() { return this.#idProduk; }
  get barcode() { return this.#barcode; }
  get namaProduk() { return this.#namaProduk; }
  get kategori() { return this.#kategori; }
  get satuan() { return this.#satuan; }
  get hargaJual() { return this.#hargaJual; }
  get batasStokMin() { return this.#batasStokMin; }
  get status() { return this.#status; }

  getSemuaProduk() {
    throw new Error('Not implemented');
  }

  cekKeunikanBarcode(barcode) {
    throw new Error('Not implemented');
  }

  insertProduk(dataProduk, stok, status) {
    throw new Error('Not implemented');
  }

  updateDataProduk(idProduk, dataBaru) {
    throw new Error('Not implemented');
  }

  cekStokDanRiwayatTransaksi(idProduk) {
    throw new Error('Not implemented');
  }

  saringDataProduk(keyword) {
    throw new Error('Not implemented');
  }
}
