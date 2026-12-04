import React, { useState, useEffect } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import apiClient from '../api/client';
import KpiCard from '../components/KpiCard';
import { formatNumber, formatMass } from '../utils/format';
import { PALETTE } from '../utils/constants';

const tooltipStyle = {
  background: 'var(--card)',
  border: '1px solid var(--bd)',
  borderRadius: 8,
  color: 'var(--tx)',
};

function monthLabel(month) {
  if (!month) return '';
  const [y, m] = String(month).split('-');
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const idx = Number(m) - 1;
  return idx >= 0 && idx < 12 ? `${names[idx]} ${String(y).slice(2)}` : month;
}

export default function CarbonAnalytics() {
  const [data, setData] = useState(null);
  const [projects, setProjects] = useState([]);
  const [selectedProject, setSelectedProject] = useState('');

  useEffect(() => {
    apiClient.get('/api/projects').then((res) => setProjects(res.data)).catch(() => {});
  }, []);

  useEffect(() => {
    const url = selectedProject ? `/api/dashboard?project_id=${selectedProject}` : '/api/dashboard';
    apiClient.get(url).then((res) => setData(res.data)).catch((e) => console.error(e));
  }, [selectedProject]);

  if (!data) return <div className="card">Loading analytics...</div>;

  const k = data.kpis;
  const species = data.carbonBySpecies || [];
  const topSpecies = species.slice(0, 10);
  const trend = (data.sequestrationTrend || []).map((d) => ({ ...d, label: monthLabel(d.month) }));
  const carbonTotal = k.carbonKg || 1;

  return (
    <div>
      <div className="pagehead">
        <div>
          <h1>Carbon Analytics</h1>
          <p>Biomass, stored carbon and sequestration trends (model estimates)</p>
        </div>
        <div>
          <select
            value={selectedProject}
            onChange={(e) => setSelectedProject(e.target.value)}
            style={{ width: 220 }}
          >
            <option value="">All projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="warnb">
        All carbon values are <b>estimates</b> from allometric equations (Chave et al. 2014 Eq.7).
      </div>

      <div className="grid kpis mt">
        <KpiCard label="Total Biomass" value={formatMass(k.biomassKg)} sub="above + below ground" />
        <KpiCard label="Carbon Stored" value={formatMass(k.carbonKg)} />
        <KpiCard label="CO₂ Equivalent" value={formatMass(k.co2eKg)} />
        <KpiCard label="Annual Sequestration" value={`${formatMass(k.annualCo2eKg)}/yr`} />
        <KpiCard label="Carbon per tree" value={k.totalTrees ? formatMass(k.carbonKg / k.totalTrees) : '–'} />
      </div>

      <div className="grid g2 mt">
        <div className="card">
          <h2>Carbon stored by species</h2>
          {topSpecies.length ? (
            <ResponsiveContainer width="100%" height={Math.max(240, topSpecies.length * 38)}>
              <BarChart data={topSpecies} layout="vertical" margin={{ top: 4, right: 24, left: 8, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--bd)" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={(v) => formatMass(v)} />
                <YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatMass(v)} />
                <Bar dataKey="carbonKg" name="Carbon stored" radius={[0, 6, 6, 0]}>
                  {topSpecies.map((entry, i) => (
                    <Cell key={entry.name} fill={PALETTE[i % PALETTE.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : <p className="muted">No carbon calculations yet.</p>}
        </div>

        <div className="card">
          <h2>Share of stored carbon</h2>
          {topSpecies.length ? (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={topSpecies}
                  dataKey="carbonKg"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={95}
                  label={({ percent }) => `${Math.round((percent || 0) * 100)}%`}
                >
                  {topSpecies.map((entry, i) => (
                    <Cell key={entry.name} fill={PALETTE[i % PALETTE.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatMass(v)} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          ) : <p className="muted">No carbon calculations yet.</p>}
        </div>
      </div>

      <div className="card mt">
        <h2>Sequestration trend</h2>
        {trend.length ? (
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={trend} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--bd)" />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} width={70} tickFormatter={(v) => formatMass(v)} />
              <Tooltip contentStyle={tooltipStyle} formatter={(value, name) => (name === 'Annual CO₂e' ? formatMass(value) : value)} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line type="monotone" dataKey="annualCo2eKg" name="Annual CO₂e" stroke="#2f6b3c" strokeWidth={2} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="cumulativeTrees" name="Trees registered" stroke="#1f6a8a" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        ) : <p className="muted">No sequestration history yet.</p>}
      </div>

      <div className="card mt">
        <h2>Species Carbon Summary</h2>
        <div className="tw">
          <table>
            <thead>
              <tr>
                <th>Species</th>
                <th>Trees</th>
                <th>Biomass (kg)</th>
                <th>Carbon (kg)</th>
                <th>CO₂e (kg)</th>
                <th>Annual CO₂e (kg/yr)</th>
                <th>Share of carbon</th>
              </tr>
            </thead>
            <tbody>
              {species.map((s) => (
                <tr key={s.name}>
                  <td><b>{s.name}</b></td>
                  <td>{s.count}</td>
                  <td>{formatNumber(s.biomassKg)}</td>
                  <td>{formatNumber(s.carbonKg)}</td>
                  <td>{formatNumber(s.co2eKg)}</td>
                  <td>{formatNumber(s.annualCo2eKg)}</td>
                  <td>{formatNumber((s.carbonKg / carbonTotal) * 100, 1)}%</td>
                </tr>
              ))}
              {!species.length && (
                <tr><td colSpan="7" className="muted">No species carbon data in scope.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card mt">
        <h2>Trend by month</h2>
        <div className="tw">
          <table>
            <thead>
              <tr>
                <th>Month</th>
                <th>Annual CO₂e (kg/yr)</th>
                <th>Trees registered to date</th>
              </tr>
            </thead>
            <tbody>
              {trend.map((t) => (
                <tr key={t.month}>
                  <td>{t.month}</td>
                  <td>{formatNumber(t.annualCo2eKg, 2)}</td>
                  <td>{t.cumulativeTrees}</td>
                </tr>
              ))}
              {!trend.length && (
                <tr><td colSpan="3" className="muted">No registrations in scope yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card mt">
        <h2>Method</h2>
        <ul style={{ paddingLeft: 18, margin: 0, lineHeight: 1.7 }}>
          <li>AGB = 0.0673 × (ρ × DBH² × H)<sup>0.976</sup> kg (Chave et al. 2014, Eq. 7).</li>
          <li>BGB = AGB × root:shoot ratio; total biomass = AGB + BGB.</li>
          <li>Carbon = total biomass × carbon fraction; CO₂e = carbon × 44/12.</li>
          <li>Annual sequestration = biomass gain after one year of the species' assumed DBH growth, as CO₂e.</li>
          <li>Every calculation is stored with its parameters and a HIGH/MEDIUM/LOW data-quality tag.</li>
        </ul>
      </div>
    </div>
  );
}
