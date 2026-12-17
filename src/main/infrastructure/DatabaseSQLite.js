/**
 * <<infrastructure>> DatabaseSQLite
 * Mengelola koneksi lokal SQLite 3 (mypharma_db.sqlite), PRAGMA, dan transaksi atomik ACID.
 */
export class DatabaseSQLite {
  #dbFilePath = 'mypharma_db.sqlite';
  #isConnected = false;

  constructor(dbFilePath = 'mypharma_db.sqlite') {
    this.#dbFilePath = dbFilePath;
  }

  get dbFilePath() {
    return this.#dbFilePath;
  }

  get isConnected() {
    return this.#isConnected;
  }

  beginTransaction() {
    throw new Error('Not implemented');
  }

  commitTransaction() {
    throw new Error('Not implemented');
  }

  rollbackTransaction() {
    throw new Error('Not implemented');
  }

  queryVerifikasiAkun() {
    throw new Error('Not implemented');
  }
}
