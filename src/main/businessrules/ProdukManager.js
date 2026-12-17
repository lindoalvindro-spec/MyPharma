/**
 * <<controller>> ProdukManager
 * Mengelola katalog master produk obat & alat kesehatan (UC-03).
 */
export class ProdukManager {
  #produkEntity;

  constructor({ produkEntity = null } = {}) {
    this.#produkEntity = produkEntity;
  }

  ambilDaftarKatalog() {
    return {
      ok: true,
      data: this.#produkEntity.getSemuaProduk()
    };
  }

  validasiHargaJualPositif(hargaJual) {
    const num = Number(hargaJual);
    return Number.isFinite(num) && num > 0;
  }

  simpanProdukBaru(dataProduk) {
    const customId = String(dataProduk?.idProduk || '').trim();
    const barcode = String(dataProduk?.barcode || '').trim();
    const namaProduk = String(dataProduk?.namaProduk || '').trim();
    const kategori = String(dataProduk?.kategori || '').trim();
    const satuan = String(dataProduk?.satuan || '').trim();
    const hargaJual = Number(dataProduk?.hargaJual);
    const batasStokMin = Number(dataProduk?.batasStokMin ?? 0);

    if (!barcode || !namaProduk || !kategori || !satuan) {
      return { ok: false, message: 'Barcode, nama produk, kategori, dan satuan wajib diisi.' };
    }

    if (customId && this.#produkEntity.getProdukById(customId)) {
      return { ok: false, message: 'ID Produk sudah terdaftar' };
    }

    // UC-03 Rule: Harga jual wajib bernilai positif lebih dari nol
    if (!this.validasiHargaJualPositif(hargaJual)) {
      return { ok: false, message: 'Harga jual produk wajib bernilai lebih dari nol.' };
    }

    if (!Number.isInteger(batasStokMin) || batasStokMin < 0) {
      return { ok: false, message: 'Batas stok minimum wajib bilangan bulat minimal 0.' };
    }

    // UC-03 E1: Duplikasi kode barcode
    if (!this.#produkEntity.cekKeunikanBarcode(barcode)) {
      return { ok: false, message: 'Kode barcode produk sudah terdaftar' };
    }

    const idProduk = this.#produkEntity.insertProduk(
      {
        idProduk: customId || undefined,
        barcode,
        namaProduk,
        kategori,
        satuan,
        hargaJual,
        batasStokMin
      },
      0,
      'Aktif'
    );

    return {
      ok: true,
      idProduk,
      message: 'Produk berhasil disimpan'
    };
  }

  perbaruiProduk(idProduk, dataBaru) {
    const existing = this.#produkEntity.getProdukById(idProduk);
    if (!existing) {
      return { ok: false, message: 'Produk tidak ditemukan' };
    }

    if (dataBaru.hargaJual !== undefined && !this.validasiHargaJualPositif(dataBaru.hargaJual)) {
      return { ok: false, message: 'Harga jual produk wajib bernilai lebih dari nol.' };
    }

    if (dataBaru.batasStokMin !== undefined) {
      const min = Number(dataBaru.batasStokMin);
      if (!Number.isInteger(min) || min < 0) {
        return { ok: false, message: 'Batas stok minimum wajib bilangan bulat minimal 0.' };
      }
    }

    if (dataBaru.barcode !== undefined) {
      const nextBarcode = String(dataBaru.barcode).trim();
      if (!nextBarcode) {
        return { ok: false, message: 'Kode barcode tidak boleh kosong.' };
      }
      if (!this.#produkEntity.cekKeunikanBarcode(nextBarcode, idProduk)) {
        return { ok: false, message: 'Kode barcode produk sudah terdaftar' };
      }
    }

    this.#produkEntity.updateDataProduk(idProduk, dataBaru);
    return {
      ok: true,
      message: 'Produk berhasil disimpan'
    };
  }

  hapusProduk(idProduk) {
    const existing = this.#produkEntity.getProdukById(idProduk);
    if (!existing) {
      return { ok: false, message: 'Produk tidak ditemukan' };
    }

    // UC-03 E2: Penolakan penghapusan permanen produk berstok atau berriwayat transaksi/batch
    if (this.#produkEntity.cekStokDanRiwayatTransaksi(idProduk)) {
      return {
        ok: false,
        message: 'Produk berstok atau memiliki riwayat transaksi dilarang dihapus'
      };
    }

    this.#produkEntity.deleteProduk(idProduk);
    return {
      ok: true,
      message: 'Produk berhasil dihapus'
    };
  }
}
