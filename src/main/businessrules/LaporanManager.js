/**
 * <<controller>> LaporanManager
 * Mengelola agregasi grafik penjualan (UC-08) serta cetak & ekspor PDF laporan periodik (UC-09).
 */
export class LaporanManager {
  #transaksiEntity;
  #printerLokal;
  #fileSystemLokal;
  #lastPreview = null;

  constructor({ transaksiEntity = null, printerLokal = null, fileSystemLokal = null } = {}) {
    this.#transaksiEntity = transaksiEntity;
    this.#printerLokal = printerLokal;
    this.#fileSystemLokal = fileSystemLokal;
  }

  /**
   * UC-08 Basic: Grafik batang kuantitas produk terjual harian pada bulan berjalan (atau YYYY-MM terpilih).
   */
  ambilRingkasanPenjualanDefault(periodeBulan = null) {
    const data = this.#transaksiEntity.getKuantitasTerjualSelesaiHarian(periodeBulan);
    if (!data.length) {
      return {
        ok: true,
        empty: true,
        data: [],
        message: 'Tidak ada aktivitas penjualan pada periode ini'
      };
    }
    return { ok: true, empty: false, data };
  }

  /**
   * UC-08 A1: Agregasi grafik batang kuantitas produk terjual bulanan pada tahun kalender.
   */
  kelompokkanPenjualanBulanan(tahunKalender) {
    const data = this.#transaksiEntity.getAkumulasiPenjualanSelesaiBulanan(tahunKalender);
    if (!data.length) {
      return {
        ok: true,
        empty: true,
        data: [],
        message: 'Tidak ada aktivitas penjualan pada periode ini'
      };
    }
    return { ok: true, empty: false, data };
  }

  /**
   * UC-08 E1: Validasi rentang tanggal (tglMulai s.d. tglSelesai) untuk grafik penjualan.
   */
  validasiRiwayatTransaksi(tglMulai, tglSelesai) {
    const transactions = this.#transaksiEntity.queryPenjualanSelesai(tglMulai, tglSelesai);
    if (!transactions.length) {
      return {
        ok: true,
        hasData: false,
        empty: true,
        data: [],
        transactions: [],
        totalQty: 0,
        message: 'Tidak ada aktivitas penjualan pada periode ini'
      };
    }

    const dailyMap = new Map();
    for (const trx of transactions) {
      const dateKey = trx.tglTransaksi.slice(0, 10);
      const prev = dailyMap.get(dateKey) || { label: dateKey, qty: 0, transactions: 0, omzet: 0 };
      prev.qty += trx.totalQty;
      prev.transactions += 1;
      prev.omzet += trx.totalBelanja;
      dailyMap.set(dateKey, prev);
    }

    const data = Array.from(dailyMap.values()).sort((a, b) => a.label.localeCompare(b.label));
    const totalQty = data.reduce((sum, item) => sum + item.qty, 0);

    return {
      ok: true,
      hasData: true,
      empty: false,
      data,
      transactions,
      totalQty
    };
  }

  /**
   * UC-09 Basic & E1: Kompilasi rekapitulasi laporan penjualan (Harian / Bulanan) tanpa transaksi Batal.
   */
  kompilasiRekapitulasiPenjualan(jenisPeriode, periode) {
    const transactions = this.#transaksiEntity.getDataPenjualanSelesai(jenisPeriode, periode);
    if (!transactions.length) {
      this.#lastPreview = null;
      return {
        ok: true,
        empty: true,
        jenisPeriode,
        periode,
        transactions: [],
        totalTransaksi: 0,
        totalOmzet: 0,
        totalUnit: 0,
        message: 'Tidak terdapat data penjualan pada periode terpilih'
      };
    }

    const totalTransaksi = transactions.length;
    const totalOmzet = transactions.reduce((sum, trx) => sum + trx.totalBelanja, 0);
    const totalUnit = transactions.reduce((sum, trx) => sum + trx.totalQty, 0);

    const preview = {
      ok: true,
      empty: false,
      jenisPeriode,
      periode,
      transactions,
      totalTransaksi,
      totalOmzet,
      totalUnit
    };
    this.#lastPreview = preview;
    return preview;
  }

  async cetakDokumenLaporan(dataPratinjau = null) {
    const doc = dataPratinjau || this.#lastPreview;
    if (!doc || doc.empty || !doc.transactions?.length) {
      return { ok: false, message: 'Tidak terdapat data penjualan pada periode terpilih' };
    }
    const printed = await this.#printerLokal.kirimInstruksiCetak(doc);
    if (!printed) {
      return { ok: false, message: 'Gagal mengirim instruksi cetak ke printer lokal.' };
    }
    return { ok: true, message: 'Laporan berhasil dicetak' };
  }

  /**
   * Menyusun berkas PDF secara 100% offline (mengembalikan Buffer / byte[]).
   */
  async susunDokumenPDFLokal(dataPratinjau = null) {
    const doc = dataPratinjau || this.#lastPreview;
    if (!doc || doc.empty || !doc.transactions?.length) {
      throw new Error('Tidak terdapat data penjualan pada periode terpilih');
    }
    return this.#fileSystemLokal.renderLaporanKePDFBuffer(doc);
  }

  async simpanPDFKeDirektori(pathFolder = null, dataPratinjau = null) {
    const doc = dataPratinjau || this.#lastPreview;
    if (!doc || doc.empty || !doc.transactions?.length) {
      return { ok: false, message: 'Tidak terdapat data penjualan pada periode terpilih' };
    }

    const pdfBuffer = await this.susunDokumenPDFLokal(doc);
    const safePeriode = String(doc.periode || 'Semua').replace(/[^a-zA-Z0-9_-]/g, '_');
    const filename = `Laporan_Penjualan_${safePeriode}.pdf`;

    const saved = await this.#fileSystemLokal.tulisFilePDF(pdfBuffer, pathFolder, filename);
    if (!saved || !saved.ok) {
      return { ok: false, canceled: Boolean(saved?.canceled), message: saved?.message || 'Gagal menyimpan file PDF.' };
    }
    return {
      ok: true,
      filePath: saved.filePath,
      message: `File PDF berhasil disimpan di ${saved.filePath}`
    };
  }
}
