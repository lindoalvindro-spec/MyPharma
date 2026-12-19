import { useCallback, useEffect, useState } from 'react';
import { useAuthStore } from './store/useAuthStore.js';
import { useCartStore } from './store/useCartStore.js';
import { Sidebar } from './components/Sidebar.jsx';
import { Topbar } from './components/Topbar.jsx';
import { Icon } from './components/Icon.jsx';
import { Modal, PageHead, ToastView } from './components/CommonUI.jsx';
import { EarlyWarningDialog } from './components/EarlyWarningDialog.jsx';

import { LoginForm } from './interfaces/ui/LoginForm.jsx';
import { DashboardForm } from './interfaces/ui/DashboardForm.jsx';
import { AkunForm } from './interfaces/ui/AkunForm.jsx';
import { InventarisForm } from './interfaces/ui/InventarisForm.jsx';
import { RiwayatPembelianForm } from './interfaces/ui/RiwayatPembelianForm.jsx';
import { MonitoringStokForm } from './interfaces/ui/MonitoringStokForm.jsx';
import { HapusStokForm } from './interfaces/ui/HapusStokForm.jsx';
import { KasirForm } from './interfaces/ui/KasirForm.jsx';
import { GrafikPenjualanForm } from './interfaces/ui/GrafikPenjualanForm.jsx';
import { LaporanPenjualanForm } from './interfaces/ui/LaporanPenjualanForm.jsx';

const INVENTORY_TABS = ['Data Produk', 'Pembelian', 'Monitoring Stok & Expired', 'Hapus Stok'];
const REPORT_TABS = ['Grafik Penjualan', 'Laporan Penjualan'];

const PAGE_TITLES = {
  dashboard: 'Dashboard',
  pos: 'Kasir / POS',
  inventory: 'Inventaris',
  report: 'Laporan',
  accounts: 'Kelola Akun'
};

