import { useEffect, useState } from 'react';
import { Icon } from '../../components/Icon.jsx';
import { PageHead } from '../../components/CommonUI.jsx';
import { MONTH_NAMES, localISODate } from '../../utils/formatters.js';

/**
 * <<boundary>> GrafikPenjualanForm (UC-08 — Lihat Grafik Penjualan)
 * Menampilkan grafik batang KUANTITAS PRODUK TERJUAL (bukan omzet Rupiah),
 * mendukung agregasi Harian (default), Bulanan (A1), dan Rentang Tanggal (E1).
 */
export function GrafikPenjualanForm() {
  const now = new Date();
  const [mode, setMode] = useState('Harian'); // 'Harian' | 'Bulanan' | 'Rentang'
  const [month, setMonth] = useState(String(now.getMonth() + 1).padStart(2, '0'));
  const [year, setYear] = useState(String(now.getFullYear()));
  const [tglMulai, setTglMulai] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`);
  const [tglSelesai, setTglSelesai] = useState(localISODate());

  const [series, setSeries] = useState([]);
  const [emptyMessage, setEmptyMessage] = useState('');

  useEffect(() => {
    let active = true;
    async function loadChart() {
      let res;
      if (mode === 'Harian') {
        res = await window.myPharmaAPI.laporan.chartDaily(`${year}-${month}`);
      } else if (mode === 'Bulanan') {
        res = await window.myPharmaAPI.laporan.chartMonthly(year);
      } else {
        res = await window.myPharmaAPI.laporan.chartRange(tglMulai, tglSelesai);
      }
      if (!active) return;
      if (res.empty || !res.data?.length) {
        setSeries([]);
        setEmptyMessage(res.message || 'Tidak ada aktivitas penjualan pada periode ini');
      } else {
        setSeries(res.data);
        setEmptyMessage('');
      }
    }
    loadChart();
    return () => {
      active = false;
    };
  }, [mode, month, year, tglMulai, tglSelesai]);

  // Susun bar berdasarkan mode
  const seriesMap = new Map(series.map((s) => [s.label, s.qty]));
  let bars = [];
  if (mode === 'Harian') {
    const days = new Date(Number(year), Number(month), 0).getDate();
    bars = Array.from({ length: days }, (_, i) => {
      const key = `${year}-${month}-${String(i + 1).padStart(2, '0')}`;
      return { key, label: String(i + 1), qty: seriesMap.get(key) || 0, title: `${i + 1} ${MONTH_NAMES[month]} ${year}` };
    });
  } else if (mode === 'Bulanan') {
    bars = Object.entries(MONTH_NAMES).map(([m, name]) => {
      const key = `${year}-${m}`;
      return { key, label: name.slice(0, 3), qty: seriesMap.get(key) || 0, title: `${name} ${year}` };
    });
  } else {
    bars = series.map((s) => ({
      key: s.label,
      label: s.label.slice(5),
      qty: s.qty,
      title: s.label
    }));
  }

  const hasData = series.length > 0;
  const highest = Math.max(...bars.map((b) => b.qty), 0);
  const maxValue = (() => {
    if (highest <= 50) return 50;
    const mag = 10 ** Math.floor(Math.log10(highest));
    return [1, 2, 5, 10].map((m) => mag * m).find((v) => v >= highest) || mag * 10;
  })();

  const rangeLabel =
    mode === 'Harian'
      ? `${MONTH_NAMES[month]} ${year}`
      : mode === 'Bulanan'
        ? `Tahun ${year}`
        : `${tglMulai} s.d. ${tglSelesai}`;

  return (
    <>
      <PageHead
        title="Grafik Penjualan"
        subtitle="Diagram batang akumulasi kuantitas produk terjual dari transaksi selesai di SQLite lokal"
      />

      <div className="chart-controls card">
        <div className="chart-period-control">
          <span>Agregasi</span>
          <div className="segmented">
            {['Harian', 'Bulanan', 'Rentang'].map((item) => (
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

        {(mode === 'Harian' || mode === 'Bulanan') && (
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
        )}

        {mode === 'Rentang' && (
          <>
            <label className="chart-select-control">
              Dari Tanggal
              <input type="date" value={tglMulai} onChange={(e) => setTglMulai(e.target.value)} />
            </label>
            <label className="chart-select-control">
              Sampai Tanggal
              <input type="date" value={tglSelesai} onChange={(e) => setTglSelesai(e.target.value)} />
            </label>
          </>
        )}
      </div>

      <section className="card chart-card">
        <div className="section-title">
          <div>
            <h3>
              Volume Penjualan {mode} — {rangeLabel}
            </h3>
            <p>Akumulasi jumlah total unit produk terjual (bukan omzet Rupiah)</p>
          </div>
        </div>

        {!hasData ? (
          <div className="chart-empty" role="status">
            <Icon name="chart" size={28} />
            <b>{emptyMessage || 'Tidak ada aktivitas penjualan pada periode ini'}</b>
            <span>Pilih bulan, tahun, atau rentang tanggal alternatif.</span>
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
                <div className="bar-col" key={bar.key} title={`${bar.title}: ${bar.qty} unit terjual`}>
                  <div className="bar-value">{bar.qty}</div>
                  <i style={{ height: `${(bar.qty / maxValue) * 100}%` }} />
                  <span>{bar.label}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <p className="chart-note">Hanya transaksi berstatus Selesai yang dihitung; transaksi Batal diabaikan.</p>
        <div className="chart-explanation">
          <b>Keterangan Grafik</b>
          <span>
            <strong>Sumbu X:</strong> {mode === 'Bulanan' ? 'Bulan' : 'Tanggal'}
          </span>
          <span>
            <strong>Sumbu Y:</strong> Total kuantitas produk terjual (Unit)
          </span>
        </div>
      </section>
    </>
  );
}
