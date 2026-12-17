import { BaseDevice } from './BaseDevice.js';

/**
 * <<boundary>> PrinterLokal
 * Menangani pencetakan fisik laporan penjualan A4/F4 via Windows Print Spooler, mis. EPSON L3110 (UC-09).
 */
export class PrinterLokal extends BaseDevice {
  #namaPrinter;
  #statusAntrean;

  constructor({ namaPrinter = 'EPSON L3110', statusAntrean = 'Idle' } = {}) {
    super();
    this.#namaPrinter = namaPrinter;
    this.#statusAntrean = statusAntrean;
  }

  get namaPrinter() { return this.#namaPrinter; }
  get statusAntrean() { return this.#statusAntrean; }

  kirimInstruksiCetak(dokumenLaporan) {
    throw new Error('Not implemented');
  }
}
