import { useEffect, useState } from 'react';
import { Icon } from '../../components/Icon.jsx';
import { Badge, Modal, PageHead, Stat } from '../../components/CommonUI.jsx';

/**
 * <<boundary>> AkunForm (UC-02 — Khusus Pengelola)
 * Terhubung penuh ke AkunManager di Electron Main Process via window.myPharmaAPI.akun.
 */
export function AkunForm({ currentUser, onToast }) {
  const [accounts, setAccounts] = useState([]);
  const [mode, setMode] = useState(null); // 'add' | 'edit' | 'password'
  const [selected, setSelected] = useState(null);
  const [namaLengkap, setNamaLengkap] = useState('');
  const [username, setUsername] = useState('');
  const [role, setRole] = useState('Karyawan');
  const [status, setStatus] = useState('Aktif');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const loadAccounts = async () => {
    const res = await window.myPharmaAPI.akun.list();
    if (res.ok) setAccounts(res.data || []);
    else onToast({ tone: 'danger', text: res.message });
  };

  useEffect(() => {
    loadAccounts();
  }, []);

  const openForm = (nextMode, account = null) => {
    setMode(nextMode);
    setSelected(account);
    setNamaLengkap(account?.namaLengkap || '');
    setUsername(account?.username || '');
    setRole(account?.role || 'Karyawan');
    setStatus(account?.status || 'Aktif');
    setPassword('');
    setConfirmation('');
    setError('');
  };

  const klikSimpan = async () => {
    setError('');
    if (mode !== 'password' && (!namaLengkap.trim() || !username.trim())) {
      return setError('Nama lengkap dan username wajib diisi.');
    }
    if ((mode === 'add' || mode === 'password') && password.length < 6) {
      return setError('Password minimal 6 karakter.');
    }
    if ((mode === 'add' || mode === 'password') && password !== confirmation) {
      return setError('Password dan konfirmasi password harus sama.');
    }

    let res;
    if (mode === 'add') {
      res = await window.myPharmaAPI.akun.create({
        namaLengkap: namaLengkap.trim(),
        username: username.trim(),
        passwordAwal: password,
        role
      });
    } else if (mode === 'edit') {
      res = await window.myPharmaAPI.akun.update({
        idAkun: selected.idAkun,
        namaLengkap: namaLengkap.trim(),
        username: username.trim(),
        role,
        status
      });
    } else {
      res = await window.myPharmaAPI.akun.update({
        idAkun: selected.idAkun,
        passwordBaru: password
      });
    }

    if (!res.ok) {
      setError(res.message);
      return;
    }

    onToast({ tone: 'success', text: res.message });
    setMode(null);
    await loadAccounts();
  };

  const toggleStatus = async (account) => {
    const nextStatus = account.status === 'Aktif' ? 'Nonaktif' : 'Aktif';
    const res = await window.myPharmaAPI.akun.update({
      idAkun: account.idAkun,
      status: nextStatus
    });
    if (!res.ok) {
      onToast({ tone: 'danger', text: res.message });
      return;
    }
    onToast({ tone: 'success', text: res.message });
    await loadAccounts();
  };

  const managerCount = accounts.filter((a) => a.role === 'Pengelola').length;
  const employeeCount = accounts.filter((a) => a.role === 'Karyawan').length;
  const activeCount = accounts.filter((a) => a.status === 'Aktif').length;

  return (
    <>
      <PageHead
        title="Kelola Akun"
        subtitle="Atur data, peran, dan status akun pengguna (khusus Pengelola)"
        action={
          <button className="btn primary" onClick={() => openForm('add')}>
            <Icon name="plus" size={17} /> Tambah Akun
          </button>
        }
      />

      <div className="stats-grid two">
        <Stat
          label="Total Akun"
          value={String(accounts.length)}
          note={`${managerCount} pengelola · ${employeeCount} karyawan`}
          tone="blue"
        />
        <Stat
          label="Akun Aktif"
          value={String(activeCount)}
          note={`${accounts.length - activeCount} akun nonaktif`}
          tone="mint"
        />
      </div>

      <section className="card data-card">
        <table>
          <thead>
            <tr>
              <th>ID Akun</th>
              <th>Nama Lengkap</th>
              <th>Username</th>
              <th>Peran</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {accounts.map((acc) => (
              <tr key={acc.idAkun}>
                <td>
                  <code>{acc.idAkun}</code>
                </td>
                <td>
                  <div className="account-name">
                    <span>
                      {acc.namaLengkap
                        .split(' ')
                        .map((w) => w[0])
                        .slice(0, 2)
                        .join('')}
                    </span>
                    <b>
                      {acc.namaLengkap}
                      {acc.username === currentUser?.username && <small>Sesi Aktif</small>}
                    </b>
                  </div>
                </td>
                <td>
                  <code>@{acc.username}</code>
                </td>
                <td>
                  <Badge tone={acc.role === 'Pengelola' ? 'info' : 'neutral'}>{acc.role}</Badge>
                </td>
                <td>
                  <Badge tone={acc.status === 'Aktif' ? 'safe' : 'neutral'}>{acc.status}</Badge>
                </td>
                <td>
                  <div className="row-actions icon-actions">
                    <button className="icon-btn" onClick={() => openForm('edit', acc)} title="Ubah akun">
                      <Icon name="edit" size={17} />
                    </button>
                    <button className="icon-btn" onClick={() => openForm('password', acc)} title="Reset password">
                      <Icon name="key" size={17} />
                    </button>
                    <button
                      className={`icon-btn ${acc.status === 'Nonaktif' ? '' : 'danger-action'}`}
                      onClick={() => toggleStatus(acc)}
                      title={acc.status === 'Nonaktif' ? 'Aktifkan akun' : 'Nonaktifkan akun'}
                    >
                      <Icon name={acc.status === 'Nonaktif' ? 'publish' : 'unpublish'} size={17} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {mode && (
        <Modal
          title={mode === 'add' ? 'Tambah Akun' : mode === 'edit' ? 'Ubah Akun' : 'Reset Password'}
          onClose={() => setMode(null)}
        >
          <div className="form-grid">
            {mode !== 'password' && (
              <>
                <label className="field">
                  Nama Lengkap
                  <input
                    value={namaLengkap}
                    onChange={(e) => setNamaLengkap(e.target.value)}
                    placeholder="Contoh: Siti Aminah"
                  />
                </label>
                <label className="field">
                  Username
                  <input
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Contoh: siti_kasir"
                  />
                </label>
                <label className="field">
                  Peran
                  <select value={role} onChange={(e) => setRole(e.target.value)}>
                    <option value="Karyawan">Karyawan</option>
                    <option value="Pengelola">Pengelola</option>
                  </select>
                </label>
                {mode === 'edit' && (
                  <label className="field">
                    Status
                    <select value={status} onChange={(e) => setStatus(e.target.value)}>
                      <option value="Aktif">Aktif</option>
                      <option value="Nonaktif">Nonaktif</option>
                    </select>
                  </label>
                )}
              </>
            )}

            {(mode === 'add' || mode === 'password') && (
              <>
                <label className="field">
                  Password {mode === 'add' ? 'Awal' : 'Baru'}
                  <div className="password-field">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan password"
                    />
                    <button type="button" onClick={() => setShowPassword((s) => !s)}>
                      <Icon name={showPassword ? 'eye' : 'eyeOff'} size={17} />
                    </button>
                  </div>
                </label>
                <label className="field">
                  Konfirmasi Password
                  <div className="password-field">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={confirmation}
                      onChange={(e) => setConfirmation(e.target.value)}
                      placeholder="Ulangi password"
                    />
                    <button type="button" onClick={() => setShowPassword((s) => !s)}>
                      <Icon name={showPassword ? 'eye' : 'eyeOff'} size={17} />
                    </button>
                  </div>
                </label>
              </>
            )}
          </div>

          {error && (
            <div className="form-error">
              <Icon name="x" size={15} />
              {error}
            </div>
          )}

          <div className="modal-actions">
            <button className="btn secondary" onClick={() => setMode(null)}>
              Batal
            </button>
            <button className="btn primary" onClick={klikSimpan}>
              Simpan
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
