import { hashPasswordScrypt } from '../infrastructure/DatabaseInitializer.js';

const VALID_ROLES = new Set(['Pengelola', 'Karyawan']);
const VALID_STATUSES = new Set(['Aktif', 'Nonaktif']);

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

  #assertPengelolaAccess() {
    if (this.#authManager && this.#authManager.isAuthenticated && this.#authManager.sesiRoleAktif !== 'Pengelola') {
      return 'Akses ditolak: hanya Pengelola yang dapat mengelola akun.';
    }
    return null;
  }

  #sanitize(akun) {
    return {
      idAkun: akun.idAkun,
      namaLengkap: akun.namaLengkap,
      username: akun.username,
      role: akun.role,
      status: akun.status,
      hasHistory: Boolean(akun.hasHistory)
    };
  }

  ambilDaftarAkun() {
    const authErr = this.#assertPengelolaAccess();
    if (authErr) return { ok: false, message: authErr, data: [] };
    const list = this.#akunEntity.getSemuaAkun().map((a) => this.#sanitize(a));
    return { ok: true, data: list };
  }

  enkripsiPasswordHash(passwordAwal) {
    return hashPasswordScrypt(passwordAwal);
  }

  simpanAkunBaru(dataAkun) {
    const authErr = this.#assertPengelolaAccess();
    if (authErr) return { ok: false, message: authErr };

    const namaLengkap = String(dataAkun?.namaLengkap || '').trim();
    const username = String(dataAkun?.username || '').trim();
    const passwordAwal = String(dataAkun?.passwordAwal || dataAkun?.password || '');
    const role = dataAkun?.role || 'Karyawan';

    if (!namaLengkap || !username || !passwordAwal) {
      return { ok: false, message: 'Nama lengkap, username, dan password awal wajib diisi.' };
    }
    if (!VALID_ROLES.has(role)) {
      return { ok: false, message: 'Peran akun tidak valid.' };
    }

    // UC-02 E1: Duplikasi username (case-insensitive)
    if (this.#akunEntity.cekUsername(username)) {
      return { ok: false, message: 'Username sudah digunakan' };
    }

    const hashPassword = this.enkripsiPasswordHash(passwordAwal);
    const idAkun = this.#akunEntity.insertAkunBaru(
      {
        idAkun: dataAkun.idAkun,
        namaLengkap,
        username,
        hashPassword,
        role
      },
      'Aktif'
    );

    return {
      ok: true,
      idAkun,
      message: 'Akun berhasil ditambahkan'
    };
  }

  /**
   * UC-02 E2: Mencegah penonaktifan akun yang sedang login ATAU satu-satunya akun Pengelola aktif.
   */
  validasiNonaktifkanAkun(username) {
    const target = this.#akunEntity.getDataAkunByUsername(username);
    if (!target) {
      return 'Akun tidak ditemukan';
    }

    const isSelfLogin = this.#authManager ? this.#authManager.cekSesiAkunSedangLogin(target.username) : false;
    if (isSelfLogin) {
      return 'Akun otorisasi aktif tidak dapat dinonaktifkan';
    }

    if (target.role === 'Pengelola' && target.status === 'Aktif') {
      const activeManagers = this.#akunEntity.cekJumlahPengelolaAktif();
      if (activeManagers <= 1) {
        return 'Akun otorisasi aktif tidak dapat dinonaktifkan';
      }
    }

    return null;
  }

  simpanPerubahanAkun(dataBaru) {
    const authErr = this.#assertPengelolaAccess();
    if (authErr) return { ok: false, message: authErr };

    const existing = dataBaru?.idAkun
      ? this.#akunEntity.getDataAkunById(dataBaru.idAkun)
      : this.#akunEntity.getDataAkunByUsername(dataBaru?.username);

    if (!existing) {
      return { ok: false, message: 'Akun tidak ditemukan' };
    }

    const nextRole = dataBaru.role !== undefined ? dataBaru.role : existing.role;
    const nextStatus = dataBaru.status !== undefined ? dataBaru.status : existing.status;
    const nextUsername = dataBaru.username !== undefined ? String(dataBaru.username).trim() : existing.username;

    if (!VALID_ROLES.has(nextRole) || !VALID_STATUSES.has(nextStatus)) {
      return { ok: false, message: 'Data peran atau status akun tidak valid.' };
    }

    // Jika menonaktifkan akun atau menurunkan peran Pengelola aktif -> jalankan UC-02 E2
    const isDeactivating = existing.status === 'Aktif' && nextStatus === 'Nonaktif';
    const isDemotingManager = existing.role === 'Pengelola' && existing.status === 'Aktif' && nextRole !== 'Pengelola';
    if (isDeactivating || isDemotingManager) {
      const violation = this.validasiNonaktifkanAkun(existing.username);
      if (violation) {
        return { ok: false, message: violation };
      }
    }

    // Cek duplikasi username jika diubah
    if (nextUsername.toLowerCase() !== existing.username.toLowerCase()) {
      if (this.#akunEntity.cekUsername(nextUsername, existing.idAkun)) {
        return { ok: false, message: 'Username sudah digunakan' };
      }
    }

    const payload = {
      idAkun: existing.idAkun,
      namaLengkap: dataBaru.namaLengkap !== undefined ? String(dataBaru.namaLengkap).trim() : existing.namaLengkap,
      username: nextUsername,
      role: nextRole,
      status: nextStatus
    };

    const newPassword = dataBaru.passwordBaru || dataBaru.passwordAwal || dataBaru.password;
    if (newPassword && String(newPassword).trim()) {
      payload.hashPassword = this.enkripsiPasswordHash(String(newPassword));
    }

    this.#akunEntity.updateDataAkun(payload);

    return {
      ok: true,
      message: 'Status akun berhasil diperbarui'
    };
  }
}
