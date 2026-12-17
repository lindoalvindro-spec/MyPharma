import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createBackendContainer } from '../src/main/createBackendContainer.js';
import { BaseEntity } from '../src/main/artifacts/BaseEntity.js';
import { BaseDevice } from '../src/main/interfaces/device/BaseDevice.js';
import { Karyawan } from '../src/main/artifacts/Karyawan.js';
import { Pengelola } from '../src/main/artifacts/Pengelola.js';

test('OOP Pillars: abstract base classes dan inheritance Pengelola extends Karyawan', () => {
  assert.throws(() => new BaseEntity(), TypeError);
  assert.throws(() => new BaseDevice(), TypeError);

  const k = new Karyawan({ username: 'budi_kasir', namaLengkap: 'Budi' });
  const p = new Pengelola({ username: 'hendra_pengelola', namaLengkap: 'Hendra' });
  assert.equal(p instanceof Karyawan, true);
  assert.equal(k.canManageAccounts(), false);
  assert.equal(p.canManageAccounts(), true);
  assert.equal(k.getHakAksesMenu().includes('accounts'), false);
  assert.equal(p.getHakAksesMenu().includes('accounts'), true);
});

test('UC-01: Login normal Karyawan & Pengelola, Logout (A1), dan Kredensial Salah (E1)', () => {
  const c = createBackendContainer({ dbPath: ':memory:' });
  try {
    // Normal login sesuai Skenario PDF (budi_kasir / KasirPharma123)
    const loginKaryawan = c.authManager.verifikasiLogin('budi_kasir', 'KasirPharma123');
    assert.equal(loginKaryawan.ok, true);
    assert.equal(loginKaryawan.user.role, 'Karyawan');
    assert.equal(loginKaryawan.user.canManageAccounts, false);
    assert.equal(c.authManager.isAuthenticated, true);

    // A1 Logout
    c.authManager.prosesLogout();
    assert.equal(c.authManager.isAuthenticated, false);
    assert.equal(c.authManager.sesiUsernameAktif, null);

    // E1 Kredensial salah
    const wrong = c.authManager.verifikasiLogin('budi_kasir', 'SalahPass321');
    assert.equal(wrong.ok, false);
    assert.equal(wrong.message, 'Username atau password salah');
  } finally {
    c.database.close();
  }
});

test('UC-01 E2: Deteksi file mypharma_db.sqlite rusak/korup', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mypharma-corrupt-'));
  const corruptDbPath = path.join(tmpDir, 'mypharma_db.sqlite');
  fs.writeFileSync(corruptDbPath, 'NOT_A_VALID_SQLITE_FILE_CORRUPTED_DATA');

  const c = createBackendContainer({ dbPath: corruptDbPath });
  try {
    const res = c.authManager.verifikasiLogin('budi_kasir', 'KasirPharma123');
    assert.equal(res.ok, false);
    assert.equal(res.dbError, true);
    assert.equal(res.message, 'Gagal terhubung ke basis data lokal');
  } finally {
    c.database.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('UC-02: Kelola Akun (tambah, duplikasi username E1, nonaktif A1, proteksi E2)', () => {
  const c = createBackendContainer({ dbPath: ':memory:' });
  try {
    // Login sebagai Pengelola Hendra
    const login = c.authManager.verifikasiLogin('hendra_pengelola', 'AdminPharma123');
    assert.equal(login.ok, true);

    // Basic: Tambah akun Karyawan baru
    const added = c.akunManager.simpanAkunBaru({
      namaLengkap: 'Siti Baru',
      username: 'siti_baru',
      passwordAwal: 'SitiApotek2026',
      role: 'Karyawan'
    });
    assert.equal(added.ok, true);
    assert.equal(added.message, 'Akun berhasil ditambahkan');

    // E1: Duplikasi username (case-insensitive)
    const dup = c.akunManager.simpanAkunBaru({
      namaLengkap: 'Duplikat',
      username: 'BUDI_KASIR',
      passwordAwal: 'Pass123',
      role: 'Karyawan'
    });
    assert.equal(dup.ok, false);
    assert.equal(dup.message, 'Username sudah digunakan');

    // A1: Nonaktifkan akun siti_baru -> ditolak login (UC-01 Rule)
    const deact = c.akunManager.simpanPerubahanAkun({
      idAkun: added.idAkun,
      status: 'Nonaktif'
    });
    assert.equal(deact.ok, true);
    assert.equal(deact.message, 'Status akun berhasil diperbarui');

    // E2a: Tidak boleh menonaktifkan akun yang sedang login (self-login)
    const selfDeact = c.akunManager.simpanPerubahanAkun({
      username: 'hendra_pengelola',
      status: 'Nonaktif'
    });
    assert.equal(selfDeact.ok, false);
    assert.equal(selfDeact.message, 'Akun otorisasi aktif tidak dapat dinonaktifkan');

    // E2b: Nonaktifkan Pengelola lain (admin), lalu pastikan jika hanya tersisa 1 Pengelola aktif tidak bisa dinonaktifkan
    const deactAdmin = c.akunManager.simpanPerubahanAkun({ username: 'admin', status: 'Nonaktif' });
    assert.equal(deactAdmin.ok, true);
    c.authManager.prosesLogout();
    const lastManagerCheck = c.akunManager.validasiNonaktifkanAkun('hendra_pengelola');
    assert.equal(lastManagerCheck, 'Akun otorisasi aktif tidak dapat dinonaktifkan');

    // Verifikasi akun Nonaktif (siti_baru) dilarang login
    const inactiveLogin = c.authManager.verifikasiLogin('siti_baru', 'SitiApotek2026');
    assert.equal(inactiveLogin.ok, false);
    assert.equal(inactiveLogin.message, 'Username atau password salah');
  } finally {
    c.database.close();
  }
});
