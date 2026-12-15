import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { CalendarDays, LayoutDashboard, LogOut, Menu, Pin, PinOff, Plus, UserCog, X, ShieldCheck } from 'lucide-react';
import Logo from './Logo.jsx';
import { useAuth } from '../lib/auth.jsx';
import { assetUrl } from '../lib/api.js';
import { initials } from '../lib/format.js';
import { useToast } from './ui.jsx';

export function RequireOrg() {
  const { isOrg, isAdmin } = useAuth(); const loc = useLocation();
  if (isOrg) return <Outlet />;
  if (isAdmin) return <Navigate to="/admin" replace />;
  return <Navigate to="/login" replace state={{ from: loc.pathname + loc.search }} />;
}
export function RequireAdmin() {
  const { isAdmin } = useAuth();
  return isAdmin ? <Outlet /> : <Navigate to="/admin/login" replace />;
}

export function AppShell() {
  const { org, logout } = useAuth(); const [open, setOpen] = useState(false); const loc = useLocation(); const nav = useNavigate(); const toast = useToast();
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => setOpen(false), [loc.pathname]);
  const out = async () => { await logout(); toast.success('You have been logged out.'); nav('/login'); };
  return (
    <div className={`shell ${collapsed ? 'collapsed' : ''}`}>
      <header className="topbar">
        <Logo theme="dark" size={34} />
        <button className="btn btn-ghost btn-icon" style={{ color: '#fff' }} aria-label="Open menu" onClick={() => setOpen(true)}><Menu /></button>
      </header>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Main navigation">
        <div className="row between brand">
          <Logo theme="dark" size={38} mark={collapsed} />
          <button className="btn btn-ghost btn-icon sidebar-x" style={{ color: '#fff', display: open ? 'inline-flex' : 'none' }} aria-label="Close menu" onClick={() => setOpen(false)}><X /></button>
        </div>
        <button className="sidebar-collapse btn btn-ghost btn-icon" type="button" aria-label={collapsed ? 'Pin sidebar' : 'Unpin sidebar'} title={collapsed ? 'Pin sidebar' : 'Unpin sidebar'} aria-pressed={!collapsed} onClick={() => setCollapsed((value) => !value)}>
          {collapsed ? <Pin size={18} /> : <PinOff size={18} />}
        </button>
        <Link to="/events/new" className="btn btn-primary sidebar-create" title="Create event" style={{ marginInline: 4 }}><Plus size={18} /><span>Create event</span></Link>
        <nav className="nav">
          <NavLink to="/dashboard" title="Dashboard"><LayoutDashboard size={19} /><span>Dashboard</span></NavLink>
          <NavLink to="/events" end title="My events"><CalendarDays size={19} /><span>My events</span></NavLink>
          <NavLink to="/profile" title="Organization"><UserCog size={19} /><span>Organization</span></NavLink>
        </nav>
        <div className="foot">
          <div className="org-chip"><div className="avatar">{org?.logoUrl ? <img src={assetUrl(org.logoUrl)} alt="" /> : initials(org?.name)}</div>
            <div style={{ minWidth: 0 }}><div className="truncate" style={{ fontWeight: 650 }}>{org?.name}</div><small className="truncate" style={{ display: 'block' }}>{org?.email}</small></div></div>
          <button className="btn btn-ghost sidebar-logout" style={{ color: '#fff', justifyContent: 'flex-start' }} title="Log out" onClick={out}><LogOut size={18} /><span>Log out</span></button>
        </div>
      </aside>
      <main className="main"><Outlet /></main>
    </div>
  );
}

export function AdminShell() {
  const { logout, session } = useAuth(); const nav = useNavigate();
  return (
    <div style={{ minHeight: '100dvh' }}>
      <header style={{ background: 'var(--forest)', padding: '12px clamp(16px,3vw,40px)' }} className="row between wrap">
        <div className="row"><Logo theme="dark" size={36} /><span className="badge aqua"><ShieldCheck size={13} />Platform admin</span></div>
        <div className="row"><span className="small hide-sm" style={{ color: '#b9d3c1' }}>{session?.email}</span>
          <button className="btn btn-ghost btn-sm" style={{ color: '#fff' }} onClick={async () => { await logout(); nav('/admin/login'); }}><LogOut size={16} />Log out</button></div>
      </header>
      <main className="main" style={{ margin: '0 auto' }}><Outlet /></main>
    </div>
  );
}
