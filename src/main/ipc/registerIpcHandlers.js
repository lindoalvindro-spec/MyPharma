/**
 * Mendaftarkan seluruh channel IPC Electron yang mendelegasikan aksi dari Frontend (Interfaces.ui)
 * ke 7 kelas Controller pada package BusinessRules dan perangkat pada Interfaces.device.
 */
export function registerIpcHandlers(ipcMain, managers) {
  const {
    authManager,
    akunManager,
    produkManager,
    pembelianManager,
    stokManager,
    posManager,
    laporanManager,
    printerThermal,
    fileSystemLokal,
    appConfig
  } = managers;

  const requireAuth = () => {
    if (!authManager.isAuthenticated) {
      return { ok: false, message: 'Sesi belum terautentikasi. Silakan login terlebih dahulu.' };
    }
    return null;
  };

  const requirePengelola = () => {
    const authErr = requireAuth();
    if (authErr) return authErr;
    if (authManager.sesiRoleAktif !== 'Pengelola') {
      return { ok: false, message: 'Akses ditolak: hanya Pengelola yang diizinkan.' };
    }
    return null;
  };

  // Config & App Status
  ipcMain.handle('app:getConfig', () => ({
    ExpiryThreshold: appConfig.expiryThreshold,
    DBPath: appConfig.dbPath,
    PDFDir: appConfig.pdfDir
  }));

  // UC-01: AuthManager
  ipcMain.handle('auth:login', (_e, { username, password }) =>
    authManager.verifikasiLogin(username, password)
  );
  ipcMain.handle('auth:logout', () => authManager.prosesLogout());
  ipcMain.handle('auth:session', () => ({
    isAuthenticated: authManager.isAuthenticated,
    user: authManager.sesiAkunAktif
  }));

  // UC-02: AkunManager (khusus Pengelola)
  ipcMain.handle('akun:list', () => requirePengelola() || akunManager.ambilDaftarAkun());
  ipcMain.handle('akun:create', (_e, dataAkun) => requirePengelola() || akunManager.simpanAkunBaru(dataAkun));
  ipcMain.handle('akun:update', (_e, dataBaru) => requirePengelola() || akunManager.simpanPerubahanAkun(dataBaru));

  // UC-03: ProdukManager
  ipcMain.handle('produk:list', () => requireAuth() || produkManager.ambilDaftarKatalog());
  ipcMain.handle('produk:create', (_e, dataProduk) =>
    requireAuth() || produkManager.simpanProdukBaru(dataProduk)
  );
  ipcMain.handle('produk:update', (_e, { idProduk, dataBaru }) =>
    requireAuth() || produkManager.perbaruiProduk(idProduk, dataBaru)
  );
  ipcMain.handle('produk:delete', (_e, idProduk) => requireAuth() || produkManager.hapusProduk(idProduk));

  // UC-04: PembelianManager
  ipcMain.handle('pembelian:create', (_e, dataFaktur) => {
    const denied = requireAuth();
    if (denied) return denied;
    const idOperator = authManager.sesiAkunAktif?.idAkun;
    return pembelianManager.prosesPembelian({ ...dataFaktur, idOperator });
  });
  ipcMain.handle('pembelian:history', () => requireAuth() || pembelianManager.ambilRiwayatFaktur());

  // UC-05 & UC-06: StokManager
  ipcMain.handle('stok:monitoring', () => requireAuth() || stokManager.cekKondisiPersediaan());
  ipcMain.handle('stok:alerts', () => requireAuth() || stokManager.deteksiStokKritisOtomatis());
  ipcMain.handle('stok:remove', (_e, dataPenghapusan) => {
    const denied = requireAuth();
    if (denied) return denied;
    const idOperator = authManager.sesiAkunAktif?.idAkun;
    return stokManager.prosesHapusStok({ ...dataPenghapusan, idOperator });
  });
  ipcMain.handle('stok:removeHistory', () => requireAuth() || stokManager.ambilRiwayatPenghapusan());

  // UC-07: POSManager
  ipcMain.handle('pos:nextNumber', () =>
    requireAuth() || posManager.ambilNomorTransaksiBerikutnya()
  );
  ipcMain.handle('pos:verifyItem', (_e, barcodeOrId) =>
    requireAuth() || posManager.tambahItemKeranjang(barcodeOrId)
  );
  ipcMain.handle('pos:search', (_e, keyword) => requireAuth() || posManager.cariProdukManual(keyword));
  ipcMain.handle('pos:setPartner', (_e, { jenisPembeli, namaMitraMedis }) =>
    requireAuth() || posManager.tetapkanKategoriMitraMedis(jenisPembeli, namaMitraMedis)
  );
  ipcMain.handle('pos:checkout', async (_e, { cetakStruk, payload }) => {
    const denied = requireAuth();
    if (denied) return denied;
    const sesi = authManager.sesiAkunAktif;
    return posManager.finalisasiTransaksi(cetakStruk, {
      ...payload,
      idKasir: sesi?.idAkun,
      namaKasir: sesi?.namaLengkap
    });
  });
  ipcMain.handle('pos:printReceipt', async (_e, receiptData) => {
    const denied = requireAuth();
    if (denied) return denied;
    const printed = await printerThermal.cetakStrukBelanja(receiptData);
    return { ok: printed };
  });
  ipcMain.handle('pos:saveReceipt', async (_e, receiptData) => {
    const denied = requireAuth();
    if (denied) return denied;
    const html = printerThermal.buildReceiptHtml(receiptData);
    return fileSystemLokal.simpanStrukTransaksi(receiptData, html);
  });

  // UC-08 & UC-09: LaporanManager
  ipcMain.handle('laporan:chartDaily', (_e, periodeBulan) =>
    requireAuth() || laporanManager.ambilRingkasanPenjualanDefault(periodeBulan)
  );
  ipcMain.handle('laporan:chartMonthly', (_e, tahunKalender) =>
    requireAuth() || laporanManager.kelompokkanPenjualanBulanan(tahunKalender)
  );
  ipcMain.handle('laporan:chartRange', (_e, { tglMulai, tglSelesai }) =>
    requireAuth() || laporanManager.validasiRiwayatTransaksi(tglMulai, tglSelesai)
  );
  ipcMain.handle('laporan:compile', (_e, { jenisPeriode, periode }) =>
    requireAuth() || laporanManager.kompilasiRekapitulasiPenjualan(jenisPeriode, periode)
  );
  ipcMain.handle('laporan:allTransactions', () =>
    requireAuth() || laporanManager.kompilasiRekapitulasiPenjualan('Semua', '')
  );
  ipcMain.handle('laporan:print', (_e, dataPratinjau) =>
    requireAuth() || laporanManager.cetakDokumenLaporan(dataPratinjau)
  );
  ipcMain.handle('laporan:exportPdf', (_e, { pathFolder, dataPratinjau }) =>
    requireAuth() || laporanManager.simpanPDFKeDirektori(pathFolder || null, dataPratinjau)
  );
  ipcMain.handle('laporan:pickFolder', () => requireAuth() || fileSystemLokal.pilihFolderDirektori());
}
