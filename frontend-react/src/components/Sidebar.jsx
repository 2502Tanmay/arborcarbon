import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { NAV_ITEMS } from '../utils/constants';
import Icon from './Icon';

const STORAGE_KEY = 'utc_sidebar_collapsed';

export default function Sidebar({ isOpen, onClose }) {
  const { user } = useAuth();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(STORAGE_KEY) === '1');
  let lastGroup = null;

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, collapsed ? '1' : '0');
  }, [collapsed]);

  return (
    <aside
      className={`side ${isOpen ? 'open' : ''} ${collapsed ? 'collapsed' : ''}`}
      id="sidebar"
      aria-label="Main navigation"
    >
      <div className="brand">
        <span className="brand-mark" aria-hidden="true"><Icon name="leaf" size={19} /></span>
        <div className="brand-text">
          <div className="brand-name">ArborCarbon</div>
          <small>Urban Tree &amp; Carbon Platform</small>
        </div>
        <button type="button" className="side-close" onClick={onClose} aria-label="Close navigation">
          <Icon name="close" size={16} />
        </button>
      </div>

      <nav className="nav">
        {NAV_ITEMS.map((item) => {
          if (item.roles && (!user || !item.roles.includes(user.role))) return null;
          const heading = item.group !== lastGroup ? item.group : null;
          lastGroup = item.group;
          return (
            <React.Fragment key={item.path}>
              {heading && <div className="sec">{heading}</div>}
              <NavLink
                to={item.path}
                onClick={onClose}
                className={({ isActive }) => (isActive ? 'active' : '')}
                title={collapsed ? item.label : undefined}
                aria-label={collapsed ? item.label : undefined}
              >
                <Icon name={item.icon} />
                <span className="nav-label">{item.label}</span>
              </NavLink>
            </React.Fragment>
          );
        })}
      </nav>

      <button
        type="button"
        className="side-toggle"
        onClick={() => setCollapsed((v) => !v)}
        aria-pressed={collapsed}
        title={collapsed ? 'Expand navigation' : 'Collapse navigation'}
      >
        <Icon name={collapsed ? 'right' : 'left'} size={14} />
        <span className="nav-label">{collapsed ? 'Expand' : 'Collapse'}</span>
      </button>
    </aside>
  );
}
