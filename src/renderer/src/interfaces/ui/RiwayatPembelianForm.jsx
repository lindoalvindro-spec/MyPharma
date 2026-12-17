import { Fragment, useEffect, useState } from 'react';
import { Icon } from '../../components/Icon.jsx';
import { Pagination, Toolbar, useTablePage } from '../../components/CommonUI.jsx';
import { PembelianForm } from './PembelianForm.jsx';
import { formatDate, money } from '../../utils/formatters.js';

/**
 * <<boundary>> RiwayatPembelianForm (UC-04 A1 — Audit Riwayat Faktur Pembelian)
 * Sekaligus menyediakan tombol buka PembelianForm untuk pencatatan faktur baru.
 */
export function RiwayatPembelianForm({ products, onRefreshAll, onToast }) {
  const [purchases, setPurchases] = useState([]);
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState([]);
  const [openCreate, setOpenCreate] = useState(false);

  const loadHistory = async () => {
    const res = await window.myPharmaAPI.pembelian.history();
    if (res.ok) setPurchases(res.data || []);
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const suppliers = Array.from(
    new Set(['PT Medika Jaya', 'Sumber Farma', 'Kimia Sehat', ...purchases.map((p) => p.supplier)])
  );

  const shown = purchases.filter((p) =>
    `${p.idPembelian} ${p.noFaktur} ${p.supplier} ${p.namaOperator}`
      .toLowerCase()
      .includes(query.trim().toLowerCase())
  );
  const page = useTablePage(shown, 5);

  const handleSaved = async () => {
    await loadHistory();
    await onRefreshAll();
  };

  return (
    <>
      <section className="card data-card">
        <Toolbar
          search="Cari ID pembelian, nomor faktur, atau supplier..."
          showStatus={false}
          query={query}
          onQueryChange={setQuery}
          button="Pembelian Stok"
          onButton={() => setOpenCreate(true)}
        />

        <table>
          <thead>
            <tr>
              <th>ID Pembelian</th>
              <th>Nomor Faktur</th>
              <th>Supplier</th>
              <th>Tanggal</th>
              <th>Jumlah Batch</th>
              <th>Total Pembelian</th>
              <th>Operator</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {page.rows.map((p) => {
              const isOpen = expanded.includes(p.idPembelian);
              return (
                <Fragment key={p.idPembelian}>
                  <tr>
                    <td>
                      <code>{p.idPembelian}</code>
                    </td>
                    <td>
                      <b>{p.noFaktur}</b>
                    </td>
                    <td>{p.supplier}</td>
                    <td>{formatDate(p.tanggalPembelian)}</td>
                    <td>{p.items.length} batch</td>
                    <td>
                      <b>{money(p.totalNilai)}</b>
                    </td>
                    <td>{p.namaOperator}</td>
                    <td>
                      <button
                        className={`btn primary small purchase-toggle ${isOpen ? 'open' : ''}`}
                        onClick={() =>
                          setExpanded((curr) =>
                            isOpen ? curr.filter((id) => id !== p.idPembelian) : [...curr, p.idPembelian]
                          )
                        }
                      >
                        {isOpen ? 'Tutup' : 'Lihat Detail'} <Icon name="chevron" size={14} />
                      </button>
                    </td>
                  </tr>
                  {isOpen && (
                    <tr className="purchase-detail-row">
                      <td colSpan={8}>
                        <div className="purchase-history-details">
                          {p.items.map((detail, idx) => (
                            <div key={detail.idBatch}>
                              <span>Batch {idx + 1}</span>
                              <b>{detail.namaProduk}</b>
                              <small>ID Batch: {detail.idBatch}</small>
                              <small>
                                Masuk {detail.qtyMasuk} (Sisa {detail.sisaStok}) {detail.satuan} ×{' '}
                                {money(detail.hargaBeliSatuan)} · Exp {formatDate(detail.tanggalKedaluwarsa)}
                              </small>
                            </div>
                          ))}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
        <Pagination {...page} />
      </section>

      <PembelianForm
        open={openCreate}
        products={products}
        suppliers={suppliers}
        onClose={() => setOpenCreate(false)}
        onSaved={handleSaved}
        onToast={onToast}
      />
    </>
  );
}
