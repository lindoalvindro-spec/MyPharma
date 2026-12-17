import crypto from 'node:crypto';
import { BaseEntity } from './BaseEntity.js';

const VALID_BUYER_TYPES = new Set(['Umum', 'Dokter', 'Tenaga Kesehatan']);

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

  generateNomorTransaksi() {
    const todayRow = this.database.get("SELECT date('now', 'localtime') AS today");
    const [y, m, d] = todayRow.today.split('-');
    const prefix = `TRX-${d}${m}${y.slice(-2)}-`;
    const rows = this.database.all(
      'SELECT no_transaksi FROM transaksi WHERE no_transaksi LIKE ?',
      `${prefix}%`
    );
    let maxSeq = 0;
    for (const r of rows) {
      const match = String(r.no_transaksi).match(/-(\d+)$/);
      if (match) maxSeq = Math.max(maxSeq, Number(match[1]));
    }
    return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
  }

  simpanKategoriKhusus(jenis, mitra) {
    if (!VALID_BUYER_TYPES.has(jenis)) return false;
    if (jenis === 'Umum') return true;
    return Boolean(String(mitra || '').trim());
  }

  rekamTransaksiKasir(detailTransaksi) {
    const idTransaksi = detailTransaksi.idTransaksi || `TRX-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const noTransaksi = detailTransaksi.noTransaksi || this.generateNomorTransaksi();
    const jenisPembeli = detailTransaksi.jenisPembeli || 'Umum';
    const namaMitraMedis = jenisPembeli === 'Umum' ? null : String(detailTransaksi.namaMitraMedis || '').trim();
    const statusTransaksi = detailTransaksi.statusTransaksi || 'Selesai';

    if (detailTransaksi.tglTransaksi) {
      this.database.run(
        `INSERT INTO transaksi
          (id_transaksi, no_transaksi, id_kasir, tgl_transaksi, jenis_pembeli, nama_mitra_medis,
           total_belanja, nominal_tunai, kembalian, status_transaksi)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        idTransaksi,
        noTransaksi,
        detailTransaksi.idKasir,
        detailTransaksi.tglTransaksi,
        jenisPembeli,
        namaMitraMedis,
        Number(detailTransaksi.totalBelanja),
        Number(detailTransaksi.nominalTunai),
        Number(detailTransaksi.kembalian),
        statusTransaksi
      );
    } else {
      this.database.run(
        `INSERT INTO transaksi
          (id_transaksi, no_transaksi, id_kasir, jenis_pembeli, nama_mitra_medis,
           total_belanja, nominal_tunai, kembalian, status_transaksi)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        idTransaksi,
        noTransaksi,
        detailTransaksi.idKasir,
        jenisPembeli,
        namaMitraMedis,
        Number(detailTransaksi.totalBelanja),
        Number(detailTransaksi.nominalTunai),
        Number(detailTransaksi.kembalian),
        statusTransaksi
      );
    }

    const saved = this.database.get(
      'SELECT id_transaksi, no_transaksi, tgl_transaksi FROM transaksi WHERE id_transaksi = ?',
      idTransaksi
    );
    return {
      idTransaksi: saved.id_transaksi,
      noTransaksi: saved.no_transaksi,
      tglTransaksi: saved.tgl_transaksi
    };
  }

  /**
   * UC-08 Basic: Akumulasi KUANTITAS UNIT terjual per hari pada bulan berjalan (YYYY-MM)
   * hanya untuk transaksi berstatus 'Selesai'.
   */
  getKuantitasTerjualSelesaiHarian(periode = null) {
    const targetMonth = periode || this.database.get("SELECT strftime('%Y-%m', 'now', 'localtime') AS ym").ym;
    const rows = this.database.all(
      `SELECT substr(t.tgl_transaksi, 1, 10) AS tanggal,
              COALESCE(SUM(dt.qty_terjual), 0) AS total_unit,
              COUNT(DISTINCT t.id_transaksi) AS jumlah_transaksi,
              COALESCE(SUM(dt.subtotal), 0) AS total_omzet
       FROM transaksi t
       JOIN detail_transaksi dt ON dt.id_transaksi = t.id_transaksi
       WHERE t.status_transaksi = 'Selesai'
         AND substr(t.tgl_transaksi, 1, 7) = ?
       GROUP BY substr(t.tgl_transaksi, 1, 10)
       ORDER BY tanggal ASC`,
      targetMonth
    );
    return rows.map((r) => ({
      label: r.tanggal,
      qty: Number(r.total_unit),
      transactions: Number(r.jumlah_transaksi),
      omzet: Number(r.total_omzet)
    }));
  }

  /**
   * UC-08 A1: Akumulasi KUANTITAS UNIT terjual per bulan pada tahun kalender tertentu (YYYY)
   * hanya untuk transaksi berstatus 'Selesai'.
   */
  getAkumulasiPenjualanSelesaiBulanan(tahun = null) {
    const targetYear = String(tahun || this.database.get("SELECT strftime('%Y', 'now', 'localtime') AS y").y);
    const rows = this.database.all(
      `SELECT substr(t.tgl_transaksi, 1, 7) AS bulan,
              COALESCE(SUM(dt.qty_terjual), 0) AS total_unit,
              COUNT(DISTINCT t.id_transaksi) AS jumlah_transaksi,
              COALESCE(SUM(dt.subtotal), 0) AS total_omzet
       FROM transaksi t
       JOIN detail_transaksi dt ON dt.id_transaksi = t.id_transaksi
       WHERE t.status_transaksi = 'Selesai'
         AND substr(t.tgl_transaksi, 1, 4) = ?
       GROUP BY substr(t.tgl_transaksi, 1, 7)
       ORDER BY bulan ASC`,
      targetYear
    );
    return rows.map((r) => ({
      label: r.bulan,
      qty: Number(r.total_unit),
      transactions: Number(r.jumlah_transaksi),
      omzet: Number(r.total_omzet)
    }));
  }

  #hydrateTransactions(headers) {
    if (!headers.length) return [];
    const ids = headers.map((h) => h.id_transaksi);
    const placeholders = ids.map(() => '?').join(',');
    const details = this.database.all(
      `SELECT dt.id_detail_transaksi, dt.id_transaksi, dt.id_batch, dt.qty_terjual,
              dt.harga_satuan, dt.subtotal,
              b.id_produk, b.tanggal_kedaluwarsa,
              pr.nama_produk, pr.satuan, pr.barcode
       FROM detail_transaksi dt
       JOIN batch_stok b ON b.id_batch = dt.id_batch
       JOIN produk pr ON pr.id_produk = b.id_produk
       WHERE dt.id_transaksi IN (${placeholders})
       ORDER BY dt.id_detail_transaksi ASC`,
      ...ids
    );

    const byTrx = new Map();
    for (const d of details) {
      if (!byTrx.has(d.id_transaksi)) byTrx.set(d.id_transaksi, []);
      byTrx.get(d.id_transaksi).push({
        idDetailTransaksi: d.id_detail_transaksi,
        idTransaksi: d.id_transaksi,
        idBatch: d.id_batch,
        idProduk: d.id_produk,
        namaProduk: d.nama_produk,
        satuan: d.satuan,
        barcode: d.barcode,
        tanggalKedaluwarsa: d.tanggal_kedaluwarsa,
        qtyTerjual: Number(d.qty_terjual),
        hargaSatuan: Number(d.harga_satuan),
        subtotal: Number(d.subtotal)
      });
    }

    return headers.map((h) => {
      const items = byTrx.get(h.id_transaksi) || [];
      const totalQty = items.reduce((sum, item) => sum + item.qtyTerjual, 0);
      return {
        idTransaksi: h.id_transaksi,
        noTransaksi: h.no_transaksi,
        idKasir: h.id_kasir,
        namaKasir: h.nama_kasir,
        usernameKasir: h.username_kasir,
        tglTransaksi: h.tgl_transaksi,
        jenisPembeli: h.jenis_pembeli,
        namaMitraMedis: h.nama_mitra_medis,
        totalBelanja: Number(h.total_belanja),
        nominalTunai: Number(h.nominal_tunai),
        kembalian: Number(h.kembalian),
        statusTransaksi: h.status_transaksi,
        totalQty,
        items
      };
    });
  }

  queryPenjualanSelesai(tglMulai, tglSelesai) {
    const headers = this.database.all(
      `SELECT t.*, a.nama_lengkap AS nama_kasir, a.username AS username_kasir
       FROM transaksi t
       JOIN akun a ON a.id_akun = t.id_kasir
       WHERE t.status_transaksi = 'Selesai'
         AND substr(t.tgl_transaksi, 1, 10) >= ?
         AND substr(t.tgl_transaksi, 1, 10) <= ?
       ORDER BY t.tgl_transaksi DESC`,
      tglMulai,
      tglSelesai
    );
    return this.#hydrateTransactions(headers);
  }

  getDataPenjualanSelesai(jenisPeriode, periode) {
    let headers;
    if (jenisPeriode === 'Harian') {
      headers = this.database.all(
        `SELECT t.*, a.nama_lengkap AS nama_kasir, a.username AS username_kasir
         FROM transaksi t
         JOIN akun a ON a.id_akun = t.id_kasir
         WHERE t.status_transaksi = 'Selesai'
           AND substr(t.tgl_transaksi, 1, 10) = ?
         ORDER BY t.tgl_transaksi DESC`,
        periode
      );
    } else if (jenisPeriode === 'Bulanan') {
      headers = this.database.all(
        `SELECT t.*, a.nama_lengkap AS nama_kasir, a.username AS username_kasir
         FROM transaksi t
         JOIN akun a ON a.id_akun = t.id_kasir
         WHERE t.status_transaksi = 'Selesai'
           AND substr(t.tgl_transaksi, 1, 7) = ?
         ORDER BY t.tgl_transaksi DESC`,
        periode
      );
    } else {
      headers = this.database.all(
        `SELECT t.*, a.nama_lengkap AS nama_kasir, a.username AS username_kasir
         FROM transaksi t
         JOIN akun a ON a.id_akun = t.id_kasir
         WHERE t.status_transaksi = 'Selesai'
         ORDER BY t.tgl_transaksi DESC`
      );
    }
    return this.#hydrateTransactions(headers);
  }
}
