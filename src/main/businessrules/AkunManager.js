/**
 * <<controller>> AkunManager
 * Mengelola pendaftaran, pembaruan, dan penonaktifan akun operasional khusus Pengelola (UC-02).
 */
export class AkunManager {
  #akunEntity;
  #authManager;

  constructor({ akunEntity = null, authManager = null } = {}) {
    this.#akunEntity = akunEntity;
    this.#authManager = authManager;
  }

  ambilDaftarAkun() {
    throw new Error('Not implemented');
  }

  simpanAkunBaru(dataAkun) {
    throw new Error('Not implemented');
  }

  enkripsiPasswordHash(passwordAwal) {
    throw new Error('Not implemented');
  }

  simpanPerubahanAkun(dataBaru) {
    throw new Error('Not implemented');
  }

  validasiNonaktifkanAkun(username) {
    throw new Error('Not implemented');
  }
}
