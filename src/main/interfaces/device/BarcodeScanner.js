import { BaseDevice } from './BaseDevice.js';

/**
 * <<boundary>> BarcodeScanner
 * Menangani pemindaian kode barcode produk via USB HID Keyboard Emulation (UC-03, UC-07).
 */
export class BarcodeScanner extends BaseDevice {
  #portInput;
  #isReady;
  #lastScanned = '';
  #listeners = new Set();

  constructor({ portInput = 'USB-HID', isReady = true } = {}) {
    super();
    this.#portInput = portInput;
    this.#isReady = isReady;
  }

  get portInput() { return this.#portInput; }
  get isReady() { return this.#isReady; }
  get lastScanned() { return this.#lastScanned; }

  getStatus() {
    return { portInput: this.#portInput, isReady: this.#isReady };
  }

  onScan(callback) {
    this.#listeners.add(callback);
    return () => this.#listeners.delete(callback);
  }

  pindaiBarcodeProduk(rawInput = '') {
    const cleaned = String(rawInput || '').replace(/[\r\n\t]+/g, '').trim();
    if (!cleaned) return '';
    this.#lastScanned = cleaned;
    return cleaned;
  }

  kirimKodeBarcode(barcode) {
    const code = this.pindaiBarcodeProduk(barcode);
    if (!code) return;
    for (const listener of this.#listeners) {
      listener(code);
    }
  }
}
