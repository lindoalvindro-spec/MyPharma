import { useEffect, useState } from 'react';
import { Icon } from '../../components/Icon.jsx';
import { Badge, PageHead, Stat } from '../../components/CommonUI.jsx';
import { formatDate, localISODate, money } from '../../utils/formatters.js';

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

/**
 * <<boundary>> DashboardForm
 * Menyajikan ringkasan operasional berbeda untuk Pengelola dan Karyawan berdasarkan sesi aktif SQLite.
 */
export function DashboardForm({ user, products, monitoring, onPage, onOpenMonitoring }) {
  const [chartPeriod, setChartPeriod] = useState('Harian');
  const [chartSeries, setChartSeries] = useState([]);
  const [todayTrx, setTodayTrx] = useState([]);

  const todayIso = localISODate();
  const now = new Date();
  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, '0');

  useEffect(() => {
    let active = true;
    async function loadMetrics() {
      const todayRes = await window.myPharmaAPI.laporan.compile('Harian', todayIso);
      if (active) setTodayTrx(todayRes.transactions || []);

      if (user?.role === 'Pengelola') {
        const chartRes =
          chartPeriod === 'Harian'
            ? await window.myPharmaAPI.laporan.chartDaily(`${year}-${month}`)
            : await window.myPharmaAPI.laporan.chartMonthly(year);
        if (active) setChartSeries(chartRes.data || []);
      }
    }
    loadMetrics();
    return () => {
      active = false;
    };
  }, [user?.role, chartPeriod, todayIso, year, month]);

  const criticalBatches = (monitoring?.data || []).filter((b) => b.status !== 'Aman');
  const totalUnitStock = products.reduce((sum, p) => sum + p.totalStok, 0);
  const availableCount = products.filter((p) => p.status === 'Aktif' && p.stokLayakJual > 0).length;
  const lowCount = products.filter((p) => p.status === 'Aktif' && p.stokLayakJual <= p.batasStokMin).length;

  if (user?.role !== 'Pengelola') {
    const mySales = todayTrx.filter((t) => t.idKasir === user?.idAkun);
    const myRevenue = mySales.reduce((sum, t) => sum + t.totalBelanja, 0);

    return (
      <div className="dashboard-layout">
        <div className="dashboard-main">
          <PageHead
            title={`Halo, ${user?.namaLengkap || 'Karyawan'}!`}
            subtitle={`Dashboard pribadi · ${formatDate(todayIso)}`}
          />
          <div className="employee-metrics">
            <Stat label="Transaksi Hari Ini" value={String(mySales.length)} note="Transaksi Anda" tone="blue" />
            <Stat label="Penjualan Hari Ini" value={money(myRevenue)} note="Penjualan Anda" tone="mint" />
            <Stat
              label="Informasi Stok"
              value={`${availableCount} tersedia`}
              note={`${lowCount} perlu perhatian`}
              tone="amber"
            />
          </div>

          <section className="welcome-card">
            <div>
              <span>SELAMAT DATANG KEMBALI</span>
              <h2>
                Semua siap untuk melayani
                <br />
                pelanggan hari ini.
              </h2>
              <button className="btn white employee-cta" onClick={() => onPage('pos')}>
                <Icon name="pos" size={19} /> Mulai Transaksi Baru <Icon name="chevron" size={17} />
              </button>
            </div>
            <div className="welcome-art">
              <div className="pill-art" />
              <div className="cross-art">+</div>
              <div className="bubble b1" />
              <div className="bubble b2" />
            </div>
          </section>

          <section className="card stock-card">
            <div className="section-title">
              <div>
                <h3>Ringkasan Obat yang Perlu Perhatian</h3>
                <p>Stok dan masa simpan yang perlu segera ditinjau</p>
              </div>
              <button className="text-btn" onClick={onOpenMonitoring}>
                Lihat semua <Icon name="chevron" size={14} />
              </button>
            </div>
            <table>
              <thead>
                <tr>
                  <th>Produk</th>
                  <th>Batch</th>
                  <th>Sisa Stok</th>
                  <th>Minimum</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {criticalBatches.length ? (
                  criticalBatches.slice(0, 5).map((b, i) => (
                    <tr key={b.idBatch}>
                      <td>
                        <div className={`table-product c${i % 4}`}>
                          <span>{b.namaProduk.slice(0, 1)}</span>
                          <b>{b.namaProduk}</b>
                        </div>
                      </td>
                      <td>
                        <code>{b.idBatch}</code>
                      </td>
                      <td>
                        <b>
                          {b.sisaStok} {b.satuan}
                        </b>
                      </td>
                      <td>{b.batasStokMin}</td>
                      <td>
                        <Badge
                          tone={
                            b.status === 'Kedaluwarsa'
                              ? 'danger'
                              : b.status === 'Hampir Kedaluwarsa'
                                ? 'orange'
                                : 'warning'
                          }
                        >
                          {b.status}
                        </Badge>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="empty-table">
                      Semua obat dalam kondisi aman.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </section>
        </div>
      </div>
    );
  }

  // Manager Dashboard (Pengelola)
  const daysInMonth = new Date(Number(year), Number(month), 0).getDate();
  const seriesMap = new Map(chartSeries.map((row) => [row.label, row.qty]));
  const chartValues =
    chartPeriod === 'Harian'
      ? Array.from({ length: daysInMonth }, (_, i) => {
          const key = `${year}-${month}-${String(i + 1).padStart(2, '0')}`;
          return seriesMap.get(key) || 0;
        })
      : Array.from({ length: 12 }, (_, i) => {
          const key = `${year}-${String(i + 1).padStart(2, '0')}`;
          return seriesMap.get(key) || 0;
        });

  const highest = Math.max(...chartValues, 0);
  const chartMax = (() => {
    if (highest <= 100) return 100;
    const mag = 10 ** Math.floor(Math.log10(highest));
    return [1, 2, 5, 10].map((m) => mag * m).find((v) => v >= highest) || mag * 10;
  })();

  return (
    <div className="manager-dashboard">
      <PageHead
        title="Ringkasan Apotek"
        subtitle={`${formatDate(todayIso)} · Seluruh operasional Apotek Lindo Farma`}
        action={
          <button className="btn primary" onClick={() => onPage('report')}>
            <Icon name="report" size={17} /> Lihat Laporan
          </button>
        }
      />

      <div className="stats-grid four manager-stats">
        <Stat
          label="Total Penjualan"
          value={money(todayTrx.reduce((sum, t) => sum + t.totalBelanja, 0))}
          note="Penjualan hari ini"
          tone="mint"
        />
        <Stat label="Total Transaksi" value={String(todayTrx.length)} note="Transaksi sah hari ini" tone="blue" />
        <Stat
          label="Stok Obat"
          value={String(totalUnitStock)}
          note={`${availableCount} produk tersedia`}
          tone="purple"
        />
        <Stat label="Stok Menipis" value={String(lowCount)} note="Perlu segera ditangani" tone="amber" />
      </div>

      <div className="manager-grid">
        <section className="card manager-chart">
          <div className="section-title">
            <div>
              <h3>Grafik Penjualan {chartPeriod}</h3>
              <p>
                {chartPeriod === 'Harian'
                  ? 'Penjualan per tanggal pada bulan ini'
                  : 'Penjualan per bulan pada tahun ini'}
              </p>
            </div>
            <div className="segmented compact-segment">
              {['Harian', 'Bulanan'].map((period) => (
                <button
                  key={period}
                  className={chartPeriod === period ? 'active' : ''}
                  onClick={() => setChartPeriod(period)}
                >
                  {period}
                </button>
              ))}
            </div>
          </div>

          <div className="dashboard-chart-area">
            <div className="dashboard-y-axis" aria-label={`Rentang sumbu Y 0 sampai ${chartMax}`}>
              <span>{chartMax}</span>
              <span>{Math.round(chartMax * 0.8)}</span>
              <span>{Math.round(chartMax * 0.6)}</span>
              <span>{Math.round(chartMax * 0.4)}</span>
              <span>{Math.round(chartMax * 0.2)}</span>
              <span>0</span>
            </div>
            <div className={`dashboard-bars ${chartPeriod === 'Harian' ? 'daily' : ''}`}>
              {chartValues.map((value, idx) => {
                const label = chartPeriod === 'Harian' ? String(idx + 1) : MONTH_SHORT[idx];
                return (
                  <div key={idx} title={`${label}: ${value} produk terjual`}>
                    <i style={{ height: `${(value / chartMax) * 100}%` }} />
                    <span>{label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="dashboard-chart-explanation">
            <b>Keterangan Grafik</b>
            <span>
              <strong>Sumbu X:</strong> {chartPeriod === 'Harian' ? 'Tanggal pada bulan berjalan' : 'Bulan pada tahun berjalan'}
            </span>
            <span>
              <strong>Sumbu Y:</strong> Jumlah produk terjual (item), skala 0–{chartMax}
            </span>
            <small>Pilih tampilan Harian atau Bulanan untuk melihat periode lainnya.</small>
          </div>
        </section>

        <section className="card best-sellers manager-alerts">
          <div className="section-title">
            <div>
              <h3>Peringatan Stok</h3>
              <p>Produk yang perlu segera diperhatikan</p>
            </div>
          </div>
          {!criticalBatches.length && <p>Tidak ada peringatan stok.</p>}
          {criticalBatches.slice(0, 5).map((b) => (
            <button onClick={onOpenMonitoring} key={b.idBatch}>
              <span className={`alert-icon ${b.status === 'Kedaluwarsa' ? 'danger' : 'warning'}`}>!</span>
              <div>
                <b>{b.namaProduk}</b>
                <small>
                  {b.status} · {b.idBatch} · Exp {formatDate(b.tanggalKedaluwarsa)}
                </small>
              </div>
              <Icon name="chevron" size={14} />
            </button>
          ))}
        </section>
      </div>
    </div>
  );
}
