import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import apiClient from '../api/client';
import { useAuth } from '../context/AuthContext';
import { DEMO_USERS } from '../data/demo';
import { STAFF_ACCOUNTS, STAFF_PASSWORD } from '../data/staff';
import { ROLE_LABELS } from '../utils/constants';
import Icon from '../components/Icon';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showReset, setShowReset] = useState(false);
  const [staffEmail, setStaffEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [health, setHealth] = useState('checking');
  const { login, loginDemo } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('offline'))))
      .then((body) => {
        if (!cancelled) setHealth(body.status === 'UP' ? 'up' : 'down');
      })
      .catch(() => {
        if (!cancelled) setHealth('down');
      });
    return () => { cancelled = true; };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiClient.post('/api/auth/login', { email, password });
      login(res.data.token, res.data.user);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const staffSignIn = async (account) => {
    setError('');
    setLoading(true);
    setEmail(account.email);
    setPassword(STAFF_PASSWORD);
    try {
      const res = await apiClient.post('/api/auth/login', {
        email: account.email,
        password: STAFF_PASSWORD,
      });
      login(res.data.token, res.data.user);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const useDemo = (demoUser) => {
    loginDemo(demoUser);
    // Wait for the provider state to commit, otherwise the route guard still sees a signed-out user.
    setTimeout(() => navigate('/dashboard', { replace: true }), 0);
  };

  const selectedStaff = STAFF_ACCOUNTS.find((u) => u.email === staffEmail);

  return (
    <div className="auth auth-page">
      <header className="auth-bar">
        <div className="auth-bar-brand">
          <span className="brand-mark" aria-hidden="true"><Icon name="leaf" size={18} /></span>
          <span className="brand-name">ArborCarbon</span>
          <span className="auth-bar-sep" aria-hidden="true" />
          <span className="auth-bar-sub">Urban tree and carbon register</span>
        </div>
        <div className="auth-bar-links">
          <Link to="/register">Create an account</Link>
        </div>
      </header>

      <main className="auth-main">
        <section className="auth-intro">
          <h1>Trees surveyed in Pune and Pimpri-Chinchwad, with the carbon they hold</h1>
          <p>
            Every street and park tree has a record: species, girth, height, health, the photographs
            taken on site and the carbon estimate calculated from them.
          </p>
          <p>
            Accounts belong to a municipal corporation. Your register administrator issues one and
            sets what you can edit.
          </p>
          <p className={`auth-status ${health}`}>
            <span className="auth-status-dot" aria-hidden="true" />
            {health === 'checking' && 'Checking the register database'}
            {health === 'up' && 'Register database connected'}
            {health === 'down' && 'Register database not responding'}
          </p>
        </section>

        <section className="auth-card">
          <h2>Sign in</h2>
          <p className="auth-card-sub">Use the work email your corporation registered.</p>

          {error && <div className="err" role="alert">{error}</div>}

          <form onSubmit={handleSubmit} noValidate>
            <div className="f">
              <label htmlFor="email">Work email</label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="username"
                spellCheck="false"
                required
              />
            </div>

            <div className="f">
              <div className="auth-label-row">
                <label htmlFor="password">Password</label>
                <button
                  type="button"
                  className="auth-forgot"
                  onClick={() => setShowReset((v) => !v)}
                  aria-expanded={showReset}
                  aria-controls="reset-help"
                >
                  Forgot password?
                </button>
              </div>
              <div className="auth-pass">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="auth-reveal"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-pressed={showPassword}
                  aria-controls="password"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            {showReset && (
              <p className="auth-help" id="reset-help">
                Password resets are handled by your corporation's register administrator. Write to
                them from the email address on your account.
              </p>
            )}

            <button type="submit" className="btn auth-submit" disabled={loading} aria-busy={loading}>
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          <details className="auth-demo">
            <summary>Test accounts for this installation</summary>
            <div className="auth-demo-body">
              <p>
                Seeded by <span className="mono">seed_real_data.py</span>. Shared password:{' '}
                <b className="mono">{STAFF_PASSWORD}</b>
              </p>
              <label className="auth-select-label" htmlFor="staff-account">Staff account</label>
              <select
                id="staff-account"
                value={staffEmail}
                onChange={(e) => setStaffEmail(e.target.value)}
              >
                <option value="">Choose a staff member</option>
                {STAFF_ACCOUNTS.map((u) => (
                  <option key={u.email} value={u.email}>
                    {u.fullName} · {ROLE_LABELS[u.role]} · {u.organizationName}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn sec2 sm"
                disabled={!selectedStaff || loading}
                onClick={() => staffSignIn(selectedStaff)}
              >
                {selectedStaff ? `Sign in as ${selectedStaff.fullName}` : 'Choose an account first'}
              </button>
              <button
                type="button"
                className="auth-demo-alt"
                onClick={() => useDemo(DEMO_USERS[0])}
              >
                Open the offline demo dataset instead
              </button>
            </div>
          </details>
        </section>
      </main>

      <footer className="auth-foot">
        <span>ArborCarbon · Pune Municipal Corporation and Pimpri-Chinchwad Municipal Corporation</span>
        <span>Maharashtra, India</span>
      </footer>
    </div>
  );
}
