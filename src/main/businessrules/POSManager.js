/**
 * <<controller>> POSManager
 * Mengelola transaksi penjualan kasir, verifikasi stok non-expired, pemotongan FEFO, dan struk (UC-07).
 */
export class POSManager {
  #database;
  #produkEntity;
  #batchStokEntity;
  #transaksiEntity;
  #detailTransaksiEntity;
  #printerThermal;

  constructor({
    database = null,
    produkEntity = null,
    batchStokEntity = null,
    transaksiEntity = null,
    detailTransaksiEntity = null,
    printerThermal = null
  } = {}) {
    this.#database = database;
    this.#produkEntity = produkEntity;
    this.#batchStokEntity = batchStokEntity;
    this.#transaksiEntity = transaksiEntity;
    this.#detailTransaksiEntity = detailTransaksiEntity;
    this.#printerThermal = printerThermal;
  }

  tambahItemKeranjang(barcode) {
    const check = this.#batchStokEntity.verifikasiStokAktifNonExpired(barcode);
    if (!check.eligible) {
      return {
        ok: false,
        beep: true,
        expired: check.expired,
        outOfStock: check.outOfStock,
        message: check.expired
          ? 'Produk telah kedaluwarsa dan tidak dapat diperjualbelikan'
          : 'Stok produk habis dan tidak dapat diperjualbelikan'
      };
    }

    return {
      ok: true,
      beep: false,
      product: check.product,
      availableQty: check.availableQty
    };
  }

  cariProdukManual(keyword) {
    return {
      ok: true,
      data: this.#produkEntity.saringDataProduk(keyword)
    };
  }

  lanjutkanVerifikasiItem(idProduk) {
    return this.tambahItemKeranjang(idProduk);
  }

  tetapkanKategoriMitraMedis(jenisPembeli, namaMitraMedis) {
    const valid = this.#transaksiEntity.simpanKategoriKhusus(jenisPembeli, namaMitraMedis);
    if (!valid) {
      return {
        ok: false,
        message: 'Nama dokter atau tenaga kesehatan wajib diisi untuk kategori pembeli khusus.'
      };
    }
    return {
      ok: true,
      jenisPembeli,
      namaMitraMedis: jenisPembeli === 'Umum' ? null : String(namaMitraMedis).trim()
    };
  }

  validasiPembayaranDanHitungKembalian(nominalTunai, totalBelanja) {
    const tunai = Number(nominalTunai);
    const total = Number(totalBelanja);
    if (!Number.isFinite(tunai) || !Number.isFinite(total) || total <= 0 || tunai < total) {
      return { valid: false, kembalian: 0 };
    }
    return { valid: true, kembalian: tunai - total };
  }

  /**
   * UC-07 Basic & E2: Mencatat transaksi kasir, memotong stok lintas multi-batch secara FEFO,
   * menyimpan detail_transaksi secara atomik, dan mencetak struk thermal bila dipilih.
   */
  async finalisasiTransaksi(cetakStruk = true, payload = {}) {
    const items = Array.isArray(payload.items) ? payload.items : [];
    const idKasir = payload.idKasir;
    const jenisPembeli = payload.jenisPembeli || 'Umum';
    const namaMitraMedis = jenisPembeli === 'Umum' ? null : String(payload.namaMitraMedis || '').trim();
    const nominalTunai = Number(payload.nominalTunai);

    if (!idKasir) {
      return { ok: false, message: 'Sesi kasir tidak valid.' };
    }
    if (!items.length) {
      return { ok: false, message: 'Keranjang belanja masih kosong.' };
    }
    if (!this.#transaksiEntity.simpanKategoriKhusus(jenisPembeli, namaMitraMedis)) {
      return { ok: false, message: 'Nama mitra medis wajib diisi untuk kategori Dokter / Tenaga Kesehatan.' };
    }

    // Validasi harga & kelayakan stok dari server-side SQLite (anti-manipulasi client)
    const normalizedItems = [];
    let totalBelanja = 0;

    for (const item of items) {
      const qty = Number(item.qty);
      const check = this.#batchStokEntity.verifikasiStokAktifNonExpired(item.idProduk || item.barcode);
      if (!check.eligible) {
        return {
          ok: false,
          beep: true,
          message: check.expired
            ? 'Produk telah kedaluwarsa dan tidak dapat diperjualbelikan'
            : `Stok ${check.product?.namaProduk || 'produk'} tidak mencukupi.`
        };
      }
      if (!Number.isInteger(qty) || qty <= 0 || qty > check.availableQty) {
        return {
          ok: false,
          message: `Stok ${check.product.namaProduk} tidak mencukupi (tersedia ${check.availableQty}).`
        };
      }
      const hargaSatuan = check.product.hargaJual;
      totalBelanja += hargaSatuan * qty;
      normalizedItems.push({
        idProduk: check.product.idProduk,
        namaProduk: check.product.namaProduk,
        satuan: check.product.satuan,
        qty,
        hargaSatuan
      });
    }

    const payment = this.validasiPembayaranDanHitungKembalian(nominalTunai, totalBelanja);
    if (!payment.valid) {
      return { ok: false, message: 'Nominal tunai tidak boleh lebih kecil dari total belanja.' };
    }

    this.#database.beginTransaction();
    let trxHeader;
    let allocations;
    try {
      trxHeader = this.#transaksiEntity.rekamTransaksiKasir({
        noTransaksi: payload.noTransaksi,
        idKasir,
        tglTransaksi: payload.tglTransaksi,
        jenisPembeli,
        namaMitraMedis,
        totalBelanja,
        nominalTunai,
        kembalian: payment.kembalian,
        statusTransaksi: 'Selesai'
      });

      allocations = this.#batchStokEntity.potongSaldoStokFEFO(normalizedItems);

      const detailRows = allocations.map((alloc) => ({
        idTransaksi: trxHeader.idTransaksi,
        idBatch: alloc.idBatch,
        qtyTerjual: alloc.qtyTerjual,
        hargaSatuan: alloc.hargaSatuan,
        subtotal: alloc.subtotal
      }));
      this.#detailTransaksiEntity.simpanItemTransaksi(detailRows);

      this.#database.commitTransaction();
    } catch {
      this.#database.rollbackTransaction();
      return {
        ok: false,
        message: 'Transaksi gagal dibukukan'
      };
    }

    const receiptData = {
      idTransaksi: trxHeader.idTransaksi,
      noTransaksi: trxHeader.noTransaksi,
      tglTransaksi: trxHeader.tglTransaksi,
      namaKasir: payload.namaKasir || 'Kasir',
      jenisPembeli,
      namaMitraMedis,
      items: normalizedItems,
      allocations,
      totalBelanja,
      nominalTunai,
      kembalian: payment.kembalian
    };

    let receiptPrinted = false;
    if (cetakStruk && this.#printerThermal) {
      try {
        receiptPrinted = Boolean(await this.#printerThermal.cetakStrukBelanja(receiptData));
      } catch {
        receiptPrinted = false;
      }
    }

    return {
      ok: true,
      transaksi: receiptData,
      details: allocations,
      receiptPrinted,
      message: 'Transaksi berhasil dibukukan'
    };
  }
}
