/**
 * Abstract base class untuk seluruh <<boundary>> perangkat eksternal & OS (Interfaces.device).
 */
export class BaseDevice {
  constructor() {
    if (new.target === BaseDevice) {
      throw new TypeError('BaseDevice adalah abstract class dan tidak dapat diinstansiasi langsung.');
    }
  }

  getStatus() {
    throw new Error('Not implemented');
  }
}
