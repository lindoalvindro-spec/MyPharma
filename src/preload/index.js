/**
 * Preload Script — menjembatani Renderer Process (React FE) dan Main Process (JS OOP BE)
 * secara aman menggunakan Electron contextBridge (`window.myPharmaAPI`).
 */

// TODO: Expose typed IPC bridge namespaces: auth, akun, produk, pembelian, stok, pos, laporan.
export const myPharmaAPISkeleton = {
  auth: {},
  akun: {},
  produk: {},
  pembelian: {},
  stok: {},
  pos: {},
  laporan: {}
};
