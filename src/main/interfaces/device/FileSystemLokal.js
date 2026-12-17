import { BaseDevice } from './BaseDevice.js';

/**
 * <<boundary>> FileSystemLokal
 * Menangani penulisan file PDF laporan penjualan secara offline ke NTFS lokal (UC-09 A1).
 */
export class FileSystemLokal extends BaseDevice {
  #direktoriDefault;

  constructor({ direktoriDefault = 'D:\\Dokumen_Apotek' } = {}) {
    super();
    this.#direktoriDefault = direktoriDefault;
  }

  get direktoriDefault() { return this.#direktoriDefault; }

  tulisFilePDF(dokumenPDF, pathFolder) {
    throw new Error('Not implemented');
  }
}
