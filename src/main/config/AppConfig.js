/**
 * Loader konfigurasi deployment eksternal (mypharma_config.json).
 */
export class AppConfig {
  #expiryThreshold = 90;
  #dbPath = 'mypharma_db.sqlite';
  #pdfDir = 'D:\\Dokumen_Apotek';

  constructor(configPath = 'mypharma_config.json') {
    this.configPath = configPath;
  }

  get expiryThreshold() {
    return this.#expiryThreshold;
  }

  get dbPath() {
    return this.#dbPath;
  }

  get pdfDir() {
    return this.#pdfDir;
  }

  load() {
    throw new Error('Not implemented');
  }

  resolveWritableDbPath() {
    throw new Error('Not implemented');
  }
}
