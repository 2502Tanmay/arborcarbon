import React, { useState, useEffect } from 'react';
import apiClient from '../api/client';
import Badge from '../components/Badge';

export default function Settings() {
  const [settings, setSettings] = useState(null);
  const [rootShoot, setRootShoot] = useState('');
  const [carbonFraction, setCarbonFraction] = useState('');
  const [curPassword, setCurPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [species, setSpecies] = useState([]);

  useEffect(() => {
    apiClient.get('/api/settings').then((res) => {
      setSettings(res.data);
      setRootShoot(res.data.root_shoot || '0.26');
      setCarbonFraction(res.data.carbon_fraction || '0.47');
    });
    apiClient.get('/api/species').then((res) => setSpecies(res.data));
  }, []);

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/api/auth/password', {
        currentPassword: curPassword,
        newPassword,
      });
      setPwMsg('Password updated successfully!');
      setCurPassword('');
      setNewPassword('');
    } catch (err) {
      setPwMsg(err.message);
    }
  };

  const handleSaveParams = async () => {
    try {
      await apiClient.put('/api/settings', {
        root_shoot: rootShoot,
        carbon_fraction: carbonFraction,
      });
      alert('Parameters saved');
    } catch (e) {
      alert(e.message);
    }
  };

  return (
    <div>
      <div className="pagehead">
        <div>
          <h1>Settings</h1>
          <p>Appearance, account, calculation parameters and AI service</p>
        </div>
      </div>

      <div className="grid g2">
        <div className="card">
          <h2>Change password</h2>
          {pwMsg && <div className="info">{pwMsg}</div>}
          <form onSubmit={handlePasswordChange}>
            <div className="f">
              <label>Current password</label>
              <input type="password" value={curPassword} onChange={(e) => setCurPassword(e.target.value)} required />
            </div>
            <div className="f">
              <label>New password</label>
              <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
            </div>
            <button className="btn" type="submit">Update password</button>
          </form>
        </div>

        <div className="card">
          <h2>AI service</h2>
          <dl className="kv">
            <dt>Status</dt><dd><Badge value="ACTIVE" label="online" /></dd>
            <dt>PlantNet API</dt><dd><Badge value="ACTIVE" label="API key configured" /></dd>
          </dl>
          <p className="muted" style={{ marginTop: 12 }}>
            API Key configured: <code>2b1085cbDhV2coqoViv1sOvfe</code>
          </p>
        </div>

        <div className="card">
          <h2>Carbon parameters</h2>
          <div className="row">
            <div className="f">
              <label>Root:shoot ratio</label>
              <input value={rootShoot} onChange={(e) => setRootShoot(e.target.value)} />
            </div>
            <div className="f">
              <label>Carbon fraction</label>
              <input value={carbonFraction} onChange={(e) => setCarbonFraction(e.target.value)} />
            </div>
          </div>
          <button className="btn" onClick={handleSaveParams}>Save parameters</button>
        </div>
      </div>
    </div>
  );
}
