import { Karyawan } from '../artifacts/Karyawan.js';
import { Pengelola } from '../artifacts/Pengelola.js';
import { verifyPasswordScrypt } from '../infrastructure/DatabaseInitializer.js';

/**
 * <<controller>> AuthManager
 * Mengelola autentikasi login/logout offline dan sesi aktif pengguna (UC-01).
 */
export class AuthManager {
  #sesiUsernameAktif = null;
  #sesiRoleAktif = null;
  #sesiAkunAktif = null;
  #isAuthenticated = false;
  #akunEntity;
  #database;

  constructor({ database = null, akunEntity = null } = {}) {
    this.#database = database;
    this.#akunEntity = akunEntity;
  }

  get sesiUsernameAktif() { return this.#sesiUsernameAktif; }
  get sesiRoleAktif() { return this.#sesiRoleAktif; }
  get sesiAkunAktif() { return this.#sesiAkunAktif; }
  get isAuthenticated() { return this.#isAuthenticated; }

  verifikasiLogin(username, password) {
    const cleanUser = String(username || '').trim();
    const rawPass = String(password || '');

    // UC-01 E2: Verifikasi kesehatan koneksi & file DB lokal terlebih dahulu
    try {
      this.#database.queryVerifikasiAkun();
    } catch {
      return {
        ok: false,
        dbError: true,
        message: 'Gagal terhubung ke basis data lokal'
      };
    }

    if (!cleanUser || !rawPass) {
      return {
        ok: false,
        dbError: false,
        message: 'Username atau password salah'
      };
    }

    let dataAkun;
    try {
      dataAkun = this.#akunEntity.getDataAkunByUsername(cleanUser);
    } catch {
      return {
        ok: false,
        dbError: true,
        message: 'Gagal terhubung ke basis data lokal'
      };
    }

    if (!this.validasiAkunDanHash(dataAkun, rawPass)) {
      return {
        ok: false,
        dbError: false,
        message: 'Username atau password salah'
      };
    }

    const actor =
      dataAkun.role === 'Pengelola'
        ? new Pengelola({ database: this.#database, ...dataAkun })
        : new Karyawan({ database: this.#database, ...dataAkun });

    this.catatSesiAktif(dataAkun.username, dataAkun.role, {
      idAkun: dataAkun.idAkun,
      namaLengkap: dataAkun.namaLengkap,
      username: dataAkun.username,
      role: dataAkun.role,
      status: dataAkun.status,
      canManageAccounts: actor.canManageAccounts(),
      accessibleMenus: actor.getHakAksesMenu()
    });

    return {
      ok: true,
      dbError: false,
      user: this.#sesiAkunAktif
    };
  }

  /**
   * UC-01 Rule: Hanya akun berstatus 'Aktif' dengan hash kata sandi cocok yang diizinkan login.
   */
  validasiAkunDanHash(dataAkun, password) {
    if (!dataAkun) return false;
    if (dataAkun.status !== 'Aktif') return false;
    return verifyPasswordScrypt(password, dataAkun.hashPassword);
  }

  catatSesiAktif(username, role, akunDetail = null) {
    this.#sesiUsernameAktif = username;
    this.#sesiRoleAktif = role;
    this.#sesiAkunAktif = akunDetail || { username, role };
    this.#isAuthenticated = true;
  }

  prosesLogout() {
    this.tutupSesiDanHapusDataAutentikasiSementara();
    return { ok: true };
  }

  tutupSesiDanHapusDataAutentikasiSementara() {
    this.#sesiUsernameAktif = null;
    this.#sesiRoleAktif = null;
    this.#sesiAkunAktif = null;
    this.#isAuthenticated = false;
  }

  cekSesiAkunSedangLogin(username) {
    if (!this.#isAuthenticated || !this.#sesiUsernameAktif) return false;
    return this.#sesiUsernameAktif.toLowerCase() === String(username || '').trim().toLowerCase();
  }
}