export default function App() {
  const {
    user,
    page,
    inventoryTab,
    toast,
    alertDialog,
    setUser,
    setPage,
    setInventoryTab,
    openMonitoringStok,
    setToast,
    clearToast,
    setAlertDialog,
    resetSession
  } = useAuthStore();
  const resetCart = useCartStore((s) => s.resetCart);

  const [products, setProducts] = useState([]);
  const [monitoring, setMonitoring] = useState({ ok: true, data: [], rekap: {} });
  const [reportTab, setReportTab] = useState('Grafik Penjualan');
  const [logoutModal, setLogoutModal] = useState(false);

  const notify = useCallback(
    (nextToast) => {
      setToast(nextToast);
    },
    [setToast]
  );

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => clearToast(), 3800);
    return () => window.clearTimeout(timer);
  }, [toast, clearToast]);

  const refreshCoreData = useCallback(async () => {
    const [prodRes, monRes] = await Promise.all([
      window.myPharmaAPI.produk.list(),
      window.myPharmaAPI.stok.monitoring()
    ]);
    if (prodRes.ok) setProducts(prodRes.data || []);
    setMonitoring(monRes);
  }, []);

  const handleLoginSuccess = async (loggedInUser) => {
    setUser(loggedInUser);
    setPage('dashboard');
    await refreshCoreData();

    // UC-05 A1: Peringatan dini otomatis tepat saat login selesai
    const alertRes = await window.myPharmaAPI.stok.alerts();
    if (alertRes && alertRes.hasAlert) {
      setAlertDialog(alertRes);
    }
  };

  const confirmLogout = async () => {
    await window.myPharmaAPI.auth.logout();
    resetCart();
    resetSession();
    setLogoutModal(false);
  };

  if (!user) {
    return (
      <>
        <LoginForm onLoginSuccess={handleLoginSuccess} />
        <ToastView toast={toast} close={clearToast} />
      </>
    );
  }

  const criticalBatches = (monitoring?.data || []).filter((b) => b.status !== 'Aman');

  return (
    <div className="app-shell">
      <Sidebar
        page={page}
        role={user.role}
        onPage={(nextPage) => setPage(nextPage)}
        onLogout={() => setLogoutModal(true)}
      />

      <div className="app-main">
        <Topbar
          title={PAGE_TITLES[page] || 'Dashboard'}
          user={user}
          criticalBatches={criticalBatches}
          onOpenMonitoring={openMonitoringStok}
          onLogout={() => setLogoutModal(true)}
        />

        {page === 'dashboard' && (
          <EarlyWarningDialog
            alertData={alertDialog}
            onReview={() => {
              setAlertDialog(null);
              openMonitoringStok();
            }}
            onClose={() => setAlertDialog(null)}
          />
        )}

        <main
          className={`page-content ${
            page === 'pos' || page === 'dashboard' ? 'flush' : ''
          } ${page === 'pos' ? 'pos-page' : ''}`}
        >
          {page === 'dashboard' && (
            <DashboardForm
              user={user}
              products={products}
              monitoring={monitoring}
              onPage={setPage}
              onOpenMonitoring={openMonitoringStok}
            />
          )}

          {page === 'pos' && (
            <KasirForm
              products={products}
              currentUser={user}
              onRefreshAll={refreshCoreData}
              onToast={notify}
            />
          )}

          {page === 'inventory' && (
            <>
              <PageHead
                title="Inventaris"
                subtitle="Kelola katalog produk, pembelian stok, monitoring kedaluwarsa, dan penghapusan stok"
              />
              <div className="inventory-tabs" role="tablist" aria-label="Navigasi inventaris">
                {INVENTORY_TABS.map((tab) => (
                  <button
                    key={tab}
                    role="tab"
                    aria-selected={inventoryTab === tab}
                    className={inventoryTab === tab ? 'active' : ''}
                    onClick={() => setInventoryTab(tab)}
                  >
                    {tab}
                  </button>
                ))}
              </div>
              <div className="inventory-panel">
                {inventoryTab === 'Data Produk' && (
                  <InventarisForm products={products} onRefresh={refreshCoreData} onToast={notify} />
                )}
                {inventoryTab === 'Pembelian' && (
                  <RiwayatPembelianForm
                    products={products}
                    onRefreshAll={refreshCoreData}
                    onToast={notify}
                  />
                )}
                {inventoryTab === 'Monitoring Stok & Expired' && (
                  <MonitoringStokForm
                    monitoring={monitoring}
                    currentUser={user}
                    onReload={refreshCoreData}
                    onRefreshAll={refreshCoreData}
                    onToast={notify}
                  />
                )}
                {inventoryTab === 'Hapus Stok' && (
                  <HapusStokForm
                    products={products}
                    currentUser={user}
                    onRefreshAll={refreshCoreData}
                    onToast={notify}
                  />
                )}
              </div>
            </>
          )}

          {page === 'report' && (
            <>
              <PageHead
                title="Laporan"
                subtitle="Analisis grafik dan dokumen penjualan tersimpan"
              />
              <div className="inventory-tabs report-tabs" role="tablist">
                {REPORT_TABS.map((tab) => (
                  <button
                    key={tab}
                    role="tab"
                    aria-selected={reportTab === tab}
                    className={reportTab === tab ? 'active' : ''}
                    onClick={() => setReportTab(tab)}
                  >
                    {tab}
                  </button>
                ))}
              </div>
              <div className="report-tab-panel">
                {reportTab === 'Grafik Penjualan' ? (
                  <GrafikPenjualanForm />
                ) : (
                  <LaporanPenjualanForm onToast={notify} />
                )}
              </div>
            </>
          )}

          {page === 'accounts' && user.role === 'Pengelola' && (
            <AkunForm currentUser={user} onToast={notify} />
          )}
        </main>
      </div>

      {logoutModal && (
        <Modal title="Keluar dari My Pharma?" onClose={() => setLogoutModal(false)}>
          <div className="confirm-icon">
            <Icon name="logout" size={27} />
          </div>
          <div className="confirm-copy">
            <h3>Akhiri sesi operasional Anda?</h3>
            <p>Pastikan semua transaksi kasir sudah selesai sebelum keluar dari aplikasi.</p>
          </div>
          <div className="modal-actions">
            <button className="btn secondary" onClick={() => setLogoutModal(false)}>
              Tetap di sini
            </button>
            <button className="btn danger" onClick={confirmLogout}>
              Ya, Logout
            </button>
          </div>
        </Modal>
      )}

      <ToastView toast={toast} close={clearToast} />
    </div>
  );
}
