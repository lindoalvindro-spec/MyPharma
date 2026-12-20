import { contextBridge, ipcRenderer } from 'electron';

/**
 * Preload Script — menjembatani Renderer Process (React FE) dan Main Process (JS OOP BE)
 * secara aman menggunakan Electron contextBridge (`window.myPharmaAPI`).
 */
const myPharmaAPI = {
  app: {
    getConfig: () => ipcRenderer.invoke('app:getConfig')
  },
  auth: {
    login: (username, password) => ipcRenderer.invoke('auth:login', { username, password }),
    logout: () => ipcRenderer.invoke('auth:logout'),
    getSession: () => ipcRenderer.invoke('auth:session')
  },
  akun: {
    list: () => ipcRenderer.invoke('akun:list'),
    create: (dataAkun) => ipcRenderer.invoke('akun:create', dataAkun),
    update: (dataBaru) => ipcRenderer.invoke('akun:update', dataBaru)
  },
  produk: {
    list: () => ipcRenderer.invoke('produk:list'),
    create: (dataProduk) => ipcRenderer.invoke('produk:create', dataProduk),
    update: (idProduk, dataBaru) => ipcRenderer.invoke('produk:update', { idProduk, dataBaru }),
    delete: (idProduk) => ipcRenderer.invoke('produk:delete', idProduk)
  },
  pembelian: {
    create: (dataFaktur) => ipcRenderer.invoke('pembelian:create', dataFaktur),
    history: () => ipcRenderer.invoke('pembelian:history')
  },
  stok: {
    monitoring: () => ipcRenderer.invoke('stok:monitoring'),
    alerts: () => ipcRenderer.invoke('stok:alerts'),
    remove: (dataPenghapusan) => ipcRenderer.invoke('stok:remove', dataPenghapusan),
    removeHistory: () => ipcRenderer.invoke('stok:removeHistory')
  },
  pos: {
    nextNumber: () => ipcRenderer.invoke('pos:nextNumber'),
    verifyItem: (barcodeOrId) => ipcRenderer.invoke('pos:verifyItem', barcodeOrId),
    search: (keyword) => ipcRenderer.invoke('pos:search', keyword),
    setPartner: (jenisPembeli, namaMitraMedis) =>
      ipcRenderer.invoke('pos:setPartner', { jenisPembeli, namaMitraMedis }),
    checkout: (cetakStruk, payload) => ipcRenderer.invoke('pos:checkout', { cetakStruk, payload }),
    printReceipt: (receiptData) => ipcRenderer.invoke('pos:printReceipt', receiptData),
    saveReceipt: (receiptData) => ipcRenderer.invoke('pos:saveReceipt', receiptData)
  },
  laporan: {
    chartDaily: (periodeBulan) => ipcRenderer.invoke('laporan:chartDaily', periodeBulan),
    chartMonthly: (tahunKalender) => ipcRenderer.invoke('laporan:chartMonthly', tahunKalender),
    chartRange: (tglMulai, tglSelesai) =>
      ipcRenderer.invoke('laporan:chartRange', { tglMulai, tglSelesai }),
    compile: (jenisPeriode, periode) =>
      ipcRenderer.invoke('laporan:compile', { jenisPeriode, periode }),
    allTransactions: () => ipcRenderer.invoke('laporan:allTransactions'),
    print: (dataPratinjau) => ipcRenderer.invoke('laporan:print', dataPratinjau),
    exportPdf: (pathFolder, dataPratinjau) =>
      ipcRenderer.invoke('laporan:exportPdf', { pathFolder, dataPratinjau }),
    pickFolder: () => ipcRenderer.invoke('laporan:pickFolder')
  }
};

contextBridge.exposeInMainWorld('myPharmaAPI', myPharmaAPI);
