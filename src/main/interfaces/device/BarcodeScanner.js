import { BaseDevice } from './BaseDevice.js';

/**
 * <<boundary>> BarcodeScanner
 * Menangani pemindaian kode barcode produk via USB HID Keyboard Emulation (UC-03, UC-07).
 */
export class BarcodeScanner extends BaseDevice {
  #portInput;
  #isReady;

  constructor({ portInput = 'USB-HID', isReady = true } = {}) {
    super();
    this.#portInput = portInput;
    this.#isReady = isReady;
  }

  get portInput() { return this.#portInput; }
  get isReady() { return this.#isReady; }

  pindaiBarcodeProduk() {
    throw new Error('Not implemented');
  }

  kirimKodeBarcode(barcode) {
    throw new Error('Not implemented');
  }
}
