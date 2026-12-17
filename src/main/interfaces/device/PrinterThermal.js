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

/**
 * <<boundary>> PrinterThermal
 * Menangani pencetakan struk belanja kasir ukuran 58mm (UC-07, multiplisitas 0..1).
 */
export class PrinterThermal extends BaseDevice {
  #namaDriver;
  #lebarKertasMM;
  #electronProvider;

  constructor({ namaDriver = 'Thermal-58mm', lebarKertasMM = 58, electronProvider = null } = {}) {
    super();
    this.#namaDriver = namaDriver;
    this.#lebarKertasMM = lebarKertasMM;
    this.#electronProvider = electronProvider;
  }

  get namaDriver() { return this.#namaDriver; }
  get lebarKertasMM() { return this.#lebarKertasMM; }

  getStatus() {
    return { namaDriver: this.#namaDriver, lebarKertasMM: this.#lebarKertasMM };
  }

  buildReceiptHtml(dataStruk) {
    const itemsHtml = (dataStruk.items || [])
      .map(
        (item) => `
        <div class="row">
          <div>
            <strong>${escapeHtml(item.namaProduk)}</strong><br/>
            <span>${item.qty} ${escapeHtml(item.satuan || '')} × ${formatMoney(item.hargaSatuan)}</span>
          </div>
          <div><strong>${formatMoney(item.qty * item.hargaSatuan)}</strong></div>
        </div>`
      )
      .join('');

    const mitraLine = dataStruk.namaMitraMedis
      ? `<div>Mitra: ${escapeHtml(dataStruk.namaMitraMedis)}</div>`
      : '';

    return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  @page { size: ${this.#lebarKertasMM}mm auto; margin: 3mm; }
  body { font-family: 'Courier New', monospace; font-size: 11px; color: #111; margin: 0; padding: 4px; width: ${this.#lebarKertasMM - 6}mm; }
  .center { text-align: center; }
  hr { border: 0; border-top: 1px dashed #333; margin: 6px 0; }
  .row { display: flex; justify-content: space-between; gap: 6px; margin-bottom: 4px; }
  .total { font-size: 13px; font-weight: bold; }
</style>
</head>
<body>
  <div class="center">
    <strong>MY PHARMA</strong><br/>
    Apotek Lindo Farma<br/>
    <small>Sistem POS Offline</small>
  </div>
  <hr/>
  <div>No: ${escapeHtml(dataStruk.noTransaksi)}</div>
  <div>Tgl: ${escapeHtml(dataStruk.tglTransaksi)}</div>
  <div>Kasir: ${escapeHtml(dataStruk.namaKasir)}</div>
  <div>Pembeli: ${escapeHtml(dataStruk.jenisPembeli || 'Umum')}</div>
  ${mitraLine}
  <hr/>
  ${itemsHtml}
  <hr/>
  <div class="row total"><span>TOTAL</span><span>${formatMoney(dataStruk.totalBelanja)}</span></div>
  <div class="row"><span>TUNAI</span><span>${formatMoney(dataStruk.nominalTunai)}</span></div>
  <div class="row"><span>KEMBALI</span><span>${formatMoney(dataStruk.kembalian)}</span></div>
  <hr/>
  <div class="center">Terima kasih atas kunjungan Anda<br/>Semoga lekas sembuh</div>
</body>
</html>`;
  }

  async cetakStrukBelanja(dataStruk) {
    if (!dataStruk) return false;
    const electron = this.#electronProvider ? this.#electronProvider() : null;
    if (!electron?.BrowserWindow) {
      // Mode headless / unit test (multiplisitas printer 0..1)
      return true;
    }

    const html = this.buildReceiptHtml(dataStruk);
    const win = new electron.BrowserWindow({ show: false, width: 320, height: 600 });
    try {
      await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
      return await new Promise((resolve) => {
        win.webContents.print({ silent: false, printBackground: true }, (success) => {
          resolve(Boolean(success));
        });
      });
    } catch {
      return false;
    } finally {
      if (!win.isDestroyed()) win.close();
    }
  }
}
