import React, { useState, useEffect } from 'react';
import apiClient from '../api/client';
import Badge from '../components/Badge';
import Modal from '../components/Modal';

export default function Organizations() {
  const [orgs, setOrgs] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [contactEmail, setContactEmail] = useState('');

  const loadOrgs = () => {
    apiClient.get('/api/organizations').then((res) => setOrgs(res.data));
  };

  useEffect(() => {
    loadOrgs();
  }, []);

  const handleCreate = async () => {
    try {
      await apiClient.post('/api/organizations', { name, city, contactEmail });
      setModalOpen(false);
      loadOrgs();
    } catch (e) {
      alert(e.message);
    }
  };

  return (
    <div>
      <div className="pagehead">
        <div>
          <h1>Organizations</h1>
          <p>Manage tenant organizations</p>
        </div>
        <button className="btn" onClick={() => setModalOpen(true)}>＋ New organization</button>
      </div>

      <div className="card tw">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>City</th>
              <th>Contact Email</th>
              <th>Users</th>
              <th>Projects</th>
              <th>Trees</th>
            </tr>
          </thead>
          <tbody>
            {orgs.map((o) => (
              <tr key={o.id}>
                <td><b>{o.name}</b></td>
                <td>{o.city || '–'}</td>
                <td>{o.contactEmail || '–'}</td>
                <td>{o.users}</td>
                <td>{o.projects}</td>
                <td>{o.trees}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal
        title="New Organization"
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={handleCreate}
      >
        <div className="f">
          <label>Name *</label>
          <input value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div className="row">
          <div className="f">
            <label>City</label>
            <input value={city} onChange={(e) => setCity(e.target.value)} />
          </div>
          <div className="f">
            <label>Contact Email</label>
            <input type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} />
          </div>
        </div>
      </Modal>
    </div>
  );
}
