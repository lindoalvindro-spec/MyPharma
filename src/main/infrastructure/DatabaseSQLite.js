import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const SQLITE_MAGIC_HEADER = Buffer.from('SQLite format 3\0', 'ascii');

/**
 * <<infrastructure>> DatabaseSQLite
 * Mengelola koneksi lokal SQLite 3 (mypharma_db.sqlite), PRAGMA wajib,
 * pemeriksaan integritas (UC-01 E2), serta transaksi atomik ACID (BEGIN IMMEDIATE / COMMIT / ROLLBACK).
 */
export class DatabaseSQLite {
  #dbFilePath = 'mypharma_db.sqlite';
  #isConnected = false;
  #db = null;
  #inTransaction = false;
  #simulateWriteError = false;

  constructor(dbFilePath = 'mypharma_db.sqlite') {
    this.#dbFilePath = dbFilePath;
  }

  get dbFilePath() {
    return this.#dbFilePath;
  }

  get isConnected() {
    return this.#isConnected;
  }

  get inTransaction() {
    return this.#inTransaction;
  }

  /**
   * Hook pengujian untuk mensimulasikan kegagalan penulisan disk/DB pada UC-04 E2, UC-06 E2, UC-07 E2.
   */
  setSimulateWriteError(enabled) {
    this.#simulateWriteError = Boolean(enabled);
  }

  #assertHealthyExistingFile() {
    if (this.#dbFilePath === ':memory:') return;
    if (!fs.existsSync(this.#dbFilePath)) return;

    const stat = fs.statSync(this.#dbFilePath);
    if (stat.isDirectory()) {
      throw new Error('Gagal terhubung ke basis data lokal');
    }
    if (stat.size > 0) {
      if (stat.size < 16) {
        throw new Error('Gagal terhubung ke basis data lokal');
      }
      const fd = fs.openSync(this.#dbFilePath, 'r');
      try {
        const header = Buffer.alloc(16);
        fs.readSync(fd, header, 0, 16, 0);
        if (!header.equals(SQLITE_MAGIC_HEADER)) {
          throw new Error('Gagal terhubung ke basis data lokal');
        }
      } finally {
        fs.closeSync(fd);
      }
    }
  }

  connect() {
    if (this.#isConnected && this.#db) return this.#db;

    try {
      this.#assertHealthyExistingFile();

      if (this.#dbFilePath !== ':memory:') {
        const dir = path.dirname(this.#dbFilePath);
        if (dir && dir !== '.' && !fs.existsSync(dir)) {
          fs.mkdirSync(dir, { recursive: true });
        }
      }

      const db = new DatabaseSync(this.#dbFilePath);
      db.exec('PRAGMA foreign_keys = ON;');
      if (this.#dbFilePath !== ':memory:') {
        db.exec('PRAGMA journal_mode = WAL;');
        db.exec('PRAGMA synchronous = FULL;');
      }
      db.exec('PRAGMA busy_timeout = 5000;');

      const check = db.prepare('PRAGMA quick_check;').get();
      const checkVal = check ? Object.values(check)[0] : null;
      if (checkVal !== 'ok') {
        db.close();
        throw new Error('Gagal terhubung ke basis data lokal');
      }

      this.#db = db;
      this.#isConnected = true;
      return this.#db;
    } catch {
      this.#isConnected = false;
      this.#db = null;
      throw new Error('Gagal terhubung ke basis data lokal');
    }
  }

  #ensureConnected() {
    if (!this.#isConnected || !this.#db) {
      this.connect();
    }
    return this.#db;
  }

  beginTransaction() {
    const db = this.#ensureConnected();
    if (!this.#inTransaction) {
      db.exec('BEGIN IMMEDIATE TRANSACTION;');
      this.#inTransaction = true;
    }
  }

  commitTransaction() {
    if (this.#inTransaction && this.#db) {
      this.#db.exec('COMMIT;');
      this.#inTransaction = false;
    }
  }

  rollbackTransaction() {
    if (this.#inTransaction && this.#db) {
      try {
        this.#db.exec('ROLLBACK;');
      } finally {
        this.#inTransaction = false;
      }
    }
  }

  /**
   * Memverifikasi kesehatan koneksi & file DB lokal sebelum kueri akun (UC-01 E2).
   */
  queryVerifikasiAkun(username = null) {
    try {
      this.#assertHealthyExistingFile();
      const db = this.#ensureConnected();
      const check = db.prepare('PRAGMA quick_check;').get();
      if (!check || Object.values(check)[0] !== 'ok') {
        throw new Error('Gagal terhubung ke basis data lokal');
      }
      if (username === null) {
        return { ok: true };
      }
      return db
        .prepare('SELECT id_akun, nama_lengkap, username, hash_password, role, status FROM akun WHERE username = ? COLLATE NOCASE')
        .get(username) || null;
    } catch {
      this.#isConnected = false;
      throw new Error('Gagal terhubung ke basis data lokal');
    }
  }

  exec(sql) {
    const db = this.#ensureConnected();
    return db.exec(sql);
  }

  get(sql, ...params) {
    const db = this.#ensureConnected();
    const row = db.prepare(sql).get(...params);
    return row ? { ...row } : null;
  }

  all(sql, ...params) {
    const db = this.#ensureConnected();
    return db.prepare(sql).all(...params).map((row) => ({ ...row }));
  }

  run(sql, ...params) {
    if (this.#simulateWriteError) {
      throw new Error('Simulasi gangguan penulisan basis data lokal');
    }
    const db = this.#ensureConnected();
    return db.prepare(sql).run(...params);
  }

  close() {
    if (this.#db) {
      try {
        if (this.#inTransaction) {
          this.rollbackTransaction();
        }
        if (this.#dbFilePath !== ':memory:') {
          this.#db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
        }
      } catch {
        // Abaikan error checkpoint jika file rusak
      } finally {
        try {
          this.#db.close();
        } catch {
          // Abaikan error penutupan ganda
        }
        this.#db = null;
        this.#isConnected = false;
      }
    }
  }
}
