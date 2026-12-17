import crypto from 'node:crypto';
import { BaseEntity } from './BaseEntity.js';

/**
 * <<entity>> LogPenghapusan
 * Merepresentasikan tabel `log_penghapusan` (permanen / append-only — dilindungi SQLite Trigger UC-06).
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
    const idLog = dataPenghapusan.idLog || `LOG-${crypto.randomInt(100000, 999999)}`;
    const catatan = dataPenghapusan.catatan ? String(dataPenghapusan.catatan).trim() : null;
    this.database.run(
      `INSERT INTO log_penghapusan (id_log, id_batch, id_operator, alasan_mutasi, qty_pengurangan, catatan)
       VALUES (?, ?, ?, ?, ?, ?)`,
      idLog,
      dataPenghapusan.idBatch,
      idOperator || dataPenghapusan.idOperator,
      dataPenghapusan.alasanMutasi,
      Number(dataPenghapusan.qtyPengurangan),
      catatan || null
    );
    return idLog;
  }

  getSemuaLogHistoris() {
    const rows = this.database.all(
      `SELECT l.id_log, l.id_batch, l.id_operator, l.alasan_mutasi, l.qty_pengurangan,
              l.catatan, l.tanggal_penghapusan,
              b.id_produk, b.tanggal_kedaluwarsa,
              pr.nama_produk, pr.satuan,
              a.nama_lengkap AS nama_operator, a.username AS username_operator
       FROM log_penghapusan l
       JOIN batch_stok b ON b.id_batch = l.id_batch
       JOIN produk pr ON pr.id_produk = b.id_produk
       JOIN akun a ON a.id_akun = l.id_operator
       ORDER BY l.tanggal_penghapusan DESC, l.id_log DESC`
    );

    return rows.map((r) => ({
      idLog: r.id_log,
      idBatch: r.id_batch,
      idProduk: r.id_produk,
      namaProduk: r.nama_produk,
      satuan: r.satuan,
      tanggalKedaluwarsa: r.tanggal_kedaluwarsa,
      idOperator: r.id_operator,
      namaOperator: r.nama_operator,
      usernameOperator: r.username_operator,
      alasanMutasi: r.alasan_mutasi,
      qtyPengurangan: Number(r.qty_pengurangan),
      catatan: r.catatan,
      tanggalPenghapusan: r.tanggal_penghapusan
    }));
  }
}
