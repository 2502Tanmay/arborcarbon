import React, { useState, useEffect } from 'react';
import apiClient from '../api/client';
import Badge from '../components/Badge';
import Modal from '../components/Modal';
import { ROLE_LABELS } from '../utils/constants';

export default function Users() {
  const [users, setUsers] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('SURVEYOR');
  const [orgs, setOrgs] = useState([]);
  const [organizationId, setOrganizationId] = useState('');

  const loadUsers = () => {
    apiClient.get('/api/users').then((res) => setUsers(res.data));
  };

  useEffect(() => {
    loadUsers();
    apiClient.get('/api/organizations').then((res) => setOrgs(res.data)).catch(() => {});
  }, []);

  const handleCreate = async () => {
    try {
      await apiClient.post('/api/users', {
        fullName,
        email,
        password,
        role,
        organizationId: organizationId ? Number(organizationId) : null,
      });
      setModalOpen(false);
      loadUsers();
    } catch (e) {
      alert(e.message);
    }
  };

  return (
    <div>
      <div className="pagehead">
        <div>
          <h1>User Management</h1>
          <p>{users.length} account(s) in the register. Create users and assign roles.</p>
        </div>
        <button className="btn" onClick={() => setModalOpen(true)}>＋ New user</button>
      </div>

      <div className="card tw">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Organization</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td><b>{u.fullName}</b></td>
                <td>{u.email}</td>
                <td>{ROLE_LABELS[u.role] || u.role}</td>
                <td>{u.organizationName || '–'}</td>
                <td><Badge value={u.active ? 'ACTIVE' : 'ARCHIVED'} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal
        title="New User"
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={handleCreate}
      >
        <div className="f">
          <label>Full name *</label>
          <input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
        </div>
        <div className="f">
          <label>Email *</label>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div className="f">
          <label>Password *</label>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        <div className="row">
          <div className="f">
            <label>Role</label>
            <select value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="ADMIN">Administrator</option>
              <option value="ORG_MANAGER">Org Manager</option>
              <option value="SURVEYOR">Surveyor</option>
              <option value="VIEWER">Viewer</option>
            </select>
          </div>
          <div className="f">
            <label>Organization</label>
            <select value={organizationId} onChange={(e) => setOrganizationId(e.target.value)}>
              <option value="">Select organization</option>
              {orgs.map((o) => (
                <option key={o.id} value={o.id}>{o.name}</option>
              ))}
            </select>
          </div>
        </div>
      </Modal>
    </div>
  );
}
