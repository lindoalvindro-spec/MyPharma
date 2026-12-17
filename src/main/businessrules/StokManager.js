const VALID_REASONS = new Set(['Retur ke Supplier', 'Kedaluwarsa', 'Barang Rusak']);

/**
 * <<controller>> StokManager
 * Mengelola pemantauan stok & masa kedaluwarsa (UC-05) serta penghapusan stok permanen (UC-06).
 */
export class StokManager {
  #ambangHariExpired = 90;
  #database;
  #batchStokEntity;
  #logPenghapusanEntity;

  constructor({
    ambangHariExpired = 90,
    database = null,
    batchStokEntity = null,
    logPenghapusanEntity = null
  } = {}) {
    this.#ambangHariExpired = ambangHariExpired;
    this.#database = database;
    this.#batchStokEntity = batchStokEntity;
    this.#logPenghapusanEntity = logPenghapusanEntity;
  }

  get ambangHariExpired() {
    return this.#ambangHariExpired;
  }

  #daysBetween(fromIso, toIso) {
    const start = new Date(`${fromIso.slice(0, 10)}T00:00:00`);
    const end = new Date(`${toIso.slice(0, 10)}T00:00:00`);
    return Math.round((end.getTime() - start.getTime()) / 86_400_000);
  }

  #todayLocalISO() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  cekKondisiPersediaan(tglSistem = null) {
    try {
      const rawBatches = this.#batchStokEntity.getSemuaBatchPersediaan();
      const classified = this.kalkulasiMasaSimpanDanBatasMinimum(
        tglSistem || this.#todayLocalISO(),
        this.#ambangHariExpired,
        rawBatches
      );

      const rekap = {
        totalBatch: classified.length,
        aman: classified.filter((b) => b.status === 'Aman').length,
        stokMenipis: classified.filter((b) => b.status === 'Stok Menipis').length,
        hampirKedaluwarsa: classified.filter((b) => b.status === 'Hampir Kedaluwarsa').length,
        kedaluwarsa: classified.filter((b) => b.status === 'Kedaluwarsa').length
      };

      return {
        ok: true,
        data: classified,
        rekap
      };
    } catch {
      // UC-05 E1: Kegagalan pembacaan basis data stok
      return {
        ok: false,
        data: [],
        rekap: { totalBatch: 0, aman: 0, stokMenipis: 0, hampirKedaluwarsa: 0, kedaluwarsa: 0 },
        message: 'Data inventaris gagal dimuat'
      };
    }
  }

  kalkulasiMasaSimpanDanBatasMinimum(tglSistem, ambangHari = this.#ambangHariExpired, rawBatches = null) {
    const list = rawBatches || this.#batchStokEntity.getSemuaBatchPersediaan();
    const refDate = tglSistem || this.#todayLocalISO();
    const priority = { Kedaluwarsa: 0, 'Hampir Kedaluwarsa': 1, 'Stok Menipis': 2, Aman: 3 };

    return list
      .map((batch) => {
        const sisaHari = this.#daysBetween(refDate, batch.tanggalKedaluwarsa);
        let status = 'Aman';
        let warna = 'green';

        if (sisaHari <= 0) {
          status = 'Kedaluwarsa';
          warna = 'red';
        } else if (sisaHari <= ambangHari) {
          status = 'Hampir Kedaluwarsa';
          warna = 'orange';
        } else if (batch.totalStokLayakProduk <= batch.batasStokMin) {
          status = 'Stok Menipis';
          warna = 'yellow';
        }

        return {
          ...batch,
          sisaHari,
          status,
          warna
        };
      })
      .sort((a, b) => priority[a.status] - priority[b.status] || a.sisaHari - b.sisaHari);
  }

  /**
   * UC-05 A1: Deteksi otomatis stok kedaluwarsa & menipis tepat setelah login berhasil.
   */
  deteksiStokKritisOtomatis() {
    const result = this.cekKondisiPersediaan();
    if (!result.ok) {
      return { hasAlert: false, expiredCount: 0, lowStockCount: 0, nearExpiryCount: 0, items: [] };
    }

    const criticalItems = result.data.filter((b) => b.status !== 'Aman');
    const expiredCount = result.rekap.kedaluwarsa;
    const lowStockCount = result.rekap.stokMenipis;
    const nearExpiryCount = result.rekap.hampirKedaluwarsa;

    return {
      hasAlert: expiredCount > 0 || lowStockCount > 0 || nearExpiryCount > 0,
      expiredCount,
      lowStockCount,
      nearExpiryCount,
      message: 'Peringatan: Terdapat stok obat kedaluwarsa dan menipis!',
      items: criticalItems
    };
  }

  validasiKuantitasBatch(qty, sisaStok) {
    const q = Number(qty);
    return Number.isInteger(q) && q > 0 && q <= Number(sisaStok);
  }

  prosesHapusStok(dataPenghapusan) {
    const idBatch = dataPenghapusan?.idBatch;
    const idOperator = dataPenghapusan?.idOperator;
    const alasanMutasi = dataPenghapusan?.alasanMutasi;
    const qtyPengurangan = Number(dataPenghapusan?.qtyPengurangan);

    if (!idBatch || !idOperator) {
      return { ok: false, message: 'Batch stok dan operator wajib ditentukan.' };
    }
    if (!VALID_REASONS.has(alasanMutasi)) {
      return { ok: false, message: 'Alasan mutasi wajib dipilih (Retur ke Supplier, Kedaluwarsa, atau Barang Rusak).' };
    }
    if (!Number.isInteger(qtyPengurangan) || qtyPengurangan <= 0) {
      return { ok: false, message: 'Jumlah pengurangan harus berupa bilangan bulat lebih dari 0.' };
    }

    // UC-06 E1: Validasi kuantitas terhadap sisa stok batch
    const sisaStok = this.#batchStokEntity.cekSisaUnitBatch(idBatch);
    if (!this.validasiKuantitasBatch(qtyPengurangan, sisaStok)) {
      return { ok: false, message: 'Jumlah penyesuaian melebihi sisa stok batch' };
    }

    // UC-06 Constraint & E2: Pengurangan stok & pencatatan berita acara dalam satu transaksi atomik
    this.#database.beginTransaction();
    try {
      const reduced = this.#batchStokEntity.validasiDanKurangiSaldoBatch(idBatch, qtyPengurangan);
      if (!reduced) {
        throw new Error('Gagal mengurangi saldo batch');
      }

      const idLog = this.#logPenghapusanEntity.catatBeritaAcaraPenghapusan(
        {
          idLog: dataPenghapusan.idLog,
          idBatch,
          alasanMutasi,
          qtyPengurangan,
          catatan: dataPenghapusan.catatan
        },
        idOperator
      );

      this.#database.commitTransaction();
      return {
        ok: true,
        idLog,
        message: 'Penghapusan stok berhasil dibukukan'
      };
    } catch {
      this.#database.rollbackTransaction();
      return {
        ok: false,
        message: 'Kesalahan sistem saat pembaruan data stok'
      };
    }
  }

  ambilRiwayatPenghapusan() {
    return {
      ok: true,
      data: this.#logPenghapusanEntity.getSemuaLogHistoris()
    };
  }
}
