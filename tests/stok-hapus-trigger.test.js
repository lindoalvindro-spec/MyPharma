import test from 'node:test';
import assert from 'node:assert/strict';
import { createBackendContainer } from '../src/main/createBackendContainer.js';

test('UC-05: Monitoring Stok & Expired 4 warna status + Peringatan Dini otomatis (A1)', () => {
  const c = createBackendContainer({ dbPath: ':memory:' });
  try {
    const mon = c.stokManager.cekKondisiPersediaan();
    assert.equal(mon.ok, true);
    assert.ok(mon.rekap.aman > 0, 'Harus ada batch berstatus Aman (Hijau)');
    assert.ok(mon.rekap.stokMenipis > 0, 'Harus ada batch berstatus Stok Menipis (Kuning)');
    assert.ok(mon.rekap.hampirKedaluwarsa > 0, 'Harus ada batch berstatus Hampir Kedaluwarsa <= 90 hari (Oranye)');
    assert.ok(mon.rekap.kedaluwarsa > 0, 'Harus ada batch berstatus Kedaluwarsa (Merah)');

    // A1: Peringatan dini otomatis saat login
    const alert = c.stokManager.deteksiStokKritisOtomatis();
    assert.equal(alert.hasAlert, true);
    assert.equal(alert.message, 'Peringatan: Terdapat stok obat kedaluwarsa dan menipis!');
    assert.ok(alert.expiredCount > 0);
  } finally {
    c.database.close();
  }
});

test('UC-06: Hapus Stok (normal, validasi E1, rollback E2, dan SQLite Trigger Immutability permanen)', () => {
  const c = createBackendContainer({ dbPath: ':memory:' });
  try {
    // Batch kedaluwarsa BatukSirup 60ml (BATCH-730418, sisa_stok = 10)
    assert.equal(c.entities.batchStokEntity.cekSisaUnitBatch('BATCH-730418'), 10);

    // E1: Kuantitas melebihi sisa stok batch
    const over = c.stokManager.prosesHapusStok({
      idBatch: 'BATCH-730418',
      idOperator: 'AKN-004',
      alasanMutasi: 'Kedaluwarsa',
      qtyPengurangan: 15,
      catatan: 'Terlalu banyak'
    });
    assert.equal(over.ok, false);
    assert.equal(over.message, 'Jumlah penyesuaian melebihi sisa stok batch');
    assert.equal(c.entities.batchStokEntity.cekSisaUnitBatch('BATCH-730418'), 10);

    // E2: Kegagalan DB saat simpan -> atomic rollback (sisa_stok tetap utuh 10 & tidak ada log baru)
    const logBefore = c.stokManager.ambilRiwayatPenghapusan().data.length;
    c.database.setSimulateWriteError(true);
    const failDb = c.stokManager.prosesHapusStok({
      idBatch: 'BATCH-730418',
      idOperator: 'AKN-004',
      alasanMutasi: 'Kedaluwarsa',
      qtyPengurangan: 4,
      catatan: 'Simulasi error'
    });
    c.database.setSimulateWriteError(false);
    assert.equal(failDb.ok, false);
    assert.equal(failDb.message, 'Kesalahan sistem saat pembaruan data stok');
    assert.equal(c.entities.batchStokEntity.cekSisaUnitBatch('BATCH-730418'), 10);
    assert.equal(c.stokManager.ambilRiwayatPenghapusan().data.length, logBefore);

    // Normal: Hapus 10 botol obat kedaluwarsa
    const ok = c.stokManager.prosesHapusStok({
      idBatch: 'BATCH-730418',
      idOperator: 'AKN-004',
      alasanMutasi: 'Kedaluwarsa',
      qtyPengurangan: 10,
      catatan: 'Pembersihan obat expired rak 2'
    });
    assert.equal(ok.ok, true);
    assert.equal(ok.message, 'Penghapusan stok berhasil dibukukan');
    assert.equal(c.entities.batchStokEntity.cekSisaUnitBatch('BATCH-730418'), 0);

    // Rule UC-06: Trigger Immutability SQLite WAJIB menolak UPDATE dan DELETE pada log_penghapusan!
    assert.throws(
      () => c.database.run("UPDATE log_penghapusan SET catatan = 'diubah' WHERE id_log = ?", ok.idLog),
      /permanen|tidak boleh disunting/i
    );
    assert.throws(
      () => c.database.run('DELETE FROM log_penghapusan WHERE id_log = ?', ok.idLog),
      /permanen|tidak boleh dihapus/i
    );
  } finally {
    c.database.close();
  }
});
