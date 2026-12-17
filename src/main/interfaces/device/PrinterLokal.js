import { BaseDevice } from './BaseDevice.js';

function formatMoney(v) {
  return `Rp${Number(v || 0).toLocaleString('id-ID')}`;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function buildReportHtml(doc) {
  const rowsHtml = (doc.transactions || [])
    .map(
      (trx, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td><code>${escapeHtml(trx.noTransaksi)}</code></td>
        <td>${escapeHtml(trx.tglTransaksi)}</td>
        <td>${escapeHtml(trx.namaKasir)}</td>
        <td>${escapeHtml(trx.jenisPembeli)}${trx.namaMitraMedis ? ` (${escapeHtml(trx.namaMitraMedis)})` : ''}</td>
        <td style="text-align:right">${trx.totalQty}</td>
        <td style="text-align:right"><strong>${formatMoney(trx.totalBelanja)}</strong></td>
      </tr>`
    )
    .join('');

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  @page { size: A4; margin: 14mm; }
  body { font-family: 'Segoe UI', Arial, sans-serif; color: #142d56; margin: 0; font-size: 12px; }
  .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #70c2cd; padding-bottom: 12px; margin-bottom: 16px; }
  h1 { margin: 0 0 4px; font-size: 20px; color: #142d56; }
  .sub { color: #5b728c; font-size: 12px; }
  .kpi { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 18px; }
  .kpi-box { background: #f4f8f9; border: 1px solid #d9e6eb; border-radius: 8px; padding: 10px 14px; }
  .kpi-box span { display: block; font-size: 11px; color: #5b728c; }
  .kpi-box strong { font-size: 16px; color: #142d56; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th, td { border-bottom: 1px solid #e5edf0; padding: 8px 6px; text-align: left; }
  th { background: #eaf6f8; font-size: 11px; text-transform: uppercase; letter-spacing: 0.03em; }
  .foot { margin-top: 24px; display: flex; justify-content: space-between; font-size: 11px; color: #5b728c; }
</style>
</head>
<body>
  <div class="head">
    <div>
      <h1>Laporan Penjualan — My Pharma</h1>
      <div class="sub">Apotek Lindo Farma · Sistem POS & Inventaris Offline</div>
    </div>
    <div style="text-align:right">
      <strong>Jenis: ${escapeHtml(doc.jenisPeriode || 'Periodik')}</strong><br/>
      <span class="sub">Periode: ${escapeHtml(doc.periode || '-')}</span>
    </div>
  </div>
  <div class="kpi">
    <div class="kpi-box"><span>Total Transaksi Selesai</span><strong>${doc.totalTransaksi || 0} Transaksi</strong></div>
    <div class="kpi-box"><span>Total Produk Terjual</span><strong>${doc.totalUnit || 0} Unit</strong></div>
    <div class="kpi-box"><span>Total Omzet Penjualan</span><strong>${formatMoney(doc.totalOmzet || 0)}</strong></div>
  </div>
  <table>
    <thead>
      <tr>
        <th>No</th>
        <th>No. Transaksi</th>
        <th>Tanggal & Waktu</th>
        <th>Kasir</th>
        <th>Pembeli</th>
        <th style="text-align:right">Qty</th>
        <th style="text-align:right">Total</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>
  <div class="foot">
    <span>Dokumen dibuat secara luring (offline) oleh My Pharma</span>
    <span>Hanya memuat transaksi berstatus Selesai (tanpa void/Batal)</span>
  </div>
</body>
</html>`;
}

/**
 * <<boundary>> PrinterLokal
 * Menangani pencetakan fisik laporan penjualan A4/F4 via Windows Print Spooler, mis. EPSON L3110 (UC-09).
 */
export class PrinterLokal extends BaseDevice {
  #namaPrinter;
  #statusAntrean;
  #electronProvider;

  constructor({ namaPrinter = 'EPSON L3110', statusAntrean = 'Idle', electronProvider = null } = {}) {
    super();
    this.#namaPrinter = namaPrinter;
    this.#statusAntrean = statusAntrean;
    this.#electronProvider = electronProvider;
  }

  get namaPrinter() { return this.#namaPrinter; }
  get statusAntrean() { return this.#statusAntrean; }

  getStatus() {
    return { namaPrinter: this.#namaPrinter, statusAntrean: this.#statusAntrean };
  }

  async kirimInstruksiCetak(dokumenLaporan) {
    if (!dokumenLaporan || !dokumenLaporan.transactions?.length) return false;
    this.#statusAntrean = 'Printing';
    const electron = this.#electronProvider ? this.#electronProvider() : null;
    if (!electron?.BrowserWindow) {
      this.#statusAntrean = 'Idle';
      return true;
    }

    const html = buildReportHtml(dokumenLaporan);
    const win = new electron.BrowserWindow({ show: false, width: 900, height: 1100 });
    try {
      await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
      return await new Promise((resolve) => {
        win.webContents.print({ silent: false, printBackground: true }, (success) => {
          this.#statusAntrean = 'Idle';
          resolve(Boolean(success));
        });
      });
    } catch {
      this.#statusAntrean = 'Error';
      return false;
    } finally {
      if (!win.isDestroyed()) win.close();
    }
  }
}
