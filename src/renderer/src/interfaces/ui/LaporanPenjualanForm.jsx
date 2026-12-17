import { useEffect, useState } from 'react';
import { Icon } from '../../components/Icon.jsx';
import { Logo } from '../../components/Logo.jsx';
import { PageHead } from '../../components/CommonUI.jsx';
import { MONTH_NAMES, formatDate, localISODate, money } from '../../utils/formatters.js';

/**
 * <<boundary>> LaporanPenjualanForm (UC-09 — Cetak Laporan & Ekspor PDF Offline)
 * Terhubung ke LaporanManager, PrinterLokal (Windows Print Spooler), dan FileSystemLokal (PDF offline).
 */
export function LaporanPenjualanForm({ onToast }) {
  const now = new Date();
  const [jenisPeriode, setJenisPeriode] = useState('Bulanan');
  const [tanggal, setTanggal] = useState(localISODate());
  const [month, setMonth] = useState(String(now.getMonth() + 1).padStart(2, '0'));
  const [year, setYear] = useState(String(now.getFullYear()));

  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);

  const compileReport = async (jenis = jenisPeriode, tgl = tanggal, m = month, y = year) => {
    const periode = jenis === 'Harian' ? tgl : `${y}-${m}`;
    const res = await window.myPharmaAPI.laporan.compile(jenis, periode);
    setPreview(res);
    if (res.empty) {
      onToast({ tone: 'warning', text: res.message || 'Tidak terdapat data penjualan pada periode terpilih' });
    }
  };

  useEffect(() => {
    compileReport('Bulanan', tanggal, month, year);
  }, []);

  const klikCetak = async () => {
    if (!preview || preview.empty) return;
    setBusy(true);
    try {
      const res = await window.myPharmaAPI.laporan.print(preview);
      onToast({ tone: res.ok ? 'success' : 'danger', text: res.message });
    } finally {
      setBusy(false);
    }
  };

  const pilihOpsiSimpanSebagaiPDF = async () => {
    if (!preview || preview.empty) return;
    setBusy(true);
    try {
      const res = await window.myPharmaAPI.laporan.exportPdf(null, preview);
      if (res.canceled) return;
      onToast({ tone: res.ok ? 'success' : 'danger', text: res.message });
    } finally {
      setBusy(false);
    }
  };

  const periodLabel =
    preview?.jenisPeriode === 'Harian'
      ? formatDate(preview.periode)
      : preview?.periode
        ? `${MONTH_NAMES[preview.periode.slice(5, 7)] || ''} ${preview.periode.slice(0, 4)}`
        : '—';

  const hasData = Boolean(preview && !preview.empty && preview.transactions?.length);

  return (
    <>
      <PageHead
        title="Laporan Penjualan"
        subtitle="Pratinjau pembukuan, cetak ke printer lokal (A4/F4), atau simpan dokumen PDF secara offline"
      />

      <section className="report-filter card">
        <label>
          Jenis Laporan
          <select value={jenisPeriode} onChange={(e) => setJenisPeriode(e.target.value)}>
            <option value="Harian">Harian</option>
            <option value="Bulanan">Bulanan</option>
          </select>
        </label>

        {jenisPeriode === 'Harian' ? (
          <label>
            Tanggal
            <input type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} />
          </label>
        ) : (
          <>
            <label>
              Bulan
              <select value={month} onChange={(e) => setMonth(e.target.value)}>
                {Object.entries(MONTH_NAMES).map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Tahun
              <select value={year} onChange={(e) => setYear(e.target.value)}>
                {[now.getFullYear(), now.getFullYear() - 1, now.getFullYear() - 2].map((y) => (
                  <option key={y} value={String(y)}>
                    {y}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}

        <div className="selected-period">
          <span>Periode aktif</span>
          <b>{periodLabel}</b>
        </div>

        <button
          className="btn primary"
          onClick={() => compileReport(jenisPeriode, tanggal, month, year)}
          disabled={jenisPeriode === 'Harian' && !tanggal}
        >
          Tampilkan
        </button>
      </section>

      <section className="card data-card report-preview">
        <div className="report-actions">
          <div>
            <h3>Pratinjau Dokumen Laporan</h3>
            <p>Menampilkan transaksi berstatus Selesai (tanpa transaksi Batal/void)</p>
          </div>
          <button className="btn secondary" disabled={!hasData || busy} onClick={klikCetak}>
            <Icon name="print" size={17} /> Cetak
          </button>
          <button className="btn primary" disabled={!hasData || busy} onClick={pilihOpsiSimpanSebagaiPDF}>
            <Icon name="download" size={17} /> Simpan sebagai PDF
          </button>
        </div>

        {hasData ? (
          <article className="paper report-paper">
            <div className="paper-head">
              <Logo />
              <div>
                <h2>LAPORAN PENJUALAN {String(preview.jenisPeriode || '').toUpperCase()}</h2>
                <p>Periode: {periodLabel}</p>
              </div>
            </div>

            <table>
              <thead>
                <tr>
                  <th>No. Transaksi</th>
                  <th>Tanggal & Waktu</th>
                  <th>Identitas Kasir</th>
                  <th>Pembeli</th>
                  <th>Jumlah Unit</th>
                  <th>Total Pembayaran</th>
                </tr>
              </thead>
              <tbody>
                {preview.transactions.map((trx) => (
                  <tr key={trx.idTransaksi}>
                    <td>
                      <b>{trx.noTransaksi}</b>
                    </td>
                    <td>{trx.tglTransaksi}</td>
                    <td>{trx.namaKasir}</td>
                    <td>
                      {trx.jenisPembeli}
                      {trx.namaMitraMedis ? ` (${trx.namaMitraMedis})` : ''}
                    </td>
                    <td>{trx.totalQty}</td>
                    <td>
                      <b>{money(trx.totalBelanja)}</b>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="paper-total">
              <span>
                <small>TOTAL TRANSAKSI</small>
                <b>{preview.totalTransaksi} Transaksi</b>
              </span>
              <span>
                <small>TOTAL UNIT TERJUAL</small>
                <b>{preview.totalUnit} Unit</b>
              </span>
              <span>
                <small>TOTAL OMZET</small>
                <b>{money(preview.totalOmzet)}</b>
              </span>
            </div>
          </article>
        ) : (
          <div className="report-empty">
            <Icon name="report" size={30} />
            <b>{preview?.message || 'Tidak terdapat data penjualan pada periode terpilih'}</b>
          </div>
        )}
      </section>
    </>
  );
}
