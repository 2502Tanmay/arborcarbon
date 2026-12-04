import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import apiClient, { downloadReport } from '../api/client';
import Icon from '../components/Icon';
import { REPORT_TYPES } from '../utils/constants';
import { formatDate } from '../utils/format';

const TYPE_INFO = {
  INVENTORY: {
    description: 'One row per tree with species, location, status, measurements and stored carbon.',
    columns: ['Tree code', 'Scientific / common name', 'Project', 'City / area', 'Status', 'Health', 'Height', 'DBH', 'Measured on', 'Carbon'],
  },
  SPECIES_DIVERSITY: {
    description: 'Species composition with share of the population, average size and carbon.',
    columns: ['Species', 'Family', 'Trees', 'Share %', 'Avg DBH', 'Avg height', 'Carbon', 'Native'],
  },
  HEALTH: {
    description: 'Latest health assessment per tree with the checklist conditions and assessor.',
    columns: ['Tree code', 'Species', 'Project', 'Overall', 'Leaf', 'Branch', 'Trunk', 'Pest', 'Disease', 'Assessed by', 'Assessed at'],
  },
  BIOMASS: {
    description: 'Above- and below-ground biomass with carbon, CO2e and data quality per tree.',
    columns: ['Tree code', 'Species', 'Project', 'ABG', 'BGB', 'Total biomass', 'Carbon', 'CO2e', 'Data quality'],
  },
  CARBON_STORAGE: {
    description: 'Stored carbon and CO2e with the wood density, method and parameters used.',
    columns: ['Tree code', 'Species', 'Project', 'Total biomass', 'Carbon', 'CO2e', 'Wood density', 'Method', 'Quality'],
  },
  ANNUAL_SEQUESTRATION: {
    description: 'Estimated annual CO2e uptake per tree with the growth increment and estimated age.',
    columns: ['Tree code', 'Species', 'Project', 'Annual CO2e', 'Carbon stored', 'DBH', 'DBH growth', 'Estimated age'],
  },
  PROJECT_PERFORMANCE: {
    description: 'Progress against each project target with total and average carbon.',
    columns: ['Project', 'Status', 'Target trees', 'Registered trees', 'Progress %', 'Carbon', 'CO2e', 'Avg carbon/tree'],
  },
};

export default function Reports() {
  const [projects, setProjects] = useState([]);
  const [selectedProject, setSelectedProject] = useState('');
  const [history, setHistory] = useState([]);
  const [busy, setBusy] = useState('');
  const [since, setSince] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  const loadHistory = () => {
    apiClient.get('/api/reports').then((res) => setHistory(res.data)).catch(() => {});
  };

  useEffect(() => {
    apiClient.get('/api/projects').then((res) => setProjects(res.data)).catch(() => {});
    loadHistory();
  }, []);

  const selectedProjectName = selectedProject
    ? projects.find((p) => String(p.id) === String(selectedProject))?.name
    : null;

  const visibleHistory = history.filter((h) => {
    if (selectedProject && String(h.project_id) !== String(selectedProject)) return false;
    if (since && String(h.generated_at || '').slice(0, 10) < since) return false;
    if (typeFilter && h.report_type !== typeFilter) return false;
    return true;
  });

  const handleDownload = async (type, fmt) => {
    setBusy(`${type}-${fmt}`);
    try {
      await downloadReport(type, fmt, selectedProject || null);
      loadHistory();
    } catch (e) {
      alert(e.message);
    } finally {
      setBusy('');
    }
  };

  return (
    <div>
      <div className="pagehead">
        <div>
          <h1>Reports</h1>
          <p>Download PDF, Excel and CSV reports with calculation methods and data quality</p>
        </div>
      </div>

      <div className="card">
        <div className="row">
          <div className="f">
            <label>Scope</label>
            <select value={selectedProject} onChange={(e) => setSelectedProject(e.target.value)}>
              <option value="">All projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div className="f">
            <label>Active scope</label>
            <input readOnly value={selectedProjectName || 'All projects'} />
          </div>
        </div>
        <div className="info">
          Each report uses its own dataset, honours the scope above, and ends with a
          <b> Methods &amp; data quality</b> section (Chave 2014 allometry, root:shoot, carbon fraction,
          CO₂e conversion and the HIGH/MEDIUM/LOW quality distribution).
        </div>
      </div>

      <div className="card mt report-hero">
        <div>
          <span className="tag tag-model">Model estimates</span>
          <h2>Environmental Impact Report</h2>
          <p className="muted">
            Trees, carbon stored, CO₂ equivalent, annual sequestration, health, species diversity, area
            coverage, goals and recommendations for the selected scope, with methodology and data-quality
            notes. Opens the report view; use <b>Print / PDF</b> there to export it.
          </p>
        </div>
        <div className="flex">
          <Link to="/impact" className="btn"><Icon name="leaf" size={14} /> Open report</Link>
        </div>
      </div>

      <div className="grid g2 mt">
        {REPORT_TYPES.map(({ key, label }) => {
          const info = TYPE_INFO[key];
          return (
            <div key={key} className="card">
              <h3>{label}</h3>
              <p className="muted" style={{ marginTop: 0 }}>{info?.description}</p>
              <div className="flex" style={{ gap: 6, marginBottom: 12 }}>
                {(info?.columns || []).map((c) => (
                  <span key={c} className="chip" style={{ fontWeight: 500 }}>{c}</span>
                ))}
              </div>
              <div className="flex">
                {['PDF', 'XLSX', 'CSV'].map((fmt) => (
                  <button
                    key={fmt}
                    className="btn sm sec2"
                    disabled={busy === `${key}-${fmt}`}
                    onClick={() => handleDownload(key, fmt)}
                  >
                    {busy === `${key}-${fmt}` ? 'Preparing…' : fmt}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className="card mt">
        <div className="section-head">
          <h2>Recent downloads</h2>
          <span className="hint">filtered by scope and date</span>
        </div>
        <div className="filters">
          <div>
            <label htmlFor="rep-since">From date</label>
            <input id="rep-since" type="date" value={since} onChange={(e) => setSince(e.target.value)} />
          </div>
          <div>
            <label htmlFor="rep-project">Project</label>
            <select id="rep-project" value={selectedProject} onChange={(e) => setSelectedProject(e.target.value)}>
              <option value="">All projects</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="rep-type">Report type</label>
            <select id="rep-type" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
              <option value="">All types</option>
              {REPORT_TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
            </select>
          </div>
          <div>
            <label>&nbsp;</label>
            <button type="button" className="btn ghost" onClick={() => { setSince(''); setTypeFilter(''); }}>Clear filters</button>
          </div>
        </div>
        <div className="tw">
          <table>
            <thead>
              <tr>
                <th>When</th>
                <th>Report</th>
                <th>Scope</th>
                <th>Format</th>
                <th>By</th>
              </tr>
            </thead>
            <tbody>
              {visibleHistory.map((h) => (
                <tr key={h.id}>
                  <td>{formatDate(h.generated_at)}</td>
                  <td>{h.report_type}</td>
                  <td>{h.project_name || 'All projects'}</td>
                  <td>{h.format}</td>
                  <td>{h.generated_by_name}</td>
                </tr>
              ))}
              {!visibleHistory.length && (
                <tr><td colSpan="5" className="muted">
                  {history.length ? 'No downloads match these filters.' : 'No reports downloaded yet.'}
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
