import { useState } from 'react';
import { Icon } from '../../components/Icon.jsx';
import { Logo } from '../../components/Logo.jsx';

/**
 * <<boundary>> LoginForm (UC-01)
 * Tampilan 1:1 sesuai desain Figma split-screen My Pharma.
 */
export function LoginForm({ onLoginSuccess }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [databaseError, setDatabaseError] = useState(false);

  const klikMasuk = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await window.myPharmaAPI.auth.login(username.trim(), password);
      if (res.ok) {
        await onLoginSuccess(res.user);
      } else if (res.dbError) {
        setDatabaseError(true);
        setError(res.message || 'Gagal terhubung ke basis data lokal');
      } else {
        setUsername('');
        setPassword('');
        setError(res.message || 'Username atau password salah');
      }
    } catch {
      setDatabaseError(true);
      setError('Gagal terhubung ke basis data lokal');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-page">
      <section className="login-brand">
        <Logo />
        <div className="login-copy">
          <span className="eyebrow">SISTEM APOTEK TERPADU</span>
          <h1>
            Kelola apotek dengan
            <br />
            <em>lebih tenang.</em>
          </h1>
          <p>
            Transaksi cepat, persediaan akurat, dan laporan yang rapi—semuanya tersedia secara lokal.
          </p>
          <div className="login-features">
            <span>
              <Icon name="check" size={16} /> Data tersimpan lokal
            </span>
            <span>
              <Icon name="check" size={16} /> Tetap aktif tanpa internet
            </span>
          </div>
        </div>
        <div className="brand-orbit">
          <div className="medical-plus">+</div>
        </div>
        <small>© 2026 Apotek Lindo Farma</small>
      </section>

      <section className="login-form-wrap">
        <form className="login-card" onSubmit={klikMasuk}>
          <div className="status-pill">
            <i /> Sistem offline siap digunakan
          </div>
          <h2>Selamat Datang</h2>
          <p>Masuk ke akun My Pharma Anda</p>

          <label>
            Username
            <div className="input-box">
              <Icon name="user" size={19} />
              <input
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setError('');
                }}
                placeholder="Masukkan username"
                autoFocus
              />
            </div>
          </label>

          <label>
            Password
            <div className="input-box">
              <span className="password-dot">•</span>
              <input
                type={show ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError('');
                }}
                placeholder="Masukkan password"
              />
              <button
                type="button"
                onClick={() => setShow(!show)}
                title={show ? 'Sembunyikan password' : 'Tampilkan password'}
              >
                <Icon name={show ? 'eye' : 'eyeOff'} size={18} />
              </button>
            </div>
          </label>

          {error && (
            <div className="form-error">
              <Icon name="x" size={15} />
              {error}
              {databaseError && <small>Tutup aplikasi dan hubungi teknisi</small>}
            </div>
          )}

          <button className="btn primary wide" type="submit" disabled={loading || databaseError}>
            {loading ? 'Memverifikasi…' : 'Masuk'} {!loading && <Icon name="chevron" size={18} />}
          </button>

          <div className="demo-access">
            <span>Akses login</span>
            <button
              type="button"
              onClick={() => {
                setUsername('admin');
                setPassword('123456');
                setError('');
              }}
            >
              <b>Pengelola</b>
              <small>admin · 123456</small>
            </button>
            <button
              type="button"
              onClick={() => {
                setUsername('karyawan');
                setPassword('123456');
                setError('');
              }}
            >
              <b>Karyawan</b>
              <small>karyawan · 123456</small>
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
