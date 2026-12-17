import { useEffect, useState } from 'react';
import { Icon } from '../../components/Icon.jsx';
import { PageHead } from '../../components/CommonUI.jsx';
import { MONTH_NAMES } from '../../utils/formatters.js';

/**
 * <<boundary>> GrafikPenjualanForm (UC-08 — Lihat Grafik Penjualan)
 * Mengikuti desain Figma (Tampilan: Harian | Bulanan + filter Bulan & Tahun sebagai rentang periode).
 * Terhubung ke LaporanManager: ambilRingkasanPenjualanDefault (Basic), kelompokkanPenjualanBulanan (A1),
 * serta validasiRiwayatTransaksi (E1) saat rentang bulan/tahun terpilih tidak memiliki transaksi.
 */
export function GrafikPenjualanForm() {
  const now = new Date();
  const [mode, setMode] = useState('Harian'); // 'Harian' | 'Bulanan'
  const [month, setMonth] = useState(String(now.getMonth() + 1).padStart(2, '0'));
  const [year, setYear] = useState(String(now.getFullYear()));

  const [series, setSeries] = useState([]);
  const [emptyMessage, setEmptyMessage] = useState('');

  useEffect(() => {
    let active = true;
    async function loadChart() {
      const days = new Date(Number(year), Number(month), 0).getDate();
      const tglMulai = mode === 'Harian' ? `${year}-${month}-01` : `${year}-01-01`;
      const tglSelesai =
        mode === 'Harian'
          ? `${year}-${month}-${String(days).padStart(2, '0')}`
          : `${year}-12-31`;

      const res =
        mode === 'Harian'
          ? await window.myPharmaAPI.laporan.chartDaily(`${year}-${month}`)
          : await window.myPharmaAPI.laporan.chartMonthly(year);

      if (!active) return;
      if (res.empty || !res.data?.length) {
        // UC-08 E1: validasi ketersediaan riwayat transaksi pada rentang Bulan/Tahun terpilih
        const rangeCheck = await window.myPharmaAPI.laporan.chartRange(tglMulai, tglSelesai);
        if (!active) return;
        setSeries([]);
        setEmptyMessage(rangeCheck?.message || res.message || 'Tidak ada aktivitas penjualan pada periode ini');
      } else {
        setSeries(res.data);
        setEmptyMessage('');
      }
    }
    loadChart();
    return () => {
      active = false;
    };
  }, [mode, month, year]);

  // Susun bar berdasarkan tampilan Harian / Bulanan
  const seriesMap = new Map(series.map((s) => [s.label, s.qty]));
  let bars = [];
  if (mode === 'Harian') {
    const days = new Date(Number(year), Number(month), 0).getDate();
    bars = Array.from({ length: days }, (_, i) => {
      const key = `${year}-${month}-${String(i + 1).padStart(2, '0')}`;
      return { key, label: String(i + 1), qty: seriesMap.get(key) || 0, title: `${i + 1} ${MONTH_NAMES[month]} ${year}` };
    });
  } else {
    bars = Object.entries(MONTH_NAMES).map(([m, name]) => {
      const key = `${year}-${m}`;
      return { key, label: name.slice(0, 3), qty: seriesMap.get(key) || 0, title: `${name} ${year}` };
    });
  }

  const hasData = series.length > 0;
  const highest = Math.max(...bars.map((b) => b.qty), 0);
  const maxValue = (() => {
    if (highest <= 100) return 100;
    const mag = 10 ** Math.floor(Math.log10(highest));
    return [1, 2, 5, 10].map((m) => mag * m).find((v) => v >= highest) || mag * 10;
  })();

  const rangeLabel = mode === 'Harian' ? `${MONTH_NAMES[month]} ${year}` : `Tahun ${year}`;

  return (
    <>
      <PageHead
        title="Grafik Penjualan"
        subtitle="Analisis data transaksi yang tersimpan di aplikasi"
      />

      <div className="chart-controls card">
        <div className="chart-period-control">
          <span>Tampilan</span>
          <div className="segmented">
            {['Harian', 'Bulanan'].map((item) => (
              <button key={item} className={mode === item ? 'active' : ''} onClick={() => setMode(item)}>
                {item}
              </button>
            ))}
          </div>
        </div>

        {mode === 'Harian' && (
          <label className="chart-select-control">
            Bulan
            <select value={month} onChange={(e) => setMonth(e.target.value)}>
              {Object.entries(MONTH_NAMES).map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="chart-select-control">
          Tahun
          <select value={year} onChange={(e) => setYear(e.target.value)}>
            {[now.getFullYear(), now.getFullYear() - 1, now.getFullYear() - 2].map((y) => (
              <option key={y} value={String(y)}>
                {y}
              </option>
            ))}
          </select>
        </label>
      </div>

      <section className="card chart-card">
        <div className="section-title">
          <div>
            <h3>
              Penjualan {mode} — {rangeLabel}
            </h3>
            <p>{mode === 'Harian' ? 'Jumlah penjualan per tanggal' : 'Jumlah penjualan per bulan'}</p>
          </div>
        </div>

        {!hasData ? (
          <div className="chart-empty" role="status">
            <Icon name="chart" size={28} />
            <b>{emptyMessage || 'Tidak ada aktivitas penjualan pada periode ini'}</b>
            <span>Pilih bulan atau tahun lain.</span>
          </div>
        ) : (
          <div className="bar-chart">
            <div className="y-axis">
              <span>{maxValue}</span>
              <span>{Math.round(maxValue * 0.8)}</span>
              <span>{Math.round(maxValue * 0.6)}</span>
              <span>{Math.round(maxValue * 0.4)}</span>
              <span>{Math.round(maxValue * 0.2)}</span>
              <span>0</span>
            </div>
            <div className={`bars ${mode === 'Harian' ? 'monthly' : ''}`}>
              {bars.map((bar) => (
                <div className="bar-col" key={bar.key} title={`${bar.title}: ${bar.qty} produk terjual`}>
                  <div className="bar-value">{bar.qty}</div>
                  <i style={{ height: `${(bar.qty / maxValue) * 100}%` }} />
                  <span>{bar.label}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <p className="chart-note">Hanya transaksi selesai yang dihitung</p>
        <div className="chart-explanation">
          <b>Keterangan Grafik</b>
          <span>
            <strong>Sumbu X:</strong> {mode === 'Bulanan' ? 'Bulan' : 'Tanggal'}
          </span>
          <span>
            <strong>Sumbu Y:</strong> Jumlah produk terjual (item)
          </span>
        </div>
      </section>
    </>
  );
}
