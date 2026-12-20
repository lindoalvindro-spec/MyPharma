import fs from 'node:fs';
import path from 'node:path';
import { BaseDevice } from './BaseDevice.js';
import { buildReportHtml } from './PrinterLokal.js';

function cleanPdfText(value) {
  return String(value ?? '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/([\\()])/g, '\\$1');
}

/**
 * Fallback renderer PDF-1.4 murni offline (tanpa dependensi eksternal / internet)
 * digunakan saat unit test Node berjalan di luar runtime Chromium Electron.
 */
function buildFallbackPdfBuffer(doc) {
  const lines = [
    'MY PHARMA - APOTEK LINDO FARMA',
    `LAPORAN PENJUALAN (${doc.jenisPeriode || 'Periodik'} - ${doc.periode || '-'})`,
    `Total Transaksi: ${doc.totalTransaksi || 0} | Total Produk: ${doc.totalUnit || 0} Item | Total Pendapatan: Rp${Number(doc.totalOmzet || 0).toLocaleString('id-ID')}`,
    '--------------------------------------------------------------------------',
    ...(doc.transactions || []).slice(0, 40).map(
      (t, idx) =>
        `${idx + 1}. ${t.noTransaksi} | ${t.tglTransaksi} | Kasir: ${t.namaKasir} | ${t.totalQty} item | Rp${Number(t.totalBelanja).toLocaleString('id-ID')}`
    )
  ];

  const stream = [
    'BT',
    '/F1 10 Tf',
    '42 795 Td',
    '14 TL',
    ...lines.map((line, i) => `${i ? 'T* ' : ''}(${cleanPdfText(line)}) Tj`),
    'ET'
  ].join('\n');

  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
    `<< /Length ${Buffer.byteLength(stream, 'utf8')} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((obj, i) => {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += `${i + 1} 0 obj\n${obj}\nendobj\n`;
  });
  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach((offset) => {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(pdf, 'utf8');
}

/**
 * <<boundary>> FileSystemLokal
 * Menangani penulisan file PDF laporan penjualan secara offline ke NTFS lokal (UC-09 A1).
 */
export class FileSystemLokal extends BaseDevice {
  #direktoriDefault;
  #electronProvider;

  constructor({ direktoriDefault = 'D:\\Dokumen_Apotek', electronProvider = null } = {}) {
    super();
    this.#direktoriDefault = direktoriDefault;
    this.#electronProvider = electronProvider;
  }

  get direktoriDefault() { return this.#direktoriDefault; }

  getStatus() {
    return { direktoriDefault: this.#direktoriDefault };
  }

  async renderLaporanKePDFBuffer(dokumenLaporan) {
    const electron = this.#electronProvider ? this.#electronProvider() : null;
    if (!electron?.BrowserWindow) {
      return buildFallbackPdfBuffer(dokumenLaporan);
    }

    const html = buildReportHtml(dokumenLaporan);
    const win = new electron.BrowserWindow({ show: false, width: 900, height: 1100 });
    try {
      await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
      const pdfBytes = await win.webContents.printToPDF({
        pageSize: 'A4',
        printBackground: true,
        margins: { top: 0.4, bottom: 0.4, left: 0.4, right: 0.4 }
      });
      return Buffer.from(pdfBytes);
    } finally {
      if (!win.isDestroyed()) win.close();
    }
  }

  async pilihFolderDirektori() {
    const electron = this.#electronProvider ? this.#electronProvider() : null;
    if (!electron?.dialog) {
      return { canceled: false, pathFolder: this.#direktoriDefault };
    }

    let defaultPath = this.#direktoriDefault;
    if (!fs.existsSync(defaultPath)) {
      defaultPath = electron.app?.getPath('documents') || process.cwd();
    }

    const res = await electron.dialog.showOpenDialog({
      title: 'Pilih Folder Penyimpanan Laporan PDF',
      defaultPath,
      properties: ['openDirectory', 'createDirectory']
    });
    if (res.canceled || !res.filePaths.length) {
      return { canceled: true, pathFolder: null };
    }
    return { canceled: false, pathFolder: res.filePaths[0] };
  }

  async tulisFilePDF(dokumenPDF, pathFolder = null, filename = 'Laporan_Penjualan.pdf') {
    let targetDir = pathFolder;
    if (!targetDir) {
      const picked = await this.pilihFolderDirektori();
      if (picked.canceled || !picked.pathFolder) {
        return { ok: false, canceled: true, message: 'Penyimpanan PDF dibatalkan.' };
      }
      targetDir = picked.pathFolder;
    }

    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }

    const filePath = path.join(targetDir, filename);
    fs.writeFileSync(filePath, Buffer.from(dokumenPDF));
    return { ok: true, canceled: false, filePath };
  }

  async simpanStrukTransaksi(receiptData, receiptHtml) {
    if (!receiptData) return { ok: false, message: 'Data struk tidak tersedia.' };
    const defaultName = `struk-${receiptData.noTransaksi || 'transaksi'}.pdf`;
    const electron = this.#electronProvider ? this.#electronProvider() : null;

    if (!electron?.dialog) {
      return { ok: true, canceled: false, filePath: path.join(this.#direktoriDefault, defaultName) };
    }

    let baseDir = this.#direktoriDefault;
    if (!fs.existsSync(baseDir)) {
      baseDir = electron.app?.getPath('documents') || process.cwd();
    }

    const res = await electron.dialog.showSaveDialog({
      title: 'Simpan Struk Transaksi',
      defaultPath: path.join(baseDir, defaultName),
      filters: [
        { name: 'Dokumen PDF (.pdf)', extensions: ['pdf'] },
        { name: 'Teks Struk (.txt)', extensions: ['txt'] }
      ]
    });

    if (res.canceled || !res.filePath) {
      return { ok: false, canceled: true, message: 'Penyimpanan struk dibatalkan.' };
    }

    const targetPath = res.filePath;
    if (targetPath.toLowerCase().endsWith('.txt')) {
      const lines = [
        'MY PHARMA - APOTEK LINDO FARMA',
        `No. Transaksi: ${receiptData.noTransaksi}`,
        `Tanggal: ${receiptData.tglTransaksi} | Kasir: ${receiptData.namaKasir}`,
        `Pelanggan: ${receiptData.jenisPembeli || 'Umum'} ${receiptData.namaMitraMedis || ''}`.trim(),
        '----------------------------------------',
        ...(receiptData.items || []).map(
          (it) =>
            `${it.namaProduk} x ${it.qty} — Rp${Number(it.hargaSatuan * it.qty).toLocaleString('id-ID')}`
        ),
        '----------------------------------------',
        `TOTAL   : Rp${Number(receiptData.totalBelanja || 0).toLocaleString('id-ID')}`,
        `Tunai   : Rp${Number(receiptData.nominalTunai || 0).toLocaleString('id-ID')}`,
        `Kembali : Rp${Number(receiptData.kembalian || 0).toLocaleString('id-ID')}`
      ].join('\n');
      fs.writeFileSync(targetPath, lines, 'utf8');
      return { ok: true, canceled: false, filePath: targetPath, message: `Struk disimpan ke ${targetPath}` };
    }

    let buffer;
    if (electron.BrowserWindow && receiptHtml) {
      const win = new electron.BrowserWindow({ show: false, width: 340, height: 640 });
      try {
        await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(receiptHtml)}`);
        const pdfBytes = await win.webContents.printToPDF({
          printBackground: true,
          margins: { top: 0.2, bottom: 0.2, left: 0.2, right: 0.2 }
        });
        buffer = Buffer.from(pdfBytes);
      } finally {
        if (!win.isDestroyed()) win.close();
      }
    } else {
      buffer = buildFallbackPdfBuffer({
        jenisPeriode: 'Struk',
        periode: receiptData.noTransaksi,
        totalTransaksi: 1,
        totalUnit: (receiptData.items || []).reduce((s, it) => s + it.qty, 0),
        totalOmzet: receiptData.totalBelanja,
        transactions: []
      });
    }

    fs.writeFileSync(targetPath, buffer);
    return { ok: true, canceled: false, filePath: targetPath, message: `Struk disimpan ke ${targetPath}` };
  }
}
