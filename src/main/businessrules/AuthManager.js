/**
 * <<controller>> AuthManager
 * Mengelola autentikasi login/logout offline dan sesi aktif pengguna (UC-01).
 */
export class AuthManager {
  #sesiUsernameAktif = null;
  #sesiRoleAktif = null;
  #isAuthenticated = false;
  #akunEntity;
  #database;

  constructor({ database = null, akunEntity = null } = {}) {
    this.#database = database;
    this.#akunEntity = akunEntity;
  }

  get sesiUsernameAktif() { return this.#sesiUsernameAktif; }
  get sesiRoleAktif() { return this.#sesiRoleAktif; }
  get isAuthenticated() { return this.#isAuthenticated; }

  verifikasiLogin(username, password) {
    throw new Error('Not implemented');
  }

  validasiAkunDanHash(dataAkun, password) {
    throw new Error('Not implemented');
  }

  catatSesiAktif(username, role) {
    throw new Error('Not implemented');
  }

  prosesLogout() {
    throw new Error('Not implemented');
  }

  tutupSesiDanHapusDataAutentikasiSementara() {
    throw new Error('Not implemented');
  }

  cekSesiAkunSedangLogin(username) {
    throw new Error('Not implemented');
  }
}
