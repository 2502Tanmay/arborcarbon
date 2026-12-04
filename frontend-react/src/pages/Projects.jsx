import React, { useState, useEffect } from 'react';
import apiClient, { downloadReport } from '../api/client';
import Badge from '../components/Badge';
import Modal from '../components/Modal';
import { useAuth } from '../context/AuthContext';
import { formatMass } from '../utils/format';

export default function Projects() {
  const [projects, setProjects] = useState([]);
  const [organizations, setOrganizations] = useState([]);
  const [organizationId, setOrganizationId] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editId, setEditId] = useState(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [city, setCity] = useState('');
  const [area, setArea] = useState('');
  const [targetTreeCount, setTargetTreeCount] = useState('');
  const [status, setStatus] = useState('ACTIVE');
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState(null);
  const [surveyors, setSurveyors] = useState([]);
  const [assignedIds, setAssignedIds] = useState(new Set());

  const { user } = useAuth();
  const isMgr = user && ['ADMIN', 'ORG_MANAGER'].includes(user.role);

  const loadProjects = () => {
    apiClient.get('/api/projects').then((res) => setProjects(res.data));
  };

  useEffect(() => {
    loadProjects();
    if (user?.role === 'ADMIN') {
      apiClient.get('/api/organizations')
        .then((res) => setOrganizations(res.data))
        .catch((err) => alert(err.message));
    }
  }, [user?.role]);

  const openNew = () => {
    setEditId(null);
    setOrganizationId(organizations.length ? String(organizations[0].id) : '');
    setName('');
    setDescription('');
    setCity('');
    setArea('');
    setTargetTreeCount('');
    setStatus('ACTIVE');
    setIsModalOpen(true);
  };

  const openEdit = (p) => {
    setEditId(p.id);
    setName(p.name);
    setDescription(p.description || '');
    setCity(p.city || '');
    setArea(p.area || '');
    setTargetTreeCount(p.targetTreeCount || '');
    setStatus(p.status || 'ACTIVE');
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    if (user?.role === 'ADMIN' && !organizationId && !editId) {
      alert('Please select an organization for this project.');
      return;
    }

    const payload = {
      ...(user?.role === 'ADMIN' ? { organizationId: Number(organizationId) } : {}),
      name,
      description,
      city,
      area,
      targetTreeCount: targetTreeCount ? Number(targetTreeCount) : null,
      status,
    };
    if (editId) {
      await apiClient.put(`/api/projects/${editId}`, payload);
    } else {
      await apiClient.post('/api/projects', payload);
    }
    setIsModalOpen(false);
    loadProjects();
  };

  const handleDelete = async (id) => {
    if (window.confirm('Delete this project? This cannot be undone.')) {
      try {
        await apiClient.delete(`/api/projects/${id}`);
        loadProjects();
      } catch (err) {
        alert(err.message);
      }
    }
  };

  const openAssign = async (p) => {
    setSelectedProject(p);
    const usersRes = await apiClient.get('/api/users');
    const orgSurveyors = usersRes.data.filter((u) => u.role === 'SURVEYOR' && u.organizationId === p.organizationId);
    setSurveyors(orgSurveyors);
    setAssignedIds(new Set(p.surveyors.map((s) => s.id)));
    setAssignModalOpen(true);
  };

  const toggleSurveyor = async (surveyorId) => {
    if (assignedIds.has(surveyorId)) {
      await apiClient.delete(`/api/projects/${selectedProject.id}/surveyors/${surveyorId}`);
      assignedIds.delete(surveyorId);
    } else {
      await apiClient.post(`/api/projects/${selectedProject.id}/surveyors`, { surveyor_id: surveyorId });
      assignedIds.add(surveyorId);
    }
    setAssignedIds(new Set(assignedIds));
    loadProjects();
  };

  return (
    <div>
      <div className="pagehead">
        <div>
          <h1>Projects</h1>
          <p>Manage tree survey projects, surveyors and progress</p>
        </div>
        {isMgr && (
          <button className="btn" onClick={openNew}>＋ New project</button>
        )}
      </div>

      {projects.length > 0 && (() => {
        const target = projects.reduce((s, p) => s + (p.targetTreeCount || 0), 0);
        const registered = projects.reduce((s, p) => s + (p.registered || 0), 0);
        const approved = projects.reduce((s, p) => s + (p.approved || 0), 0);
        const carbon = projects.reduce((s, p) => s + (Number(p.carbonKg) || 0), 0);
        const completion = target ? Math.round((registered / target) * 1000) / 10 : null;
        return (
          <div className="grid kpis mb">
            <div className="card kpi"><span className="l">Projects</span><span className="v">{projects.length}</span><span className="s">{projects.filter((p) => p.status === 'ACTIVE').length} active</span></div>
            <div className="card kpi"><span className="l">Target trees</span><span className="v">{target || '–'}</span><span className="s">across projects with a target</span></div>
            <div className="card kpi accent"><span className="l">Registered trees</span><span className="v">{registered}</span><span className="s">{completion == null ? 'no target set' : `${completion}% of target`}</span></div>
            <div className="card kpi"><span className="l">Approved</span><span className="v">{approved}</span><span className="s">review complete</span></div>
            <div className="card kpi"><span className="l">Carbon stored</span><span className="v">{formatMass(carbon)}</span><span className="s">model estimate</span></div>
          </div>
        );
      })()}

      <div className="card tw">
        <table>
          <thead>
            <tr>
              <th>Project</th>
              <th>Location</th>
              <th>Status</th>
              <th>Registered</th>
              <th>Approved</th>
              <th>Pending</th>
              <th>Carbon</th>
              <th>Surveyors</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {projects.map((p) => (
              <tr key={p.id}>
                <td><b>{p.name}</b></td>
                <td>{[p.area, p.city].filter(Boolean).join(', ') || '–'}</td>
                <td><Badge value={p.status} /></td>
                <td style={{ minWidth: 130 }}>
                  {p.registered}{p.targetTreeCount ? ` / ${p.targetTreeCount}` : ''}
                  {p.targetTreeCount ? (
                    <div className="progress progress-sm" title={`${Math.round((p.registered / p.targetTreeCount) * 1000) / 10}% of target`}>
                      <i style={{ width: `${Math.min(100, (p.registered / p.targetTreeCount) * 100)}%` }} />
                    </div>
                  ) : null}
                </td>
                <td>{p.approved}</td>
                <td>{p.pending}</td>
                <td>{formatMass(p.carbonKg)}</td>
                <td>
                  {p.surveyors.map((s) => (
                    <span key={s.id} className="chip" style={{ marginRight: 4 }}>{s.fullName}</span>
                  ))}
                </td>
                <td className="flex">
                  <button className="btn sm ghost" onClick={() => downloadReport('PROJECT_PERFORMANCE', 'PDF', p.id)}>PDF report</button>
                  {isMgr && (
                    <>
                      <button className="btn sm sec2" onClick={() => openEdit(p)}>Edit</button>
                      <button className="btn sm sec2" onClick={() => openAssign(p)}>Surveyors</button>
                      <button className="btn sm danger" onClick={() => handleDelete(p.id)}>Delete</button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal
        title={editId ? 'Edit project' : 'New project'}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSave}
      >
        {user?.role === 'ADMIN' && !editId && (
          <div className="f">
            <label>Organization *</label>
            <select value={organizationId} onChange={(e) => setOrganizationId(e.target.value)} required>
              <option value="">Select organization</option>
              {organizations.map((org) => (
                <option key={org.id} value={org.id}>{org.name}</option>
              ))}
            </select>
          </div>
        )}
        <div className="f">
          <label>Project name *</label>
          <input value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div className="f">
          <label>Description</label>
          <textarea rows="2" value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div className="row">
          <div className="f">
            <label>City</label>
            <input value={city} onChange={(e) => setCity(e.target.value)} />
          </div>
          <div className="f">
            <label>Area</label>
            <input value={area} onChange={(e) => setArea(e.target.value)} />
          </div>
        </div>
        <div className="row">
          <div className="f">
            <label>Target tree count</label>
            <input type="number" value={targetTreeCount} onChange={(e) => setTargetTreeCount(e.target.value)} />
          </div>
          <div className="f">
            <label>Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="PLANNED">PLANNED</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="ARCHIVED">ARCHIVED</option>
            </select>
          </div>
        </div>
      </Modal>

      <Modal
        title={`Surveyors - ${selectedProject?.name}`}
        isOpen={assignModalOpen}
        onClose={() => setAssignModalOpen(false)}
      >
        <div>
          {surveyors.length ? (
            surveyors.map((s) => (
              <label key={s.id} className="chk" style={{ marginBottom: 8 }}>
                <input
                  type="checkbox"
                  checked={assignedIds.has(s.id)}
                  onChange={() => toggleSurveyor(s.id)}
                />
                {s.fullName} <span className="muted">({s.email})</span>
              </label>
            ))
          ) : (
            <p className="muted">No surveyors found in this organization.</p>
          )}
        </div>
      </Modal>
    </div>
  );
}
