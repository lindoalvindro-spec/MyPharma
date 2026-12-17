import fs from 'node:fs';
import path from 'node:path';

/**
 * Loader konfigurasi deployment eksternal (mypharma_config.json).
 * Sesuai Deployment Diagram: { ExpiryThreshold = 90, DBPath = "mypharma_db.sqlite", PDFDir = "D:\\Dokumen_Apotek" }
 */
export class AppConfig {
  #configPath;
  #expiryThreshold = 90;
  #dbPath = 'mypharma_db.sqlite';
  #pdfDir = 'D:\\Dokumen_Apotek';

  constructor(configPath = null) {
    this.#configPath = configPath;
  }

  get configPath() {
    return this.#configPath;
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

  #locateConfigFile() {
    if (this.#configPath) return this.#configPath;
    const candidates = [
      process.resourcesPath ? path.join(process.resourcesPath, 'mypharma_config.json') : null,
      path.join(process.cwd(), 'mypharma_config.json')
    ].filter(Boolean);

    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    }
    return path.join(process.cwd(), 'mypharma_config.json');
  }

  load() {
    const resolvedPath = this.#locateConfigFile();
    this.#configPath = resolvedPath;

    if (fs.existsSync(resolvedPath)) {
      const raw = fs.readFileSync(resolvedPath, 'utf8');
      const parsed = JSON.parse(raw);

      if (typeof parsed.ExpiryThreshold === 'number' && parsed.ExpiryThreshold > 0) {
        this.#expiryThreshold = parsed.ExpiryThreshold;
      }
      if (typeof parsed.DBPath === 'string' && parsed.DBPath.trim()) {
        this.#dbPath = parsed.DBPath.trim();
      }
      if (typeof parsed.PDFDir === 'string' && parsed.PDFDir.trim()) {
        this.#pdfDir = parsed.PDFDir.trim();
      }
    }

    return {
      ExpiryThreshold: this.#expiryThreshold,
      DBPath: this.#dbPath,
      PDFDir: this.#pdfDir
    };
  }

  resolveWritableDbPath({ baseDir = process.cwd(), userDataDir = null } = {}) {
    if (this.#dbPath === ':memory:') return ':memory:';

    if (path.isAbsolute(this.#dbPath)) {
      const parent = path.dirname(this.#dbPath);
      if (!fs.existsSync(parent)) {
        fs.mkdirSync(parent, { recursive: true });
      }
      return this.#dbPath;
    }

    // Uji apakah direktori aplikasi dapat ditulis (mode portable/dev vs Program Files UAC)
    try {
      fs.accessSync(baseDir, fs.constants.W_OK);
      const probe = path.join(baseDir, '.mypharma_write_probe');
      fs.writeFileSync(probe, 'ok');
      fs.unlinkSync(probe);
      return path.join(baseDir, this.#dbPath);
    } catch {
      const fallbackDir = userDataDir || path.join(process.env.LOCALAPPDATA || baseDir, 'MyPharma');
      if (!fs.existsSync(fallbackDir)) {
        fs.mkdirSync(fallbackDir, { recursive: true });
      }
      return path.join(fallbackDir, this.#dbPath);
    }
  }
}
