PRAGMA foreign_keys = ON;

-- 1. Tabel akun (UC-01, UC-02)
CREATE TABLE IF NOT EXISTS akun (
  id_akun       TEXT PRIMARY KEY NOT NULL,
  nama_lengkap  TEXT NOT NULL,
  username      TEXT NOT NULL UNIQUE COLLATE NOCASE,
  hash_password TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('Pengelola', 'Karyawan')),
  status        TEXT NOT NULL DEFAULT 'Aktif' CHECK (status IN ('Aktif', 'Nonaktif'))
);

-- 2. Tabel produk (UC-03)
CREATE TABLE IF NOT EXISTS produk (
  id_produk      TEXT PRIMARY KEY NOT NULL,
  barcode        TEXT NOT NULL UNIQUE,
  nama_produk    TEXT NOT NULL,
  kategori       TEXT NOT NULL,
  satuan         TEXT NOT NULL,
  harga_jual     REAL NOT NULL CHECK (harga_jual > 0),
  batas_stok_min INTEGER NOT NULL DEFAULT 0 CHECK (batas_stok_min >= 0),
  status         TEXT NOT NULL DEFAULT 'Aktif' CHECK (status IN ('Aktif', 'Nonaktif'))
);

-- 3. Tabel pembelian (UC-04)
CREATE TABLE IF NOT EXISTS pembelian (
  id_pembelian      TEXT PRIMARY KEY NOT NULL,
  no_faktur         TEXT NOT NULL,
  supplier          TEXT NOT NULL,
  tanggal_pembelian TEXT NOT NULL DEFAULT (date('now', 'localtime')),
  id_operator       TEXT NOT NULL,
  UNIQUE (supplier, no_faktur),
  FOREIGN KEY (id_operator) REFERENCES akun(id_akun) ON UPDATE CASCADE ON DELETE RESTRICT
);

-- 4. Tabel batch_stok (UC-04, UC-05, UC-06, UC-07)
CREATE TABLE IF NOT EXISTS batch_stok (
  id_batch            TEXT PRIMARY KEY NOT NULL,
  id_produk           TEXT NOT NULL,
  id_pembelian        TEXT NOT NULL,
  qty_masuk           INTEGER NOT NULL CHECK (qty_masuk > 0),
  sisa_stok           INTEGER NOT NULL CHECK (sisa_stok >= 0 AND sisa_stok <= qty_masuk),
  harga_beli_satuan   REAL NOT NULL CHECK (harga_beli_satuan > 0),
  tanggal_kedaluwarsa TEXT NOT NULL,
  FOREIGN KEY (id_produk) REFERENCES produk(id_produk) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (id_pembelian) REFERENCES pembelian(id_pembelian) ON UPDATE CASCADE ON DELETE RESTRICT
);

-- 5. Tabel transaksi (UC-07, UC-08, UC-09)
CREATE TABLE IF NOT EXISTS transaksi (
  id_transaksi     TEXT PRIMARY KEY NOT NULL,
  no_transaksi     TEXT NOT NULL UNIQUE,
  id_kasir         TEXT NOT NULL,
  tgl_transaksi    TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  jenis_pembeli    TEXT NOT NULL DEFAULT 'Umum' CHECK (jenis_pembeli IN ('Umum', 'Dokter', 'Tenaga Kesehatan')),
  nama_mitra_medis TEXT NULL,
  total_belanja    REAL NOT NULL CHECK (total_belanja >= 0),
  nominal_tunai    REAL NOT NULL CHECK (nominal_tunai >= 0),
  kembalian        REAL NOT NULL CHECK (kembalian >= 0),
  status_transaksi TEXT NOT NULL DEFAULT 'Selesai' CHECK (status_transaksi IN ('Selesai', 'Batal')),
  CHECK (status_transaksi = 'Batal' OR nominal_tunai >= total_belanja),
  CHECK ((jenis_pembeli = 'Umum' AND nama_mitra_medis IS NULL) OR (jenis_pembeli <> 'Umum' AND nama_mitra_medis IS NOT NULL)),
  FOREIGN KEY (id_kasir) REFERENCES akun(id_akun) ON UPDATE CASCADE ON DELETE RESTRICT
);

-- 6. Tabel detail_transaksi (UC-07, UC-08, UC-09 — Komposisi dari transaksi)
CREATE TABLE IF NOT EXISTS detail_transaksi (
  id_detail_transaksi TEXT PRIMARY KEY NOT NULL,
  id_transaksi        TEXT NOT NULL,
  id_batch            TEXT NOT NULL,
  qty_terjual         INTEGER NOT NULL CHECK (qty_terjual > 0),
  harga_satuan        REAL NOT NULL CHECK (harga_satuan > 0),
  subtotal            REAL NOT NULL CHECK (subtotal >= 0),
  FOREIGN KEY (id_transaksi) REFERENCES transaksi(id_transaksi) ON UPDATE CASCADE ON DELETE CASCADE,
  FOREIGN KEY (id_batch) REFERENCES batch_stok(id_batch) ON UPDATE CASCADE ON DELETE RESTRICT
);

-- 7. Tabel log_penghapusan (UC-06 — Permanen / Append-Only)
CREATE TABLE IF NOT EXISTS log_penghapusan (
  id_log              TEXT PRIMARY KEY NOT NULL,
  id_batch            TEXT NOT NULL,
  id_operator         TEXT NOT NULL,
  alasan_mutasi       TEXT NOT NULL CHECK (alasan_mutasi IN ('Retur ke Supplier', 'Kedaluwarsa', 'Barang Rusak')),
  qty_pengurangan     INTEGER NOT NULL CHECK (qty_pengurangan > 0),
  catatan             TEXT NULL,
  tanggal_penghapusan TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  FOREIGN KEY (id_batch) REFERENCES batch_stok(id_batch) ON UPDATE CASCADE ON DELETE RESTRICT,
  FOREIGN KEY (id_operator) REFERENCES akun(id_akun) ON UPDATE CASCADE ON DELETE RESTRICT
);

-- Trigger Immutability: Menjamin log_penghapusan tidak dapat diubah atau dihapus (Rule UC-06)
CREATE TRIGGER IF NOT EXISTS trg_log_penghapusan_no_update
BEFORE UPDATE ON log_penghapusan
BEGIN
  SELECT RAISE(ABORT, 'Log penghapusan bersifat permanen dan tidak boleh disunting.');
END;

CREATE TRIGGER IF NOT EXISTS trg_log_penghapusan_no_delete
BEFORE DELETE ON log_penghapusan
BEGIN
  SELECT RAISE(ABORT, 'Log penghapusan bersifat permanen dan tidak boleh dihapus.');
END;

-- Indeks Performa Query (Sesuai Sequence Diagram UC-01 s.d. UC-09)
CREATE INDEX IF NOT EXISTS idx_batch_produk_fefo    ON batch_stok(id_produk, tanggal_kedaluwarsa, sisa_stok);
CREATE INDEX IF NOT EXISTS idx_batch_pembelian      ON batch_stok(id_pembelian);
CREATE INDEX IF NOT EXISTS idx_transaksi_tgl_status ON transaksi(tgl_transaksi, status_transaksi);
CREATE INDEX IF NOT EXISTS idx_transaksi_kasir      ON transaksi(id_kasir);
CREATE INDEX IF NOT EXISTS idx_detail_transaksi     ON detail_transaksi(id_transaksi);
CREATE INDEX IF NOT EXISTS idx_detail_batch         ON detail_transaksi(id_batch);
CREATE INDEX IF NOT EXISTS idx_log_batch            ON log_penghapusan(id_batch);
