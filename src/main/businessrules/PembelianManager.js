function isValidCalendarIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/**
 * <<controller>> PembelianManager
 * Mengelola pencatatan faktur pengadaan barang masuk & alokasi batch secara atomik (UC-04).
 */
export class PembelianManager {
  #database;
  #pembelianEntity;
  #batchStokEntity;

  constructor({ database = null, pembelianEntity = null, batchStokEntity = null } = {}) {
    this.#database = database;
    this.#pembelianEntity = pembelianEntity;
    this.#batchStokEntity = batchStokEntity;
  }

  prosesPembelian(dataFaktur) {
    const supplier = String(dataFaktur?.supplier || '').trim();
    const noFaktur = String(dataFaktur?.noFaktur || '').trim();
    const idOperator = dataFaktur?.idOperator;

    if (!supplier || !noFaktur || !idOperator) {
      return { ok: false, message: 'Nama supplier, nomor faktur, dan operator wajib diisi.' };
    }

    // Normalisasi format single-item maupun multi-item
    const items = Array.isArray(dataFaktur.items) && dataFaktur.items.length
      ? dataFaktur.items
      : [
          {
            idBatch: dataFaktur.idBatch,
            idProduk: dataFaktur.idProduk || dataFaktur.produk?.idProduk,
            qty: dataFaktur.qty,
            hargaBeliSatuan: dataFaktur.hargaBeliSatuan,
            tanggalKedaluwarsa: dataFaktur.tanggalKedaluwarsa
          }
        ];

    // Validasi aturan bisnis UC-04: setiap barang masuk wajib menyertakan tanggal kedaluwarsa batch
    for (const item of items) {
      const qty = Number(item.qty);
      const harga = Number(item.hargaBeliSatuan);
      const tglExp = String(item.tanggalKedaluwarsa || '').trim();
      if (!item.idProduk || !Number.isInteger(qty) || qty <= 0 || !Number.isFinite(harga) || harga <= 0) {
        return { ok: false, message: 'Detail produk, kuantitas (> 0), dan harga beli satuan (> 0) wajib valid.' };
      }
      if (!isValidCalendarIsoDate(tglExp)) {
        return { ok: false, message: 'Setiap barang masuk wajib menyertakan tanggal kedaluwarsa yang valid (YYYY-MM-DD).' };
      }
    }

    // UC-04 E1: Duplikasi nomor faktur pada supplier yang sama
    if (!this.#pembelianEntity.cekKeunikanFaktur(noFaktur, supplier)) {
      return { ok: false, message: 'Nomor faktur pembelian duplikat' };
    }

    // UC-04 Constraint & E2: Transaksi atomik SQLite dengan rollback otomatis bila gagal
    this.#database.beginTransaction();
    try {
      const idPembelian = this.#pembelianEntity.insertRiwayatPembelian({
        idPembelian: dataFaktur.idPembelian,
        noFaktur,
        supplier,
        tanggalPembelian: dataFaktur.tanggalPembelian,
        idOperator
      });

      const batchIds = [];
      for (const item of items) {
        const idBatch = this.#batchStokEntity.tambahBatchStokBaru(
          item.idProduk,
          Number(item.qty),
          Number(item.hargaBeliSatuan),
          item.tanggalKedaluwarsa,
          idPembelian,
          item.idBatch || null
        );
        batchIds.push(idBatch);
      }

      this.#database.commitTransaction();
      return {
        ok: true,
        idPembelian,
        batchIds,
        message: 'Pembelian berhasil disimpan'
      };
    } catch {
      this.#database.rollbackTransaction();
      return {
        ok: false,
        message: 'Kesalahan penyimpanan data pembelian'
      };
    }
  }

  ambilRiwayatFaktur() {
    return {
      ok: true,
      data: this.#pembelianEntity.getSemuaFakturDanBatch()
    };
  }
}
