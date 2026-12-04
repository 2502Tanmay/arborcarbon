import React, { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import InstallPrompt from './InstallPrompt';
import { useAuth } from '../context/AuthContext';
import { DEMO_META } from '../data/demo';

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { isDemo } = useAuth();

  useEffect(() => {
    if (!sidebarOpen) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setSidebarOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sidebarOpen]);

  return (
    <div className="layout">
      <a className="skip" href="#main">Skip to main content</a>
      {sidebarOpen && (
        <button
          type="button"
          className="side-scrim"
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="main">
        <Header onToggleMenu={() => setSidebarOpen((v) => !v)} menuOpen={sidebarOpen} />
        {isDemo && (
          <div className="banner">
            <b>Demo session.</b>
            <span>
              Figures come from the demo dataset, not MySQL. Sign in with a real account to read the live database.
              Last sync {DEMO_META.lastSync}.
            </span>
          </div>
        )}
        <InstallPrompt />
        <main className="content" id="main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
