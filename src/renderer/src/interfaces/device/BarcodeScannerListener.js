/**
 * <<boundary>> BarcodeScannerListener (Renderer USB HID Keyboard Emulation Listener)
 * Menangkap input pemindai barcode USB HID berkecepatan tinggi diakhiri tombol Enter
 * dan meneruskannya lewat callback kirimKodeBarcode(barcode) ke InventarisForm / KasirForm.
 */
export function attachBarcodeScannerListener(kirimKodeBarcode) {
  let buffer = '';
  let lastKeyTime = 0;

  const onKeyDown = (event) => {
    const tag = event.target?.tagName?.toLowerCase();
    // Jika fokus di textarea/select/input bukan barcode, biarkan input normal berjalan kecuali burst sangat cepat
    const now = Date.now();
    const gap = now - lastKeyTime;
    lastKeyTime = now;

    if (event.key === 'Enter') {
      if (buffer.length >= 6 && gap < 120) {
        event.preventDefault();
        const code = buffer.trim();
        buffer = '';
        kirimKodeBarcode(code);
        return;
      }
      buffer = '';
      return;
    }

    if (event.key.length === 1 && !event.ctrlKey && !event.altKey && !event.metaKey) {
      if (tag === 'input' || tag === 'textarea') {
        if (gap < 50) buffer += event.key;
        else buffer = event.key;
      } else {
        if (gap < 80) buffer += event.key;
        else buffer = event.key;
      }
    }
  };

  window.addEventListener('keydown', onKeyDown);
  return () => window.removeEventListener('keydown', onKeyDown);
}
