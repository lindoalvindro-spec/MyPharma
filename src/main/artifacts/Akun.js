import crypto from 'node:crypto';
import { BaseEntity } from './BaseEntity.js';

/**
 * <<entity>> Akun
 * Merepresentasikan tabel `akun` pada mypharma_db.sqlite (UC-01, UC-02).
 */
export class Akun extends BaseEntity {
  #idAkun;
  #namaLengkap;
  #username;
  #hashPassword;
  #role;
  #status;

  constructor({
    database = null,
    idAkun = '',
    namaLengkap = '',
    username = '',
    hashPassword = '',
    role = 'Karyawan',
    status = 'Aktif'
  } = {}) {
    super(database);
    this.#idAkun = idAkun;
    this.#namaLengkap = namaLengkap;
    this.#username = username;
    this.#hashPassword = hashPassword;
    this.#role = role;
    this.#status = status;
  }

  get idAkun() { return this.#idAkun; }
  get namaLengkap() { return this.#namaLengkap; }
  get username() { return this.#username; }
  get hashPassword() { return this.#hashPassword; }
  get role() { return this.#role; }
  get status() { return this.#status; }

  toJSON() {
    return {
      idAkun: this.#idAkun,
      namaLengkap: this.#namaLengkap,
      username: this.#username,
      role: this.#role,
      status: this.#status
    };
  }

  #mapRow(row) {
    if (!row) return null;
    return {
      idAkun: row.id_akun,
      namaLengkap: row.nama_lengkap,
      username: row.username,
      hashPassword: row.hash_password,
      role: row.role,
      status: row.status,
      hasHistory: Boolean(row.has_history)
    };
  }

  getDataAkunByUsername(username) {
    const row = this.database.get(
      `SELECT id_akun, nama_lengkap, username, hash_password, role, status
       FROM akun
       WHERE username = ? COLLATE NOCASE`,
      String(username || '').trim()
    );
    return this.#mapRow(row);
  }

  getDataAkunById(idAkun) {
    const row = this.database.get(
      `SELECT id_akun, nama_lengkap, username, hash_password, role, status
       FROM akun
       WHERE id_akun = ?`,
      idAkun
    );
    return this.#mapRow(row);
  }

  getSemuaAkun() {
    const rows = this.database.all(
      `SELECT a.id_akun, a.nama_lengkap, a.username, a.hash_password, a.role, a.status,
              (EXISTS(SELECT 1 FROM pembelian p WHERE p.id_operator = a.id_akun)
               OR EXISTS(SELECT 1 FROM transaksi t WHERE t.id_kasir = a.id_akun)
               OR EXISTS(SELECT 1 FROM log_penghapusan l WHERE l.id_operator = a.id_akun)) AS has_history
       FROM akun a
       ORDER BY CASE a.role WHEN 'Pengelola' THEN 0 ELSE 1 END, a.nama_lengkap ASC`
    );
    return rows.map((row) => this.#mapRow(row));
  }

  /**
   * Mengembalikan true apabila username SUDAH terdaftar (duplikat, case-insensitive).
   */
  cekUsername(username, excludeIdAkun = null) {
    const clean = String(username || '').trim();
    const row = excludeIdAkun
      ? this.database.get(
          'SELECT id_akun FROM akun WHERE username = ? COLLATE NOCASE AND id_akun <> ?',
          clean,
          excludeIdAkun
        )
      : this.database.get(
          'SELECT id_akun FROM akun WHERE username = ? COLLATE NOCASE',
          clean
        );
    return Boolean(row);
  }

  insertAkunBaru(dataAkun, status = 'Aktif') {
    const idAkun = dataAkun.idAkun || `AKN-${crypto.randomInt(100000, 999999)}`;
    this.database.run(
      `INSERT INTO akun (id_akun, nama_lengkap, username, hash_password, role, status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      idAkun,
      String(dataAkun.namaLengkap).trim(),
      String(dataAkun.username).trim(),
      dataAkun.hashPassword,
      dataAkun.role,
      status
    );
    return idAkun;
  }

  updateDataAkun(dataBaru) {
    const existing = dataBaru.idAkun
      ? this.getDataAkunById(dataBaru.idAkun)
      : this.getDataAkunByUsername(dataBaru.username);
    if (!existing) return false;

    const namaLengkap = dataBaru.namaLengkap !== undefined ? String(dataBaru.namaLengkap).trim() : existing.namaLengkap;
    const username = dataBaru.username !== undefined ? String(dataBaru.username).trim() : existing.username;
    const role = dataBaru.role !== undefined ? dataBaru.role : existing.role;
    const status = dataBaru.status !== undefined ? dataBaru.status : existing.status;
    const hashPassword = dataBaru.hashPassword ? dataBaru.hashPassword : existing.hashPassword;

    const result = this.database.run(
      `UPDATE akun
       SET nama_lengkap = ?, username = ?, hash_password = ?, role = ?, status = ?
       WHERE id_akun = ?`,
      namaLengkap,
      username,
      hashPassword,
      role,
      status,
      existing.idAkun
    );
    return result.changes > 0;
  }

  cekJumlahPengelolaAktif() {
    const row = this.database.get(
      `SELECT COUNT(*) AS total
       FROM akun
       WHERE role = 'Pengelola' AND status = 'Aktif'`
    );
    return row ? Number(row.total) : 0;
  }
}
