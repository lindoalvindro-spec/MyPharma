import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Helper hashing password offline menggunakan Node.js crypto.scryptSync (salted hash).
 */
export function hashPasswordScrypt(plainPassword, saltHex = null) {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(plainPassword), salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPasswordScrypt(plainPassword, storedHash) {
  if (!storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, originalHex] = parts;
  const derivedBuf = crypto.scryptSync(String(plainPassword), salt, 64);
  const originalBuf = Buffer.from(originalHex, 'hex');
  if (derivedBuf.length !== originalBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, originalBuf);
}

function localISODate(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function localISODateTime(offsetDays = 0, hour = 10, minute = 15) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${localISODate(offsetDays)} ${pad(hour)}:${pad(minute)}:00`;
}

function compactDate(iso) {
  const [y, m, d] = iso.split('-');
  return `${d}${m}${y.slice(-2)}`;
}

/**
 * Auto-bootstrap DDL (schema.sql) dan seed awal offline saat first-run.
 */
export class DatabaseInitializer {
  #database;
  #schemaPath;

  constructor(database, schemaPath = null) {
    this.#database = database;
    this.#schemaPath = schemaPath;
  }

  #resolveSchemaPath() {
    if (this.#schemaPath) return this.#schemaPath;
    const candidates = [
      process.resourcesPath ? path.join(process.resourcesPath, 'db', 'schema.sql') : null,
      path.join(process.cwd(), 'resources', 'db', 'schema.sql')
    ].filter(Boolean);

    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) return candidate;
    }
    throw new Error('Berkas schema.sql tidak ditemukan.');
  }

  initializeSchema() {
    const schemaFile = this.#resolveSchemaPath();
    const ddl = fs.readFileSync(schemaFile, 'utf8');
    this.#database.connect();
    this.#database.exec(ddl);
    return true;
  }

  seedInitialData() {
    const existing = this.#database.get('SELECT COUNT(*) AS total FROM akun');
    if (existing && existing.total > 0) {
      return false;
    }

    this.#database.beginTransaction();
    try {
      // 1. Akun default: mencakup akun quick-login Figma (admin/karyawan) & akun skenario PDF (hendra_pengelola/budi_kasir)
      const akunSeed = [
        ['AKN-001', 'Andi Ramadhan', 'admin', hashPasswordScrypt('123456'), 'Pengelola', 'Aktif'],
        ['AKN-002', 'Hendra', 'hendra_pengelola', hashPasswordScrypt('AdminPharma123'), 'Pengelola', 'Aktif'],
        ['AKN-003', 'Siti Aminah', 'karyawan', hashPasswordScrypt('123456'), 'Karyawan', 'Aktif'],
        ['AKN-004', 'Budi Santoso', 'budi_kasir', hashPasswordScrypt('KasirPharma123'), 'Karyawan', 'Aktif']
      ];
      for (const row of akunSeed) {
        this.#database.run(
          'INSERT INTO akun (id_akun, nama_lengkap, username, hash_password, role, status) VALUES (?, ?, ?, ?, ?, ?)',
          ...row
        );
      }

      // 2. Master Produk (selaras dengan Figma & Skenario PDF)
      const produkSeed = [
        ['PRD-583921', '899100210101', 'Paracetamol 500mg', 'Analgesik', 'Strip', 6000, 20, 'Aktif'],
        ['PRD-729415', '899100210102', 'Amoxicillin 500mg', 'Antibiotik', 'Strip', 8000, 10, 'Aktif'],
        ['PRD-416837', '899100210103', 'Vitamin C 1000mg', 'Vitamin', 'Botol', 12000, 10, 'Aktif'],
        ['PRD-905271', '899100210104', 'BatukSirup 60ml', 'Batuk & Flu', 'Botol', 15000, 8, 'Aktif'],
        ['PRD-638204', '899100210105', 'Cefadroxil 500mg', 'Antibiotik', 'Strip', 10000, 20, 'Aktif'],
        ['PRD-274690', '899100210106', 'Ibuprofen 400mg', 'Analgesik', 'Strip', 7000, 15, 'Aktif'],
        ['PRD-351782', '899100210107', 'Cetirizine 10mg', 'Antihistamin', 'Strip', 5000, 10, 'Aktif'],
        ['PRD-847263', '899100210108', 'Omeprazole 20mg', 'Lambung', 'Strip', 9000, 12, 'Aktif'],
        ['PRD-190534', '899100210109', 'Antasida Doen', 'Lambung', 'Strip', 4500, 10, 'Aktif'],
        ['PRD-624819', '899100210110', 'Oralit', 'Elektrolit', 'Sachet', 2500, 15, 'Aktif'],
        ['PRD-472951', '899100210111', 'Betadine 30ml', 'Antiseptik', 'Botol', 16500, 8, 'Aktif'],
        ['PRD-763408', '899100210112', 'Zinc 20mg', 'Suplemen', 'Strip', 5500, 10, 'Aktif'],
        ['PRD-218675', '899100210113', 'Dextromethorphan 15mg', 'Batuk & Flu', 'Strip', 7500, 10, 'Aktif'],
        ['PRD-596142', '899100210114', 'Amlodipine 5mg', 'Hipertensi', 'Strip', 6000, 10, 'Aktif']
      ];
      for (const row of produkSeed) {
        this.#database.run(
          'INSERT INTO produk (id_produk, barcode, nama_produk, kategori, satuan, harga_jual, batas_stok_min, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          ...row
        );
      }

      // 3. Faktur Pembelian Awal (setiap batch wajib terikat faktur supplier sah — Rule UC-04)
      const pembelianSeed = [
        ['PMB-902375', `INV-MJ-${compactDate(localISODate(-3))}-001`, 'PT Medika Jaya', localISODate(-3), 'AKN-001'],
        ['PMB-418206', `INV-SF-${compactDate(localISODate(-8))}-001`, 'Sumber Farma', localISODate(-8), 'AKN-003'],
        ['PMB-735914', `INV-KS-${compactDate(localISODate(-14))}-001`, 'Kimia Sehat', localISODate(-14), 'AKN-004']
      ];
      for (const row of pembelianSeed) {
        this.#database.run(
          'INSERT INTO pembelian (id_pembelian, no_faktur, supplier, tanggal_pembelian, id_operator) VALUES (?, ?, ?, ?, ?)',
          ...row
        );
      }

      // 4. Batch Stok (mencakup 4 kondisi UC-05: Aman, Stok Menipis, Hampir Kedaluwarsa <= 90 hari, Kedaluwarsa)
      const batchSeed = [
        ['BATCH-384521', 'PRD-583921', 'PMB-902375', 25, 20, 3500, localISODate(540)],
        ['BATCH-672190', 'PRD-583921', 'PMB-902375', 24, 22, 3500, localISODate(900)],
        ['BATCH-915274', 'PRD-729415', 'PMB-902375', 25, 18, 5200, localISODate(420)],
        ['BATCH-246803', 'PRD-416837', 'PMB-418206', 28, 24, 8000, localISODate(45)],   // Hampir Kedaluwarsa
        ['BATCH-730418', 'PRD-905271', 'PMB-418206', 12, 10, 9500, localISODate(-30)],  // Kedaluwarsa
        ['BATCH-561927', 'PRD-638204', 'PMB-418206', 40, 36, 7200, localISODate(780)],  // Aman
        ['BATCH-829346', 'PRD-274690', 'PMB-418206', 12, 5, 4300, localISODate(240)],   // Stok Menipis (<=15)
        ['BATCH-304817', 'PRD-351782', 'PMB-735914', 30, 28, 2800, localISODate(620)],
        ['BATCH-715029', 'PRD-847263', 'PMB-735914', 35, 32, 5500, localISODate(510)],
        ['BATCH-428163', 'PRD-190534', 'PMB-735914', 12, 9, 2500, localISODate(365)],   // Stok Menipis (<=10)
        ['BATCH-892574', 'PRD-624819', 'PMB-735914', 50, 45, 1200, localISODate(700)],
        ['BATCH-167430', 'PRD-472951', 'PMB-735914', 20, 16, 11000, localISODate(580)],
        ['BATCH-536208', 'PRD-763408', 'PMB-735914', 25, 21, 3000, localISODate(430)],
        ['BATCH-640951', 'PRD-218675', 'PMB-735914', 10, 7, 4200, localISODate(70)],    // Hampir Kedaluwarsa & Menipis
        ['BATCH-981346', 'PRD-596142', 'PMB-735914', 30, 26, 3200, localISODate(490)]
      ];
      for (const row of batchSeed) {
        this.#database.run(
          'INSERT INTO batch_stok (id_batch, id_produk, id_pembelian, qty_masuk, sisa_stok, harga_beli_satuan, tanggal_kedaluwarsa) VALUES (?, ?, ?, ?, ?, ?, ?)',
          ...row
        );
      }

      // 5. Riwayat Transaksi Penjualan Sampel (untuk Dashboard, Grafik UC-08, & Laporan UC-09)
      const trxSeed = [
        ['TRX-SEED-001', `TRX-${compactDate(localISODate(0))}-001`, 'AKN-003', localISODateTime(0, 9, 15), 'Umum', null, 30000, 50000, 20000, 'Selesai'],
        ['TRX-SEED-002', `TRX-${compactDate(localISODate(0))}-002`, 'AKN-004', localISODateTime(0, 11, 30), 'Dokter', 'dr. Ahmad Sp.PD', 44000, 50000, 6000, 'Selesai'],
        ['TRX-SEED-003', `TRX-${compactDate(localISODate(-1))}-001`, 'AKN-001', localISODateTime(-1, 14, 10), 'Umum', null, 34000, 40000, 6000, 'Selesai'],
        ['TRX-SEED-004', `TRX-${compactDate(localISODate(-2))}-001`, 'AKN-003', localISODateTime(-2, 10, 45), 'Tenaga Kesehatan', 'Ns. Rina Kartika', 28000, 30000, 2000, 'Selesai'],
        ['TRX-SEED-005', `TRX-${compactDate(localISODate(-5))}-001`, 'AKN-004', localISODateTime(-5, 16, 20), 'Umum', null, 20000, 20000, 0, 'Selesai']
      ];
      for (const row of trxSeed) {
        this.#database.run(
          'INSERT INTO transaksi (id_transaksi, no_transaksi, id_kasir, tgl_transaksi, jenis_pembeli, nama_mitra_medis, total_belanja, nominal_tunai, kembalian, status_transaksi) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          ...row
        );
      }

      const detailSeed = [
        ['DTL-SEED-001', 'TRX-SEED-001', 'BATCH-384521', 3, 6000, 18000],
        ['DTL-SEED-002', 'TRX-SEED-001', 'BATCH-246803', 1, 12000, 12000],
        ['DTL-SEED-003', 'TRX-SEED-002', 'BATCH-915274', 3, 8000, 24000],
        ['DTL-SEED-004', 'TRX-SEED-002', 'BATCH-561927', 2, 10000, 20000],
        ['DTL-SEED-005', 'TRX-SEED-003', 'BATCH-384521', 2, 6000, 12000],
        ['DTL-SEED-006', 'TRX-SEED-003', 'BATCH-829346', 2, 7000, 14000],
        ['DTL-SEED-007', 'TRX-SEED-003', 'BATCH-915274', 1, 8000, 8000],
        ['DTL-SEED-008', 'TRX-SEED-004', 'BATCH-829346', 4, 7000, 28000],
        ['DTL-SEED-009', 'TRX-SEED-005', 'BATCH-561927', 2, 10000, 20000]
      ];
      for (const row of detailSeed) {
        this.#database.run(
          'INSERT INTO detail_transaksi (id_detail_transaksi, id_transaksi, id_batch, qty_terjual, harga_satuan, subtotal) VALUES (?, ?, ?, ?, ?, ?)',
          ...row
        );
      }

      // 6. Log Penghapusan Permanen Awal (UC-06)
      const logSeed = [
        ['LOG-482103', 'BATCH-730418', 'AKN-003', 'Kedaluwarsa', 2, 'Masa simpan terlewati', localISODateTime(-2, 15, 0)],
        ['LOG-593214', 'BATCH-246803', 'AKN-001', 'Barang Rusak', 1, 'Segel botol rusak', localISODateTime(-6, 13, 30)],
        ['LOG-704325', 'BATCH-915274', 'AKN-004', 'Retur ke Supplier', 3, 'Kemasan penyok saat diterima', localISODateTime(-10, 11, 20)]
      ];
      for (const row of logSeed) {
        this.#database.run(
          'INSERT INTO log_penghapusan (id_log, id_batch, id_operator, alasan_mutasi, qty_pengurangan, catatan, tanggal_penghapusan) VALUES (?, ?, ?, ?, ?, ?, ?)',
          ...row
        );
      }

      this.#database.commitTransaction();
      return true;
    } catch (error) {
      this.#database.rollbackTransaction();
      throw error;
    }
  }
}
