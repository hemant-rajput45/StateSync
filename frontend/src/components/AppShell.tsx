import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import {
  Activity, BarChart3, ChevronDown, Command, FolderKanban, LayoutDashboard,
  LifeBuoy, LogOut, Menu, Search, Settings, Shield, Sparkles, Sun, Moon, Monitor, X,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import { useAuthStore } from '../store/useAuthStore';
import { useSyncStore } from '../store/useSyncStore';

const NAV_ITEMS = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
  { label: 'Workspaces', to: '/workspaces?view=list', icon: FolderKanban },
  { label: 'Analytics', to: '/analytics', icon: BarChart3 },
  { label: 'Activity', to: '/activity', icon: Activity },
  { label: 'Recovery Center', to: '/recovery', icon: LifeBuoy },
];

export function AppShell({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const online = useNetworkStatus();
  const syncing = useSyncStore((state) => state.isSyncing);
  const pending = useSyncStore((state) => state.pendingCount);
  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState(new URLSearchParams(location.search).get('search') ?? '');
  const [theme, setTheme] = useState<'dark' | 'light' | 'system'>(() => {
    try { return (localStorage.getItem('statesync_theme') as 'dark' | 'light' | 'system') || 'dark'; }
    catch { return 'dark'; }
  });
  const [profileOpen, setProfileOpen] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const media = window.matchMedia('(prefers-color-scheme: light)');
    const applyResolvedTheme = () => {
      document.documentElement.dataset.colorTheme = theme === 'system'
        ? (media.matches ? 'light' : 'dark')
        : theme;
    };
    applyResolvedTheme();
    try { localStorage.setItem('statesync_theme', theme); } catch { /* Keep the selected theme for this session. */ }
    if (theme === 'system') media.addEventListener('change', applyResolvedTheme);
    return () => media.removeEventListener('change', applyResolvedTheme);
  }, [theme]);

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    navigate(`/workspaces?view=list${query.trim() ? `&search=${encodeURIComponent(query.trim())}` : ''}`);
    setMenuOpen(false);
  };
  const signOut = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="app-shell min-h-screen text-slate-100">
      <aside className={`app-sidebar ${menuOpen ? 'is-open' : ''}`}>
        <Link to="/workspaces" className="brand-lockup" onClick={() => setMenuOpen(false)}>
          <span className="brand-mark"><Command size={20} strokeWidth={2.3} /></span>
          <span><b>statesync</b><small>WORKSPACE CLOUD</small></span>
          <button className="mobile-menu-close" type="button" aria-label="Close menu" onClick={(event) => { event.preventDefault(); setMenuOpen(false); }}><X size={18} /></button>
        </Link>
        <div className="sidebar-label">WORKSPACE</div>
        <nav className="sidebar-nav" aria-label="Main navigation">
          {NAV_ITEMS.map(({ label, to, icon: Icon }, index) => {
            const active = label === 'Dashboard'
              ? location.pathname === '/dashboard' || (location.pathname === '/workspaces' && new URLSearchParams(location.search).get('view') !== 'list')
              : label === 'Workspaces'
                ? location.pathname === '/workspaces' && new URLSearchParams(location.search).get('view') === 'list'
                : location.pathname === to;
            return <Link key={`${label}-${index}`} to={to} onClick={() => setMenuOpen(false)} className={`sidebar-link ${active ? 'active' : ''}`}><Icon size={18} /><span>{label}</span>{label === 'Recovery Center' && <span className="nav-dot" />}</Link>;
          })}
        </nav>
        <div className="sidebar-label sidebar-label-spaced">PREFERENCES</div>
        <Link to="/settings" onClick={() => setMenuOpen(false)} className={`sidebar-link ${location.pathname === '/settings' ? 'active' : ''}`}><Settings size={18} /><span>Settings</span></Link>
        <div className="sidebar-spacer" />
        <div className="sidebar-plan"><div className="plan-icon"><Sparkles size={17} /></div><b>Your work, in sync.</b><p>Every change saved. Every session ready when you are.</p><Link to="/recovery">Explore recovery <span>→</span></Link></div>
        <div className="sidebar-user"><div className="avatar">{user?.fullName?.slice(0, 1).toUpperCase() ?? 'U'}</div><div className="sidebar-user-copy"><b>{user?.fullName ?? 'Your account'}</b><span>{user?.email ?? 'Signed in'}</span></div><button type="button" className="icon-button" aria-label="Sign out" onClick={signOut}><LogOut size={16} /></button></div>
      </aside>
      {menuOpen && <button className="sidebar-scrim" aria-label="Close menu" onClick={() => setMenuOpen(false)} />}
      <div className="app-main">
        <header className="topbar">
          <button type="button" className="mobile-menu-button icon-button" aria-label="Open menu" onClick={() => setMenuOpen(true)}><Menu size={19} /></button>
          <form className="global-search" onSubmit={submitSearch} role="search"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search workspaces..." aria-label="Search workspaces" /><kbd>⌘ K</kbd></form>
          <div className="topbar-right">
            <div className={`connection-pill ${online ? 'is-online' : 'is-offline'}`}><span className="connection-light" />{online ? 'Online' : 'Offline'}<span className="connection-divider" />{syncing ? 'Syncing…' : pending > 0 ? `${pending} pending` : 'All synced'}</div>
            <label className="theme-select-wrap"><span className="sr-only">Theme preference</span><select className="theme-select" value={theme} onChange={(event) => setTheme(event.target.value as 'dark' | 'light' | 'system')} aria-label="Theme preference"><option value="dark">Dark</option><option value="light">Light</option><option value="system">System</option></select>{theme === 'light' ? <Sun size={14} /> : theme === 'system' ? <Monitor size={14} /> : <Moon size={14} />}</label>
            <div className="profile-menu-wrap"><button type="button" className="topbar-profile" aria-haspopup="menu" aria-expanded={profileOpen} onClick={() => setProfileOpen((open) => !open)}><div className="avatar avatar-small">{user?.fullName?.slice(0, 1).toUpperCase() ?? 'U'}</div><ChevronDown size={14} /><span className="sr-only">Open profile menu</span></button>{profileOpen && <div className="profile-menu" role="menu"><div className="profile-menu-identity"><b>{user?.fullName ?? 'Your account'}</b><span>{user?.email ?? 'Signed in'}</span></div><Link role="menuitem" to="/settings" onClick={() => setProfileOpen(false)}><Settings size={14} /> Profile and settings</Link><button type="button" role="menuitem" onClick={signOut}><LogOut size={14} /> Sign out</button></div>}</div>
          </div>
        </header>
        <main className="page-content">{children}</main>
        <footer className="app-footer"><span><Shield size={13} /> Your work is encrypted and saved continuously.</span><span>StateSync · SNH ’26</span></footer>
      </div>
    </div>
  );
}

