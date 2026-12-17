import crypto from 'node:crypto';
import { BaseEntity } from './BaseEntity.js';

/**
 * <<entity>> Pembelian
 * Merepresentasikan tabel `pembelian` pada mypharma_db.sqlite (UC-04).
 */
export class Pembelian extends BaseEntity {
  #idPembelian;
  #noFaktur;
  #supplier;
  #tanggalPembelian;
  #idOperator;

  constructor({
    database = null,
    idPembelian = '',
    noFaktur = '',
    supplier = '',
    tanggalPembelian = '',
    idOperator = ''
  } = {}) {
    super(database);
    this.#idPembelian = idPembelian;
    this.#noFaktur = noFaktur;
    this.#supplier = supplier;
    this.#tanggalPembelian = tanggalPembelian;
    this.#idOperator = idOperator;
  }

  get idPembelian() { return this.#idPembelian; }
  get noFaktur() { return this.#noFaktur; }
  get supplier() { return this.#supplier; }
  get tanggalPembelian() { return this.#tanggalPembelian; }
  get idOperator() { return this.#idOperator; }

  /**
   * Mengembalikan true jika kombinasi (supplier, no_faktur) UNIK (belum pernah dicatat).
   */
  cekKeunikanFaktur(noFaktur, supplier) {
    const row = this.database.get(
      `SELECT id_pembelian
       FROM pembelian
       WHERE LOWER(no_faktur) = LOWER(?) AND LOWER(supplier) = LOWER(?)`,
      String(noFaktur || '').trim(),
      String(supplier || '').trim()
    );
    return !row;
  }

  insertRiwayatPembelian(dataFaktur) {
    const idPembelian = dataFaktur.idPembelian || `PMB-${crypto.randomInt(100000, 999999)}`;
    if (dataFaktur.tanggalPembelian) {
      this.database.run(
        `INSERT INTO pembelian (id_pembelian, no_faktur, supplier, tanggal_pembelian, id_operator)
         VALUES (?, ?, ?, ?, ?)`,
        idPembelian,
        String(dataFaktur.noFaktur).trim(),
        String(dataFaktur.supplier).trim(),
        dataFaktur.tanggalPembelian,
        dataFaktur.idOperator
      );
    } else {
      this.database.run(
        `INSERT INTO pembelian (id_pembelian, no_faktur, supplier, id_operator)
         VALUES (?, ?, ?, ?)`,
        idPembelian,
        String(dataFaktur.noFaktur).trim(),
        String(dataFaktur.supplier).trim(),
        dataFaktur.idOperator
      );
    }
    return idPembelian;
  }

  getSemuaFakturDanBatch() {
    const headers = this.database.all(
      `SELECT p.id_pembelian, p.no_faktur, p.supplier, p.tanggal_pembelian, p.id_operator,
              a.nama_lengkap AS nama_operator
       FROM pembelian p
       JOIN akun a ON a.id_akun = p.id_operator
       ORDER BY p.tanggal_pembelian DESC, p.id_pembelian DESC`
    );

    const batches = this.database.all(
      `SELECT b.id_batch, b.id_pembelian, b.id_produk, b.qty_masuk, b.sisa_stok,
              b.harga_beli_satuan, b.tanggal_kedaluwarsa,
              pr.nama_produk, pr.satuan, pr.barcode
       FROM batch_stok b
       JOIN produk pr ON pr.id_produk = b.id_produk
       ORDER BY b.id_batch ASC`
    );

    const byPurchase = new Map();
    for (const b of batches) {
      if (!byPurchase.has(b.id_pembelian)) byPurchase.set(b.id_pembelian, []);
      byPurchase.get(b.id_pembelian).push({
        idBatch: b.id_batch,
        idPembelian: b.id_pembelian,
        idProduk: b.id_produk,
        namaProduk: b.nama_produk,
        satuan: b.satuan,
        barcode: b.barcode,
        qtyMasuk: Number(b.qty_masuk),
        sisaStok: Number(b.sisa_stok),
        hargaBeliSatuan: Number(b.harga_beli_satuan),
        subtotal: Number(b.qty_masuk) * Number(b.harga_beli_satuan),
        tanggalKedaluwarsa: b.tanggal_kedaluwarsa
      });
    }

    return headers.map((h) => {
      const items = byPurchase.get(h.id_pembelian) || [];
      const totalQty = items.reduce((sum, item) => sum + item.qtyMasuk, 0);
      const totalNilai = items.reduce((sum, item) => sum + item.subtotal, 0);
      return {
        idPembelian: h.id_pembelian,
        noFaktur: h.no_faktur,
        supplier: h.supplier,
        tanggalPembelian: h.tanggal_pembelian,
        idOperator: h.id_operator,
        namaOperator: h.nama_operator,
        totalQty,
        totalNilai,
        items
      };
    });
  }
}
