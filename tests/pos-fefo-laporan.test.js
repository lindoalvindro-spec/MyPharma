import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createBackendContainer } from '../src/main/createBackendContainer.js';

test('UC-07: Penolakan produk kedaluwarsa (E1 + beep), Pembeli Dokter (A1), FEFO lintas multi-batch, & Rollback (E2)', async () => {
  const c = createBackendContainer({ dbPath: ':memory:' });
  try {
    // E1: Scan barcode BatukSirup 60ml (899100210104 — seluruh batch expired)
    const expCheck = c.posManager.tambahItemKeranjang('899100210104');
    assert.equal(expCheck.ok, false);
    assert.equal(expCheck.beep, true);
    assert.equal(expCheck.message, 'Produk telah kedaluwarsa dan tidak dapat diperjualbelikan');

    // A2: Pencarian manual
    const manualSearch = c.posManager.cariProdukManual('Paracetamol');
    assert.equal(manualSearch.ok, true);
    assert.ok(manualSearch.data.some((p) => p.idProduk === '583921'));

    // FEFO Multi-Batch test pada Paracetamol 500mg (583921):
    // Seed memiliki BATCH-384521 (exp +540d, sisa 20) dan BATCH-672190 (exp +900d, sisa 22).
    // Beli 25 strip dengan kategori Dokter (A1) -> harus habiskan 20 dari BATCH-384521 lalu 5 dari BATCH-672190!
    const checkout = await c.posManager.finalisasiTransaksi(true, {
      idKasir: 'AKN-004',
      namaKasir: 'Budi Santoso',
      jenisPembeli: 'Dokter',
      namaMitraMedis: 'dr. Ahmad Sp.PD',
      nominalTunai: 200000,
      items: [{ idProduk: '583921', qty: 25 }]
    });

    assert.equal(checkout.ok, true);
    assert.equal(checkout.transaksi.totalBelanja, 25 * 6000);
    assert.equal(checkout.transaksi.kembalian, 50000);
    assert.equal(checkout.details.length, 2, 'Pemotongan FEFO lintas 2 batch harus menghasilkan 2 baris detail_transaksi');
    assert.equal(checkout.details[0].idBatch, 'BATCH-384521');
    assert.equal(checkout.details[0].qtyTerjual, 20);
    assert.equal(checkout.details[1].idBatch, 'BATCH-672190');
    assert.equal(checkout.details[1].qtyTerjual, 5);
    assert.equal(c.entities.batchStokEntity.cekSisaUnitBatch('BATCH-384521'), 0);
    assert.equal(c.entities.batchStokEntity.cekSisaUnitBatch('BATCH-672190'), 17);

    // E2: Simulasi gagal penulisan DB saat finalisasi transaksi -> rollback penuh
    const trxBefore = c.database.get('SELECT COUNT(*) AS cnt FROM transaksi').cnt;
    c.database.setSimulateWriteError(true);
    const failedTrx = await c.posManager.finalisasiTransaksi(false, {
      idKasir: 'AKN-004',
      jenisPembeli: 'Umum',
      nominalTunai: 20000,
      items: [{ idProduk: '583921', qty: 2 }]
    });
    c.database.setSimulateWriteError(false);
    assert.equal(failedTrx.ok, false);
    assert.equal(failedTrx.message, 'Transaksi gagal dibukukan');
    assert.equal(c.database.get('SELECT COUNT(*) AS cnt FROM transaksi').cnt, trxBefore);
    assert.equal(c.entities.batchStokEntity.cekSisaUnitBatch('BATCH-672190'), 17);

    // Guard tambahan: barcode tidak terdaftar & akumulasi qty duplikat melebihi stok tersisa (17)
    const unknownScan = c.posManager.tambahItemKeranjang('0000000000000');
    assert.equal(unknownScan.ok, false);
    assert.equal(unknownScan.message, 'Produk tidak ditemukan atau nonaktif');

    const dupItemsOver = await c.posManager.finalisasiTransaksi(false, {
      idKasir: 'AKN-004',
      jenisPembeli: 'Umum',
      nominalTunai: 200000,
      items: [
        { idProduk: '583921', qty: 10 },
        { idProduk: '583921', qty: 10 }
      ]
    });
    assert.equal(dupItemsOver.ok, false);
    assert.match(dupItemsOver.message, /tidak mencukupi/i);
  } finally {
    c.database.close();
  }
});

test('UC-08 & UC-09: Grafik Kuantitas Unit (abaikan transaksi Batal), Empty state (E1), & Ekspor PDF Offline (A1)', async () => {
  const c = createBackendContainer({ dbPath: ':memory:' });
  const tmpPdfDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mypharma-pdf-'));
  try {
    // Sisipkan 1 transaksi berstatus 'Batal' hari ini -> WAJIB diabaikan di grafik & laporan!
    c.entities.transaksiEntity.rekamTransaksiKasir({
      noTransaksi: 'TRX-VOID-999',
      idKasir: 'AKN-004',
      jenisPembeli: 'Umum',
      totalBelanja: 50000,
      nominalTunai: 0,
      kembalian: 0,
      statusTransaksi: 'Batal'
    });

    // UC-08 Basic: Grafik Harian bulan berjalan (hanya transaksi Selesai, metrik kuantitas unit)
    const daily = c.laporanManager.ambilRingkasanPenjualanDefault();
    assert.equal(daily.ok, true);
    assert.equal(daily.empty, false);
    assert.ok(daily.data.every((row) => row.qty > 0));

    // UC-08 A1: Agregasi bulanan
    const year = String(new Date().getFullYear());
    const monthly = c.laporanManager.kelompokkanPenjualanBulanan(year);
    assert.equal(monthly.ok, true);
    assert.equal(monthly.empty, false);

    // UC-08 E1: Rentang tanggal tanpa transaksi
    const emptyRange = c.laporanManager.validasiRiwayatTransaksi('2025-01-01', '2025-01-05');
    assert.equal(emptyRange.empty, true);
    assert.equal(emptyRange.message, 'Tidak ada aktivitas penjualan pada periode ini');

    // UC-09 E1: Periode laporan kosong
    const emptyReport = c.laporanManager.kompilasiRekapitulasiPenjualan('Harian', '2025-08-17');
    assert.equal(emptyReport.empty, true);
    assert.equal(emptyReport.message, 'Tidak terdapat data penjualan pada periode terpilih');

    // UC-09 Basic & A1: Kompilasi bulan berjalan (tidak memuat TRX-VOID-999) + Ekspor PDF offline
    const ym = new Date().toISOString().slice(0, 7);
    const report = c.laporanManager.kompilasiRekapitulasiPenjualan('Bulanan', ym);
    assert.equal(report.empty, false);
    assert.equal(report.transactions.some((t) => t.noTransaksi === 'TRX-VOID-999'), false);

    const printed = await c.laporanManager.cetakDokumenLaporan(report);
    assert.equal(printed.ok, true);
    assert.equal(printed.message, 'Laporan berhasil dicetak');

    const exported = await c.laporanManager.simpanPDFKeDirektori(tmpPdfDir, report);
    assert.equal(exported.ok, true);
    assert.ok(fs.existsSync(exported.filePath));
    const pdfBytes = fs.readFileSync(exported.filePath);
    assert.equal(pdfBytes.subarray(0, 5).toString('ascii'), '%PDF-');
  } finally {
    c.database.close();
    fs.rmSync(tmpPdfDir, { recursive: true, force: true });
  }
});
