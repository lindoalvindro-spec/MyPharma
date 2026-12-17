import { BaseEntity } from './BaseEntity.js';

/**
 * <<entity>> Akun
 * Merepresentasikan tabel `akun` pada mypharma_db.sqlite (UC-01, UC-02).
 */
export class Akun extends BaseEntity {
  #idAkun;
  #namaLengkap;
  #username;
  #hashPassword;
  #role;
  #status;

  constructor({
    database = null,
    idAkun = '',
    namaLengkap = '',
    username = '',
    hashPassword = '',
    role = 'Karyawan',
    status = 'Aktif'
  } = {}) {
    super(database);
    this.#idAkun = idAkun;
    this.#namaLengkap = namaLengkap;
    this.#username = username;
    this.#hashPassword = hashPassword;
    this.#role = role;
    this.#status = status;
  }

  get idAkun() { return this.#idAkun; }
  get namaLengkap() { return this.#namaLengkap; }
  get username() { return this.#username; }
  get hashPassword() { return this.#hashPassword; }
  get role() { return this.#role; }
  get status() { return this.#status; }

  getDataAkunByUsername(username) {
    throw new Error('Not implemented');
  }

  getSemuaAkun() {
    throw new Error('Not implemented');
  }

  cekUsername(username) {
    throw new Error('Not implemented');
  }

  insertAkunBaru(dataAkun, status) {
    throw new Error('Not implemented');
  }

  updateDataAkun(dataBaru) {
    throw new Error('Not implemented');
  }

  cekJumlahPengelolaAktif() {
    throw new Error('Not implemented');
  }
}
