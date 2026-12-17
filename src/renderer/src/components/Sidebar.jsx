import { Icon } from './Icon.jsx';
import { Logo } from './Logo.jsx';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
  { id: 'pos', label: 'Kasir / POS', icon: 'pos' },
  { id: 'inventory', label: 'Inventaris', icon: 'inventory' },
  { id: 'report', label: 'Laporan', icon: 'report' },
  { id: 'accounts', label: 'Kelola Akun', icon: 'accounts' }
];

export function Sidebar({ page, role, onPage, onLogout }) {
  return (
    <aside className="sidebar">
      <Logo compact />
      <nav>
        {NAV_ITEMS.filter((item) => role === 'Pengelola' || item.id !== 'accounts').map((item) => (
          <button
            key={item.id}
            className={page === item.id ? 'active' : ''}
            onClick={() => onPage(item.id)}
            title={item.label}
          >
            <span>
              <Icon name={item.icon} size={20} />
            </span>
            <small>{item.label}</small>
          </button>
        ))}
      </nav>
      <button className="side-logout" onClick={onLogout}>
        <Icon name="logout" size={20} />
        <small>Keluar</small>
      </button>
    </aside>
  );
}
