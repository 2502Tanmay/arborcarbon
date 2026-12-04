import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import apiClient from '../api/client';

export default function Register() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [organizationId, setOrganizationId] = useState('');
  const [orgs, setOrgs] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    apiClient.get('/api/public/organizations')
      .then((res) => setOrgs(res.data))
      .catch((e) => setError(e.message));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await apiClient.post('/api/auth/register', {
        fullName,
        email,
        password,
        organizationId: Number(organizationId),
      });
      navigate('/login');
    } catch (err) {
      setError(err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth">
      <div className="card">
        <div className="flex" style={{ marginBottom: 14 }}>
          <svg width="38" height="38" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="12" fill="#167a47" />
            <path d="M12 5c-3 3-5 5-5 8a5 5 0 0 0 10 0c0-3-2-5-5-8z" fill="#fff" />
          </svg>
          <div>
            <h1>ArborCarbon</h1>
            <span className="muted">AI-Based Urban Tree & Carbon Assessment</span>
          </div>
        </div>

        <h2>Create your account</h2>
        {error && <div className="err">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="f">
            <label>Full name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
          </div>
          <div className="f">
            <label>Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="f">
            <label>Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <div className="f">
            <label>Organization</label>
            <select
              value={organizationId}
              onChange={(e) => setOrganizationId(e.target.value)}
              required
            >
              <option value="">Select organization</option>
              {orgs.map((o) => (
                <option key={o.id} value={o.id}>{o.name}</option>
              ))}
            </select>
          </div>
          <p className="muted" style={{ fontSize: 12 }}>
            New accounts start as <b>Viewer</b>. An administrator or manager can upgrade your role.
          </p>
          <button
            type="submit"
            className="btn"
            style={{ width: '100%', justifyContent: 'center' }}
            disabled={loading}
          >
            {loading ? 'Registering...' : 'Register'}
          </button>
        </form>

        <p style={{ textAlign: 'center', marginTop: 14 }}>
          <Link to="/login">Already have an account? Sign in</Link>
        </p>
      </div>
    </div>
  );
}
