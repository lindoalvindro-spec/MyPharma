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

  // UC-02: AkunManager
  ipcMain.handle('akun:list', () => akunManager.ambilDaftarAkun());
  ipcMain.handle('akun:create', (_e, dataAkun) => akunManager.simpanAkunBaru(dataAkun));
  ipcMain.handle('akun:update', (_e, dataBaru) => akunManager.simpanPerubahanAkun(dataBaru));

  // UC-03: ProdukManager
  ipcMain.handle('produk:list', () => produkManager.ambilDaftarKatalog());
  ipcMain.handle('produk:create', (_e, dataProduk) => produkManager.simpanProdukBaru(dataProduk));
  ipcMain.handle('produk:update', (_e, { idProduk, dataBaru }) =>
    produkManager.perbaruiProduk(idProduk, dataBaru)
  );
  ipcMain.handle('produk:delete', (_e, idProduk) => produkManager.hapusProduk(idProduk));

  // UC-04: PembelianManager
  ipcMain.handle('pembelian:create', (_e, dataFaktur) => {
    const idOperator = dataFaktur.idOperator || authManager.sesiAkunAktif?.idAkun;
    return pembelianManager.prosesPembelian({ ...dataFaktur, idOperator });
  });
  ipcMain.handle('pembelian:history', () => pembelianManager.ambilRiwayatFaktur());

  // UC-05 & UC-06: StokManager
  ipcMain.handle('stok:monitoring', () => stokManager.cekKondisiPersediaan());
  ipcMain.handle('stok:alerts', () => stokManager.deteksiStokKritisOtomatis());
  ipcMain.handle('stok:remove', (_e, dataPenghapusan) => {
    const idOperator = dataPenghapusan.idOperator || authManager.sesiAkunAktif?.idAkun;
    return stokManager.prosesHapusStok({ ...dataPenghapusan, idOperator });
  });
  ipcMain.handle('stok:removeHistory', () => stokManager.ambilRiwayatPenghapusan());

  // UC-07: POSManager
  ipcMain.handle('pos:verifyItem', (_e, barcodeOrId) => posManager.tambahItemKeranjang(barcodeOrId));
  ipcMain.handle('pos:search', (_e, keyword) => posManager.cariProdukManual(keyword));
  ipcMain.handle('pos:setPartner', (_e, { jenisPembeli, namaMitraMedis }) =>
    posManager.tetapkanKategoriMitraMedis(jenisPembeli, namaMitraMedis)
  );
  ipcMain.handle('pos:checkout', async (_e, { cetakStruk, payload }) => {
    const sesi = authManager.sesiAkunAktif;
    return posManager.finalisasiTransaksi(cetakStruk, {
      ...payload,
      idKasir: payload.idKasir || sesi?.idAkun,
      namaKasir: payload.namaKasir || sesi?.namaLengkap
    });
  });
  ipcMain.handle('pos:printReceipt', async (_e, receiptData) => {
    const printed = await printerThermal.cetakStrukBelanja(receiptData);
    return { ok: printed };
  });

  // UC-08 & UC-09: LaporanManager
  ipcMain.handle('laporan:chartDaily', (_e, periodeBulan) =>
    laporanManager.ambilRingkasanPenjualanDefault(periodeBulan)
  );
  ipcMain.handle('laporan:chartMonthly', (_e, tahunKalender) =>
    laporanManager.kelompokkanPenjualanBulanan(tahunKalender)
  );
  ipcMain.handle('laporan:chartRange', (_e, { tglMulai, tglSelesai }) =>
    laporanManager.validasiRiwayatTransaksi(tglMulai, tglSelesai)
  );
  ipcMain.handle('laporan:compile', (_e, { jenisPeriode, periode }) =>
    laporanManager.kompilasiRekapitulasiPenjualan(jenisPeriode, periode)
  );
  ipcMain.handle('laporan:allTransactions', () =>
    laporanManager.kompilasiRekapitulasiPenjualan('Semua', '')
  );
  ipcMain.handle('laporan:print', (_e, dataPratinjau) =>
    laporanManager.cetakDokumenLaporan(dataPratinjau)
  );
  ipcMain.handle('laporan:exportPdf', (_e, { pathFolder, dataPratinjau }) =>
    laporanManager.simpanPDFKeDirektori(pathFolder || null, dataPratinjau)
  );
  ipcMain.handle('laporan:pickFolder', () => fileSystemLokal.pilihFolderDirektori());
}
