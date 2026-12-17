import { create } from 'zustand';

/**
 * Zustand store khusus UI state keranjang KasirForm (UC-07).
 * Validasi stok non-expired & pemotongan FEFO tetap dieksekusi oleh POSManager (Main Process).
 */
export const useCartStore = create((set) => ({
  items: [],
  jenisPembeli: 'Umum',
  namaMitraMedis: '',
  cetakStruk: true,

  setJenisPembeli: (jenisPembeli) =>
    set((state) => ({
      jenisPembeli,
      namaMitraMedis: jenisPembeli === 'Umum' ? '' : state.namaMitraMedis
    })),
  setNamaMitraMedis: (namaMitraMedis) => set({ namaMitraMedis }),
  setCetakStruk: (cetakStruk) => set({ cetakStruk }),

  addOrIncrementItem: (product, availableQty) =>
    set((state) => {
      const existing = state.items.find((it) => it.idProduk === product.idProduk);
      if (existing) {
        return {
          items: state.items.map((it) =>
            it.idProduk === product.idProduk
              ? { ...it, qty: Math.min(it.qty + 1, availableQty), availableQty }
              : it
          )
        };
      }
      return {
        items: [...state.items, { ...product, qty: 1, availableQty }]
      };
    }),

  updateQty: (idProduk, delta) =>
    set((state) => ({
      items: state.items
        .map((it) => {
          if (it.idProduk !== idProduk) return it;
          const next = delta < 0 ? it.qty + delta : Math.min(it.qty + delta, it.availableQty);
          return { ...it, qty: next };
        })
        .filter((it) => it.qty > 0)
    })),

  removeItem: (idProduk) =>
    set((state) => ({ items: state.items.filter((it) => it.idProduk !== idProduk) })),

  resetCart: () =>
    set({
      items: [],
      jenisPembeli: 'Umum',
      namaMitraMedis: '',
      cetakStruk: true
    })
}));
