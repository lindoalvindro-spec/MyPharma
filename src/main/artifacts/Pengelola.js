import { Karyawan } from './Karyawan.js';

/**
 * Aktor Pengelola — turunan (generalisasi) dari Karyawan dengan hak akses tambahan UC-02 Kelola Akun.
 */
export class Pengelola extends Karyawan {
  constructor(params = {}) {
    super({ ...params, role: 'Pengelola' });
  }

  canManageAccounts() {
    return true;
  }

  getHakAksesMenu() {
    return [...super.getHakAksesMenu(), 'accounts'];
  }
}
