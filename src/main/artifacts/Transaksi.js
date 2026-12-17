import { BaseEntity } from './BaseEntity.js';

/**
 * <<entity>> Transaksi
 * Merepresentasikan tabel `transaksi` pada mypharma_db.sqlite (UC-07, UC-08, UC-09).
 */
export class Transaksi extends BaseEntity {
  #idTransaksi;
  #noTransaksi;
  #idKasir;
  #tglTransaksi;
  #jenisPembeli;
  #namaMitraMedis;
  #totalBelanja;
  #nominalTunai;
  #kembalian;
  #statusTransaksi;

  constructor({
    database = null,
    idTransaksi = '',
    noTransaksi = '',
    idKasir = '',
    tglTransaksi = '',
    jenisPembeli = 'Umum',
    namaMitraMedis = null,
    totalBelanja = 0,
    nominalTunai = 0,
    kembalian = 0,
    statusTransaksi = 'Selesai'
  } = {}) {
    super(database);
    this.#idTransaksi = idTransaksi;
    this.#noTransaksi = noTransaksi;
    this.#idKasir = idKasir;
    this.#tglTransaksi = tglTransaksi;
    this.#jenisPembeli = jenisPembeli;
    this.#namaMitraMedis = namaMitraMedis;
    this.#totalBelanja = totalBelanja;
    this.#nominalTunai = nominalTunai;
    this.#kembalian = kembalian;
    this.#statusTransaksi = statusTransaksi;
  }

  get idTransaksi() { return this.#idTransaksi; }
  get noTransaksi() { return this.#noTransaksi; }
  get idKasir() { return this.#idKasir; }
  get tglTransaksi() { return this.#tglTransaksi; }
  get jenisPembeli() { return this.#jenisPembeli; }
  get namaMitraMedis() { return this.#namaMitraMedis; }
  get totalBelanja() { return this.#totalBelanja; }
  get nominalTunai() { return this.#nominalTunai; }
  get kembalian() { return this.#kembalian; }
  get statusTransaksi() { return this.#statusTransaksi; }

  simpanKategoriKhusus(jenis, mitra) {
    throw new Error('Not implemented');
  }

  rekamTransaksiKasir(detailTransaksi) {
    throw new Error('Not implemented');
  }

  getKuantitasTerjualSelesaiHarian(periode) {
    throw new Error('Not implemented');
  }

  getAkumulasiPenjualanSelesaiBulanan(tahun) {
    throw new Error('Not implemented');
  }

  queryPenjualanSelesai(tglMulai, tglSelesai) {
    throw new Error('Not implemented');
  }

  getDataPenjualanSelesai(jenisPeriode, periode) {
    throw new Error('Not implemented');
  }
}
