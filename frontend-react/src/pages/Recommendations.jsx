import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import apiClient from '../api/client';
import Badge from '../components/Badge';
import KpiCard from '../components/KpiCard';
import { formatMass, formatDate } from '../utils/format';

const ACTION_LABELS = {
  REMOVE: 'Remove',
  REPLACE: 'Replace',
  MONITOR: 'Monitor',
};

export default function Recommendations() {
  const [data, setData] = useState(null);
  const [projects, setProjects] = useState([]);
  const [projectId, setProjectId] = useState('');
  const [action, setAction] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient.get('/api/projects').then((res) => setProjects(res.data)).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const url = projectId ? `/api/recommendations?project_id=${projectId}` : '/api/recommendations';
    apiClient.get(url)
      .then((res) => setData(res.data))
      .catch((e) => console.error(e))
      .finally(() => setLoading(false));
  }, [projectId]);

  if (loading || !data) return <div className="card">Loading recommendations...</div>;

  const s = data.summary;
  const candidates = (data.candidates || []).filter((c) => !action || c.action === action);
  const plan = data.plantingPlan || data.planting_plan || [];

  return (
    <div>
      <div className="pagehead">
        <div>
          <h1>Removal &amp; Replacement Recommendations</h1>
          <p>Tree-risk triage and replanting suggestions from the recorded health assessments</p>
        </div>
        <div>
          <select value={projectId} onChange={(e) => setProjectId(e.target.value)} style={{ width: 220 }}>
            <option value="">All projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="warnb">{data.method_note}</div>
      <p className="muted" style={{ marginTop: -6 }}>{data.scope_note}</p>

      <div className="grid kpis">
        <KpiCard label="Trees assessed" value={s.assessed_trees} />
        <KpiCard label="Recommend removal" value={s.remove} sub="score 10+" />
        <KpiCard label="Recommend replacement" value={s.replace} sub="score 6-9" />
        <KpiCard label="Monitor" value={s.monitor} sub="score 3-5" />
      </div>

      <div className="card mt">
        <div className="pagehead" style={{ marginBottom: 10 }}>
          <h2>Tree-level triage</h2>
          <div className="filters" style={{ marginBottom: 0 }}>
            <div>
              <label>Action</label>
              <select value={action} onChange={(e) => setAction(e.target.value)}>
                <option value="">All actions</option>
                <option value="REMOVE">Remove</option>
                <option value="REPLACE">Replace</option>
                <option value="MONITOR">Monitor</option>
              </select>
            </div>
          </div>
        </div>
        <div className="tw">
          <table>
            <thead>
              <tr>
                <th>Tree</th>
                <th>Species</th>
                <th>Project</th>
                <th>Condition</th>
                <th>Score</th>
                <th>Action</th>
                <th>Reasons</th>
                <th>Suggested replacement</th>
                <th>Carbon</th>
                <th>Assessed</th>
              </tr>
            </thead>
            <tbody>
              {candidates.map((c) => (
                <tr key={c.tree_id}>
                  <td><Link to={`/tree/${c.tree_id}`}><b>{c.tree_code}</b></Link></td>
                  <td>{c.species}</td>
                  <td>{c.project_name}</td>
                  <td><Badge value={c.overall_condition} /></td>
                  <td><b>{c.score}</b></td>
                  <td><span className={`badge b-${c.action}`}>{ACTION_LABELS[c.action] || c.action}</span></td>
                  <td className="muted" style={{ maxWidth: 260 }}>
                    <ul style={{ margin: 0, paddingLeft: 16 }}>
                      {(c.reasons || []).map((r) => <li key={r}>{r}</li>)}
                    </ul>
                  </td>
                  <td>
                    {c.replacement && c.replacement.scientific_name ? (
                      <div>
                        <b>{c.replacement.common_name || c.replacement.scientific_name}</b>
                        <div className="muted"><i>{c.replacement.scientific_name}</i></div>
                        <div className="qhint">{(c.replacement.reasons || []).join(' · ')}</div>
                      </div>
                    ) : (
                      <span className="muted">{c.replacement?.note || '–'}</span>
                    )}
                  </td>
                  <td>{formatMass(c.carbon_kg)}</td>
                  <td>{formatDate(c.assessed_at)}</td>
                </tr>
              ))}
              {!candidates.length && (
                <tr><td colSpan="10" className="muted">No trees currently need removal or replacement in this scope.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card mt">
        <h2>Planting plan (species diversity)</h2>
        <p className="muted">
          Guideline: no single species above 30% of the planted population. Rows marked <b>recommended</b> are
          either over-represented (plant something else) or native species not yet used in this scope.
        </p>
        <div className="tw">
          <table>
            <thead>
              <tr>
                <th>Species</th>
                <th>Family</th>
                <th>Native</th>
                <th>Trees</th>
                <th>Share</th>
                <th>Diversity flag</th>
                <th>Plant next?</th>
              </tr>
            </thead>
            <tbody>
              {plan.map((p) => (
                <tr key={p.species_id}>
                  <td><b>{p.common_name || p.scientific_name}</b><div className="muted"><i>{p.scientific_name}</i></div></td>
                  <td>{p.family || '–'}</td>
                  <td>{p.native == null ? '–' : p.native ? 'Yes' : 'No'}</td>
                  <td>{p.trees}</td>
                  <td>{p.share_pct}%</td>
                  <td>{p.over_represented ? <span className="badge b-UNHEALTHY">above 30%</span> : <span className="muted">within guideline</span>}</td>
                  <td>{p.recommended ? <span className="badge b-HEALTHY">recommended</span> : '–'}</td>
                </tr>
              ))}
              {!plan.length && (
                <tr><td colSpan="7" className="muted">No species records available.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
