import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { NAV_ITEMS, ROLE_LABELS } from '../utils/constants';
import { DEMO_USERS, DEMO_META } from '../data/demo';
import Icon from './Icon';

/** Resolve the nav entry for the current URL, including detail routes. */
function currentNav(pathname) {
  const exact = NAV_ITEMS.find((item) => item.path === pathname);
  if (exact) return exact;
  if (pathname.startsWith('/tree/')) {
    return { label: 'Tree details', group: 'Data', path: '/inventory' };
  }
  if (pathname.startsWith('/assess')) {
    return { label: 'Tree Assessment', group: 'Field work', path: '/assess' };
  }
  if (pathname.startsWith('/trees/edit')) {
    return { label: 'Edit tree', group: 'Field work', path: '/trees/new' };
  }
  return { label: 'Dashboard', group: 'Overview', path: '/dashboard' };
}

export default function Header({ onToggleMenu, menuOpen }) {
  const { user, logout, isDemo, switchDemoUser } = useAuth();
  const [theme, setTheme] = useState(document.documentElement.dataset.theme || 'light');
  const [helpOpen, setHelpOpen] = useState(false);
  const helpRef = useRef(null);
  const location = useLocation();
  const nav = currentNav(location.pathname);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('utc_theme', theme);
  }, [theme]);

  useEffect(() => {
    if (!helpOpen) return undefined;
    const onDown = (e) => {
      if (helpRef.current && !helpRef.current.contains(e.target)) setHelpOpen(false);
    };
    const onKey = (e) => { if (e.key === 'Escape') setHelpOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [helpOpen]);

  useEffect(() => setHelpOpen(false), [location.pathname]);

  return (
    <header className="top">
      <button
        type="button"
        className="btn ghost menu-btn"
        onClick={onToggleMenu}
        aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
        aria-expanded={menuOpen}
        aria-controls="sidebar"
      >
        <Icon name={menuOpen ? 'close' : 'menu'} size={18} />
      </button>

      <nav className="crumb-block" aria-label="Breadcrumb">
        <div className="crumb">
          <span>ArborCarbon</span>
          <span aria-hidden="true">/</span>
          <span>{nav.group}</span>
          <span aria-hidden="true">/</span>
          <span className="crumb-current">{nav.label}</span>
        </div>
        <div className="crumb-title">{nav.label}</div>
      </nav>

      <div className="sp" />

      <span className="top-meta hide-md">Last synced {DEMO_META.lastSync}</span>

      <div className="top-tools" ref={helpRef}>
        <Link className="icon-btn" to="/recommendations" title="Open recommendations" aria-label="Open recommendations">
          <Icon name="bell" size={16} />
        </Link>
        <button
          type="button"
          className="icon-btn"
          onClick={() => setHelpOpen((v) => !v)}
          aria-expanded={helpOpen}
          aria-label="Help"
          title="Help"
        >
          <Icon name="help" size={16} />
        </button>
        {helpOpen && (
          <div className="help-pop" role="dialog" aria-label="Help">
            <b>How ArborCarbon works</b>
            <ol>
              <li>Register a tree, or identify it from photos with AI assistance.</li>
              <li>Record the health assessment checklist.</li>
              <li>Carbon and CO₂e are calculated from the measurements and species parameters.</li>
              <li>Review impact, recommendations and reports per project.</li>
            </ol>
            <p className="muted">Carbon and CO₂ values are model estimates. Data quality is tagged HIGH, MEDIUM or LOW per calculation.</p>
            <Link to="/reports" className="btn sm ghost">Open reports</Link>
          </div>
        )}
      </div>

      <button
        type="button"
        className="btn ghost sm hide-sm"
        onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        aria-pressed={theme === 'dark'}
        title="Switch between light and dark"
      >
        <Icon name="theme" size={14} />
        <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
      </button>

      {isDemo ? (
        <label className="top-user top-switch hide-sm">
          <span>Signed in as</span>
          <select
            className="top-select"
            value={user.id}
            onChange={(e) => switchDemoUser(e.target.value)}
            aria-label="Switch demo user to test a role"
          >
            {DEMO_USERS.map((u) => (
              <option key={u.id} value={u.id}>
                {u.fullName} · {ROLE_LABELS[u.role]}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <span className="top-user hide-sm">
          <b>{user?.fullName}</b>
          <span>{user?.organizationName || 'All organizations'} · {ROLE_LABELS[user?.role] || user?.role}</span>
        </span>
      )}

      <button type="button" className="btn sec2 sm" onClick={logout} title="Sign out">
        <Icon name="logout" size={14} />
        <span className="hide-sm">Sign out</span>
      </button>
    </header>
  );
}
