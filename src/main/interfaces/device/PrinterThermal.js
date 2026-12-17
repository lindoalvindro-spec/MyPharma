import { BaseDevice } from './BaseDevice.js';

/**
 * <<boundary>> PrinterThermal
 * Menangani pencetakan struk belanja kasir ukuran 58mm (UC-07, multiplisitas 0..1).
 */
export class PrinterThermal extends BaseDevice {
  #namaDriver;
  #lebarKertasMM;

  constructor({ namaDriver = 'Thermal-58mm', lebarKertasMM = 58 } = {}) {
    super();
    this.#namaDriver = namaDriver;
    this.#lebarKertasMM = lebarKertasMM;
  }

  get namaDriver() { return this.#namaDriver; }
  get lebarKertasMM() { return this.#lebarKertasMM; }

  cetakStrukBelanja(dataStruk) {
    throw new Error('Not implemented');
  }
}
