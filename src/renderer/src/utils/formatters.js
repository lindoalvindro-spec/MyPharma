export const money = (value) => `Rp${Number(value || 0).toLocaleString('id-ID')}`;
export const formatNumber = (value) => Number(value || 0).toLocaleString('id-ID');

export const localISODate = (date = new Date()) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

export const formatDate = (iso) => {
  if (!iso) return '—';
  const [year, month, day] = String(iso).slice(0, 10).split('-');
  if (!year || !month || !day) return String(iso);
  return `${day}/${month}/${year.slice(-2)}`;
};

export const MONTH_NAMES = {
  '01': 'Januari',
  '02': 'Februari',
  '03': 'Maret',
  '04': 'April',
  '05': 'Mei',
  '06': 'Juni',
  '07': 'Juli',
  '08': 'Agustus',
  '09': 'September',
  '10': 'Oktober',
  '11': 'November',
  '12': 'Desember'
};

const PALETTES = [
  { color: '#dff5f1', accent: '#28a88c' },
  { color: '#e9efff', accent: '#7195e8' },
  { color: '#fff4db', accent: '#edae36' },
  { color: '#ffeded', accent: '#ed7474' },
  { color: '#e3f4fa', accent: '#4ca9c3' },
  { color: '#f0eaff', accent: '#9274cf' }
];

export function productVisual(product) {
  const hash = String(product?.idProduk || product?.namaProduk || '')
    .split('')
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const palette = PALETTES[hash % PALETTES.length];
  const cat = String(product?.kategori || '').toLowerCase();
  let icon = 'medical';
  if (cat.includes('vitamin') || cat.includes('suplemen')) icon = 'vitamin';
  else if (cat.includes('sirup') || cat.includes('batuk') || cat.includes('antiseptik')) icon = 'bottle';
  else if (cat.includes('analgesik') || cat.includes('antibiotik') || cat.includes('antiinflamasi') || cat.includes('obat')) {
    icon = 'capsule';
  }
  return { ...palette, icon };
}

/**
 * UC-07 E1: Membunyikan suara indikator peringatan beep offline via Web Audio API.
 */
export function playWarningBeep() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.24);
  } catch {
    // Abaikan jika audio device tidak tersedia
  }
}
