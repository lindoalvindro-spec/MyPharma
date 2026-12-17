import path from 'node:path';

import { AppConfig } from './config/AppConfig.js';
import { DatabaseSQLite } from './infrastructure/DatabaseSQLite.js';
import { DatabaseInitializer } from './infrastructure/DatabaseInitializer.js';

import { Akun } from './artifacts/Akun.js';
import { Produk } from './artifacts/Produk.js';
import { Pembelian } from './artifacts/Pembelian.js';
import { BatchStok } from './artifacts/BatchStok.js';
import { Transaksi } from './artifacts/Transaksi.js';
import { DetailTransaksi } from './artifacts/DetailTransaksi.js';
import { LogPenghapusan } from './artifacts/LogPenghapusan.js';

import { AuthManager } from './businessrules/AuthManager.js';
import { AkunManager } from './businessrules/AkunManager.js';
import { ProdukManager } from './businessrules/ProdukManager.js';
import { PembelianManager } from './businessrules/PembelianManager.js';
import { StokManager } from './businessrules/StokManager.js';
import { POSManager } from './businessrules/POSManager.js';
import { LaporanManager } from './businessrules/LaporanManager.js';

import { BarcodeScanner } from './interfaces/device/BarcodeScanner.js';
import { PrinterThermal } from './interfaces/device/PrinterThermal.js';
import { PrinterLokal } from './interfaces/device/PrinterLokal.js';
import { FileSystemLokal } from './interfaces/device/FileSystemLokal.js';

/**
 * Factory container OOP untuk menyusun seluruh dependensi arsitektur ECB:
 * Infrastructure -> Artifacts -> Interfaces.device -> BusinessRules.
 */
export function createBackendContainer({
  dbPath = null,
  schemaPath = null,
  configPath = null,
  baseDir = process.cwd(),
  userDataDir = null,
  electronProvider = null,
  seed = true
} = {}) {
  const appConfig = new AppConfig(configPath);
  appConfig.load();

  const resolvedDbPath =
    dbPath ||
    appConfig.resolveWritableDbPath({
      baseDir,
      userDataDir
    });

  const database = new DatabaseSQLite(resolvedDbPath);
  const initializer = new DatabaseInitializer(
    database,
    schemaPath || path.join(process.cwd(), 'resources', 'db', 'schema.sql')
  );

  try {
    initializer.initializeSchema();
    if (seed) {
      initializer.seedInitialData();
    }
  } catch {
    // Jika file mypharma_db.sqlite rusak, AuthManager.verifikasiLogin akan menanganinya sesuai UC-01 E2
  }

  // Package: Artifacts (7 Entity)
  const akunEntity = new Akun({ database });
  const produkEntity = new Produk({ database });
  const pembelianEntity = new Pembelian({ database });
  const batchStokEntity = new BatchStok({ database });
  const transaksiEntity = new Transaksi({ database });
  const detailTransaksiEntity = new DetailTransaksi({ database });
  const logPenghapusanEntity = new LogPenghapusan({ database });

  // Package: Interfaces.device (4 Device Boundary)
  const barcodeScanner = new BarcodeScanner();
  const printerThermal = new PrinterThermal({ electronProvider });
  const printerLokal = new PrinterLokal({ electronProvider });
  const fileSystemLokal = new FileSystemLokal({
    direktoriDefault: appConfig.pdfDir,
    electronProvider
  });

  // Package: BusinessRules (7 Controller Manager)
  const authManager = new AuthManager({ database, akunEntity });
  const akunManager = new AkunManager({ akunEntity, authManager });
  const produkManager = new ProdukManager({ produkEntity });
  const pembelianManager = new PembelianManager({ database, pembelianEntity, batchStokEntity });
  const stokManager = new StokManager({
    ambangHariExpired: appConfig.expiryThreshold,
    database,
    batchStokEntity,
    logPenghapusanEntity
  });
  const posManager = new POSManager({
    database,
    produkEntity,
    batchStokEntity,
    transaksiEntity,
    detailTransaksiEntity,
    printerThermal
  });
  const laporanManager = new LaporanManager({
    transaksiEntity,
    printerLokal,
    fileSystemLokal
  });

  return {
    appConfig,
    database,
    initializer,
    entities: {
      akunEntity,
      produkEntity,
      pembelianEntity,
      batchStokEntity,
      transaksiEntity,
      detailTransaksiEntity,
      logPenghapusanEntity
    },
    barcodeScanner,
    printerThermal,
    printerLokal,
    fileSystemLokal,
    authManager,
    akunManager,
    produkManager,
    pembelianManager,
    stokManager,
    posManager,
    laporanManager
  };
}
