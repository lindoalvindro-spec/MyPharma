import { create } from 'zustand';

export const useAuthStore = create((set) => ({
  user: null,
  page: 'dashboard',
  inventoryTab: 'Data Produk',
  toast: null,
  alertDialog: null,

  setUser: (user) => set({ user }),
  setPage: (page) => set({ page }),
  setInventoryTab: (inventoryTab) => set({ inventoryTab }),
  openMonitoringStok: () => set({ page: 'inventory', inventoryTab: 'Monitoring Stok & Expired' }),
  openHapusStok: () => set({ page: 'inventory', inventoryTab: 'Hapus Stok' }),
  setToast: (toast) => set({ toast }),
  clearToast: () => set({ toast: null }),
  setAlertDialog: (alertDialog) => set({ alertDialog }),
  resetSession: () => set({ user: null, page: 'dashboard', inventoryTab: 'Data Produk', alertDialog: null })
}));
