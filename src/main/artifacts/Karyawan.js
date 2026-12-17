import { Akun } from './Akun.js';

/**
 * Aktor dasar Karyawan (operasional harian apotek — UC-01, UC-03 s.d. UC-09).
 */
export class Karyawan extends Akun {
  constructor(params = {}) {
    super({ ...params, role: params.role || 'Karyawan' });
  }

  canManageAccounts() {
    return false;
  }

  getHakAksesMenu() {
    return ['dashboard', 'pos', 'inventory', 'report'];
  }
}
