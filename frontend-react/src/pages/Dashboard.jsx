import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer, LineChart, Line, BarChart, Bar, Cell,
  PieChart, Pie, XAxis, YAxis, CartesianGrid, Tooltip,
} from 'recharts';
import apiClient from '../api/client';
import Badge from '../components/Badge';
import Icon from '../components/Icon';
import TreeMap from '../components/TreeMap';
import { useAuth } from '../context/AuthContext';
import { formatNumber, formatMass, formatDate } from '../utils/format';
import { HEALTH_COLORS, speciesColor } from '../utils/constants';
import { DEMO_TREES, DEMO_PROJECTS, DEMO_ASSESSMENTS, DEMO_META } from '../data/demo';

const tooltipStyle = {
  background: 'var(--card)',
  border: '1px solid var(--bd)',
  borderRadius: 4,
  fontSize: 12,
  color: 'var(--tx)',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function monthLabel(month) {
  if (!month) return '';
  const [y, m] = String(month).split('-');
  const idx = Number(m) - 1;
  return idx >= 0 && idx < 12 ? `${MONTHS[idx]} ${String(y).slice(2)}` : String(month);
}

/** Aggregate the demo rows into the same shape the API returns. */
function buildDemoDashboard(trees, allTrees) {
  const byCount = (rows) => {
    const map = new Map();
    rows.forEach((t) => map.set(t.commonName, (map.get(t.commonName) || 0) + 1));
    return Array.from(map, ([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
  };
  const healthNames = ['HEALTHY', 'MODERATE', 'UNHEALTHY', 'CRITICAL', 'Not assessed'];
  const carbonKg = trees.reduce((s, t) => s + t.carbonKg, 0);
  const biomassKg = trees.reduce((s, t) => s + t.biomassKg, 0);
  const co2eKg = trees.reduce((s, t) => s + t.co2eKg, 0);
  const annual = trees.reduce((s, t) => s + t.annualCo2eKg, 0);

  const speciesDistribution = byCount(trees);
  const carbonBySpecies = speciesDistribution.map((row) => ({
    name: row.name,
    carbonKg: trees.filter((t) => t.commonName === row.name).reduce((s, t) => s + t.carbonKg, 0),
  }));

  const months = Array.from(new Set(trees.map((t) => String(t.registeredAt).slice(0, 7)))).sort();
  const registeredOverTime = months.map((month) => ({
    month,
    count: trees.filter((t) => String(t.registeredAt).slice(0, 7) === month).length,
  }));
  const sequestrationTrend = months.map((month) => {
    const upTo = trees.filter((t) => String(t.registeredAt).slice(0, 7) <= month);
    return {
      month,
      annualCo2eKg: upTo.reduce((s, t) => s + t.annualCo2eKg, 0),
      cumulativeTrees: upTo.length,
    };
  });

  const projectDistribution = DEMO_PROJECTS
    .filter((p) => trees.some((t) => t.projectId === p.id))
    .map((p) => ({ name: p.name, count: trees.filter((t) => t.projectId === p.id).length }));

  const scopeIds = new Set(trees.map((t) => t.id));
  return {
    demo: true,
    kpis: {
      totalTrees: trees.length,
      totalSpecies: new Set(trees.map((t) => t.commonName)).size,
      healthy: trees.filter((t) => t.health === 'HEALTHY').length,
      unhealthy: trees.filter((t) => t.health === 'UNHEALTHY' || t.health === 'CRITICAL').length,
      biomassKg,
      carbonKg,
      co2eKg,
      annualCo2eKg: annual,
    },
    healthDistribution: healthNames.map((name) => ({
      name,
      count: trees.filter((t) => (t.health || 'Not assessed') === name).length,
    })),
    speciesDistribution,
    carbonBySpecies,
    registeredOverTime,
    sequestrationTrend,
    projectDistribution,
    recentAssessments: DEMO_ASSESSMENTS.filter((a) => scopeIds.has(a.treeId)),
    recentRegistrations: trees.slice(0, 5).map((t) => ({
      id: t.id, treeCode: t.treeCode, commonName: t.commonName,
      projectName: t.projectName, status: t.status,
    })),
    projects: DEMO_PROJECTS
      .filter((p) => trees.some((t) => t.projectId === p.id))
      .map((p) => {
        const rows = trees.filter((t) => t.projectId === p.id);
        const pct = p.targetTreeCount ? Math.round((rows.length / p.targetTreeCount) * 100) : null;
        return {
          id: p.id, name: p.name, status: p.status, trees: rows.length,
          targetTreeCount: p.targetTreeCount,
          progressPct: pct,
          carbonKg: rows.reduce((s, t) => s + t.carbonKg, 0),
        };
      }),
    insights: [
      speciesDistribution.length
        ? (() => {
          const share = Math.round((speciesDistribution[0].count / trees.length) * 100);
          return share > 30
            ? `${speciesDistribution[0].name} is the most common species (${share}% of trees), above the 30% single-species guideline (10-20-30 rule). Diversify planting.`
            : `${speciesDistribution[0].name} is the most common species (${share}% of trees), inside the 30% single-species guideline (10-20-30 rule).`;
        })()
        : 'No species recorded yet.',
      `${trees.filter((t) => t.health === 'UNHEALTHY' || t.health === 'CRITICAL').length} tree(s) (${
        trees.length ? Math.round((trees.filter((t) => t.health === 'UNHEALTHY' || t.health === 'CRITICAL').length / trees.length) * 100) : 0
      }%) are unhealthy or critical.`,
      `Average carbon stored per tree: ${formatMass(carbonKg / trees.length)} (estimate).`,
      ...(allTrees.length > trees.length
        ? [`${allTrees.length - trees.length} more tree(s) sit outside this scope in the demo dataset.`]
        : []),
    ],
    geo: trees.filter((t) => t.latitude != null).map((t) => ({
      id: t.id, lat: t.latitude, lng: t.longitude, health: t.health,
      treeCode: t.treeCode, species: t.commonName, project: t.projectName,
      meta: `${formatMass(t.carbonKg)} C (est.)`,
    })),
  };
}

function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite">
      <div className="pagehead"><div style={{ width: '100%' }}><div className="skel skel-line" /><div className="skel skel-line short" /></div></div>
      <div className="grid kpis">
        {[0, 1, 2, 3].map((i) => <div key={i} className="card skel skel-kpi" />)}
      </div>
      <div className="grid g2 mt">
        <div className="card skel skel-block" />
        <div className="card skel skel-block" />
      </div>
      <p className="muted mt">Loading the inventory dashboard…</p>
    </div>
  );
}

function AttentionList({ trees }) {
  const pending = trees.filter((t) => t.status === 'SUBMITTED').length;
  const noPhoto = trees.filter((t) => !t.hasPhoto).length;
  const poorGps = trees.filter((t) => Number(t.gpsAccuracyM) > 15).length;
  const critical = trees.filter((t) => t.health === 'CRITICAL').length;
  const items = [
    pending && { k: 'Approve', n: `${pending} submission(s) await review`, to: '/inventory?status=SUBMITTED' },
    noPhoto && { k: 'Photo', n: `${noPhoto} tree(s) have no usable photograph`, to: '/inventory' },
    poorGps && { k: 'GPS', n: `${poorGps} tree(s) have accuracy worse than 15 m`, to: '/map' },
    critical && { k: 'Health', n: `${critical} tree(s) are critical`, to: '/recommendations' },
  ].filter(Boolean);

  return (
    <div className="card">
      <div className="section-head">
        <h2>Needs attention</h2>
        <span className="hint">From the current scope</span>
      </div>
      {items.length ? (
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {items.map((i) => (
            <li key={i.k} style={{ borderTop: '1px solid var(--bd)', padding: '7px 0' }}>
              <Link to={i.to} className="spread" style={{ textDecoration: 'none', color: 'inherit' }}>
                <span>{i.n}</span>
                <span className="chip">{i.k}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">Nothing pending in this scope.</p>
      )}
    </div>
  );
}

export default function Dashboard() {
  const { user, isDemo } = useAuth();
  const [apiData, setApiData] = useState(null);
  const [projects, setProjects] = useState([]);
  const [scope, setScope] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (isDemo) return;
    apiClient.get('/api/projects').then((res) => setProjects(res.data)).catch(() => {});
  }, [isDemo]);

  useEffect(() => {
    if (isDemo || scope === 'demo') { setLoading(false); return undefined; }
    let cancelled = false;
    setLoading(true);
    setError('');
    const url = scope ? `/api/dashboard?project_id=${scope}` : '/api/dashboard';
    apiClient
      .get(url)
      .then((res) => !cancelled && setApiData(res.data))
      .catch((e) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [scope, reload]);

  const scopedDemoTrees = useMemo(() => {
    if (user?.role === 'ADMIN') return DEMO_TREES;
    return DEMO_TREES.filter((t) => t.organizationId === user?.organizationId);
  }, [user]);

  const demoAll = useMemo(() => buildDemoDashboard(scopedDemoTrees, scopedDemoTrees), [scopedDemoTrees]);
  const demoData = useMemo(() => {
    if (!scope.startsWith('demo:')) return demoAll;
    const projectId = Number(scope.split(':')[1]);
    return buildDemoDashboard(scopedDemoTrees.filter((t) => t.projectId === projectId), scopedDemoTrees);
  }, [scope, demoAll, scopedDemoTrees]);

  const usingDemo = scope.startsWith('demo:') || Boolean(error) || isDemo;
  const attentionTrees = scope.startsWith('demo:')
    ? scopedDemoTrees.filter((t) => String(t.projectId) === scope.split(':')[1])
    : (usingDemo ? scopedDemoTrees : []);
  const data = usingDemo ? (scope === 'demo' ? demoAll : demoData) : apiData;

  const exportCsv = () => {
    if (!data) return;
    const rows = [
      ['Metric', 'Value', 'Note'],
      ['Total trees', data.kpis.totalTrees, 'submitted and approved'],
      ['Species', data.kpis.totalSpecies, 'identified'],
      ['Healthy', data.kpis.healthy, ''],
      ['Unhealthy', data.kpis.unhealthy, 'unhealthy and critical'],
      ['Total biomass (kg)', Number(data.kpis.biomassKg).toFixed(1), 'above and below ground'],
      ['Carbon stored (kg)', Number(data.kpis.carbonKg).toFixed(1), 'estimated, Chave 2014'],
      ['CO2e (kg)', Number(data.kpis.co2eKg).toFixed(1), 'estimated'],
      ['Annual CO2e (kg/yr)', Number(data.kpis.annualCo2eKg).toFixed(1), 'estimated'],
      [],
      ['Species', 'Trees', 'Carbon kg (estimated)'],
      ...data.speciesDistribution.map((s) => [
        s.name,
        s.count,
        (data.carbonBySpecies.find((c) => c.name === s.name)?.carbonKg || 0).toFixed(1),
      ]),
      [],
      ['Project', 'Status', 'Trees', 'Target', 'Carbon kg (estimated)'],
      ...(data.projects || []).map((p) => [p.name, p.status, p.trees, p.targetTreeCount || '', Number(p.carbonKg).toFixed(1)]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `arborcarbon-dashboard-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading && !data) return <DashboardSkeleton />;
  if (!data) {
    return (
      <div className="card">
        <h2>Unable to load tree data</h2>
        <p className="muted">{error || 'The backend did not return dashboard data.'}</p>
        <div className="flex mt">
          <button type="button" className="btn" onClick={() => setReload((v) => v + 1)}>Retry</button>
          <button type="button" className="btn ghost" onClick={() => setScope('demo')}>Open the demo dataset</button>
          <Link className="btn ghost" to="/inventory">Go back</Link>
        </div>
      </div>
    );
  }

  const k = data.kpis;
  const overTime = (data.registeredOverTime || []).map((d) => ({ ...d, label: monthLabel(d.month) }));
  const trend = (data.sequestrationTrend || []).map((d) => ({ ...d, label: monthLabel(d.month) }));
  const geoPoints = (data.geo || []).map((g) => ({
    id: g.id, lat: Number(g.lat), lng: Number(g.lng), health: g.health,
    code: g.treeCode, species: g.species, project: g.project, meta: g.meta,
  }));
  const scopeLabel = scope.startsWith('demo:') || scope === 'demo'
    ? 'Demo dataset'
    : scope
      ? (projects.find((p) => String(p.id) === String(scope))?.name || 'Selected project')
      : 'All projects in scope';

  return (
    <div>
      <div className="pagehead">
        <div>
          <h1>Urban forestry and carbon dashboard</h1>
          <p>
            Live inventory, GIS and sequestration analytics from the database. Counts include submitted and
            approved trees. Carbon figures are Chave et al. 2014 model estimates, not measurements.
          </p>
        </div>
        <div className="pagehead-actions">
          <label style={{ margin: 0 }}>
            <span className="muted" style={{ fontSize: 10.5 }}>Scope</span>
            <select value={scope} onChange={(e) => setScope(e.target.value)} style={{ width: 230 }}>
              <option value="">All projects (live)</option>
              <option value="demo">All projects (demo dataset, 12 trees)</option>
              {DEMO_PROJECTS.filter((p) => scopedDemoTrees.some((t) => t.projectId === p.id)).map((p) => (
                <option key={`d${p.id}`} value={`demo:${p.id}`}>Demo · {p.name}</option>
              ))}
              {projects.map((p) => (
                <option key={p.id} value={p.id}>Live · {p.name}</option>
              ))}
            </select>
          </label>
          <Link to="/trees/new" className="btn"><Icon name="plus" size={14} /> Register tree</Link>
          <button type="button" className="btn ghost" onClick={exportCsv}><Icon name="download" size={14} /> Export CSV</button>
        </div>
      </div>

      {(usingDemo || error) && (
        <div className="warnb">
          {error
            ? `Backend offline (${error}). Showing the demo dataset labelled below, not MySQL rows.`
            : `Reading the demo dataset for ${scopeLabel.toLowerCase()}. Tree UTC-2026-000002 matches the live AB row; the other eleven are demo rows.`}
        </div>
      )}

      <div className="grid kpis mt">
        <div className="card kpi accent"><span className="l">Total trees</span><span className="v">{formatNumber(k.totalTrees, 0)}</span><span className="s">submitted and approved</span></div>
        <div className="card kpi"><span className="l">Species</span><span className="v">{formatNumber(k.totalSpecies, 0)}</span><span className="s">identified</span></div>
        <div className="card kpi"><span className="l">Healthy</span><span className="v">{formatNumber(k.healthy, 0)}</span><span className="s">score HEALTHY</span></div>
        <div className="card kpi"><span className="l">Unhealthy</span><span className="v">{formatNumber(k.unhealthy, 0)}</span><span className="s">unhealthy and critical</span></div>
        <div className="card kpi"><span className="l">Total biomass</span><span className="v">{formatMass(k.biomassKg)}</span><span className="s">above and below ground</span></div>
        <div className="card kpi"><span className="l">Carbon stored</span><span className="v">{formatMass(k.carbonKg)}</span><span className="s">{formatNumber(k.co2eKg, 0)} kg CO₂e · estimated</span></div>
        <div className="card kpi"><span className="l">Annual CO₂ sequestration</span><span className="v">{formatMass(k.annualCo2eKg)}<span style={{ fontSize: 12, color: 'var(--mut)' }}>/yr</span></span><span className="s">estimated</span></div>
        <div className="card kpi"><span className="l">Average carbon / tree</span><span className="v">{k.totalTrees ? formatMass(k.carbonKg / k.totalTrees) : '–'}</span><span className="s">{k.totalTrees ? formatNumber(k.co2eKg / k.totalTrees, 0) : '–'} kg CO₂e per tree</span></div>
        {attentionTrees.length > 0 && <AttentionList trees={attentionTrees} />}
      </div>

      <div className="card mt impact-widget">
        <div className="section-head">
          <h2>Environmental impact</h2>
          <Link to="/impact" className="muted" style={{ fontSize: 11.5 }}>View environmental impact →</Link>
        </div>
        <div className="impact-widget-stats">
          <div><Icon name="leaf" size={16} /><b>{formatNumber(k.totalTrees, 0)}</b><span>trees</span></div>
          <div><Icon name="carbon" size={16} /><b>{formatMass(k.carbonKg)}</b><span>carbon stored</span></div>
          <div><Icon name="map" size={16} /><b>{formatMass(k.co2eKg)}</b><span>CO₂ equivalent</span></div>
          <div><Icon name="target" size={16} /><b>{(() => {
            const open = (data.projects || []).filter((p) => p.targetTreeCount);
            const done = open.reduce((s, p) => s + p.trees, 0);
            const target = open.reduce((s, p) => s + p.targetTreeCount, 0);
            return target ? `${Math.round((done / target) * 100)}%` : '–';
          })()}</b><span>project progress</span></div>
        </div>
      </div>

      <div className="grid g2 mt">
        <div className="card">
          <div className="section-head"><h2>Registered over time</h2><span className="hint">trees per month</span></div>
          {overTime.length ? (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={overTime} margin={{ top: 6, right: 10, left: -16, bottom: 0 }}>
                <CartesianGrid stroke="var(--bd)" strokeDasharray="2 3" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="var(--mut)" />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} stroke="var(--mut)" />
                <Tooltip contentStyle={tooltipStyle} />
                <Line type="linear" dataKey="count" name="Trees registered" stroke="#2f6b3c" strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          ) : <p className="muted">No registrations recorded in this scope.</p>}
        </div>

        <div className="card">
          <div className="section-head"><h2>Sequestration trend</h2><span className="hint">cumulative estimate</span></div>
          {trend.length ? (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={trend} margin={{ top: 6, right: 10, left: -8, bottom: 0 }}>
                <CartesianGrid stroke="var(--bd)" strokeDasharray="2 3" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="var(--mut)" />
                <YAxis yAxisId="left" tick={{ fontSize: 11 }} stroke="var(--mut)" tickFormatter={(v) => `${v}`} width={54} />
                <YAxis yAxisId="right" orientation="right" allowDecimals={false} tick={{ fontSize: 11 }} stroke="var(--mut)" width={30} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v, n) => (n === 'Annual CO₂e' ? formatMass(v) : v)} />
                <Line yAxisId="left" type="linear" dataKey="annualCo2eKg" name="Annual CO₂e" stroke="#2f6b3c" strokeWidth={2} dot={{ r: 3 }} />
                <Line yAxisId="right" type="linear" dataKey="cumulativeTrees" name="Trees registered" stroke="#1f6a8a" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          ) : <p className="muted">No sequestration history yet.</p>}
          <div className="chart-legend">
            <span><i style={{ background: '#2f6b3c' }} />Annual CO₂e (kg, right-scaled)</span>
            <span><i style={{ background: '#1f6a8a' }} />Trees registered</span>
          </div>
        </div>
      </div>

      <div className="grid g3 mt">
        <div className="card">
          <h2>Species distribution</h2>
          {data.speciesDistribution.length ? data.speciesDistribution.map((d, i) => (
            <div className="hbar" key={d.name}>
              <span className="nm" title={d.name}>{d.name}</span>
              <span className="t"><i style={{ width: `${Math.max(4, Math.min(100, (d.count / (k.totalTrees || 1)) * 100))}%`, background: speciesColor(d.name, i) }} /></span>
              <span className="n">{d.count}</span>
            </div>
          )) : <p className="muted">No species identified yet.</p>}
        </div>

        <div className="card">
          <div className="section-head"><h2>Tree health</h2><span className="hint">latest assessment</span></div>
          <div className="donut-row">
            <ResponsiveContainer width="58%" height={196}>
              <PieChart>
                <Pie
                  data={data.healthDistribution.filter((d) => d.count > 0)}
                  dataKey="count"
                  nameKey="name"
                  innerRadius={48}
                  outerRadius={76}
                  paddingAngle={2}
                  stroke="var(--card)"
                  strokeWidth={2}
                >
                  {data.healthDistribution.filter((d) => d.count > 0).map((d) => (
                    <Cell key={d.name} fill={HEALTH_COLORS[d.name] || '#8a8f8b'} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} formatter={(v, n) => [`${v} trees`, n]} />
              </PieChart>
            </ResponsiveContainer>
            <ul className="donut-legend">
              {data.healthDistribution.map((d) => (
                <li key={d.name}>
                  <i style={{ background: HEALTH_COLORS[d.name] || '#8a8f8b' }} />
                  <span>{d.name.replace(/_/g, ' ').toLowerCase()}</span>
                  <b>{d.count}</b>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="card">
          <h2>Carbon by species</h2>
          {data.carbonBySpecies.length ? data.carbonBySpecies.map((d, i) => (
            <div className="hbar" key={d.name}>
              <span className="nm">{d.name}</span>
              <span className="t"><i style={{ width: `${Math.max(4, Math.min(100, (d.carbonKg / (k.carbonKg || 1)) * 100))}%`, background: speciesColor(d.name, i) }} /></span>
              <span className="n">{formatMass(d.carbonKg)}</span>
            </div>
          )) : <p className="muted">No carbon estimates yet.</p>}
        </div>
      </div>

      <div className="card mt">
        <div className="section-head"><h2>Trees per project</h2><span className="hint">registered trees, this scope</span></div>
        {(data.projectDistribution || []).length ? (
          <ResponsiveContainer width="100%" height={Math.max(140, data.projectDistribution.length * 40)}>
            <BarChart data={data.projectDistribution} layout="vertical" margin={{ top: 0, right: 30, left: 8, bottom: 0 }}>
              <CartesianGrid stroke="var(--bd)" strokeDasharray="2 3" horizontal={false} />
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} stroke="var(--mut)" />
              <YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 11 }} stroke="var(--mut)" />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar dataKey="count" name="Trees" fill="#2f6b3c" barSize={14} radius={[0, 4, 4, 0]}>
                {(data.projectDistribution || []).map((entry, i) => (
                  <Cell key={entry.name} fill={i === 0 ? '#2d5016' : '#8bab6a'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : <p className="muted">No project data in scope.</p>}
      </div>

      <div className="grid g2 mt">
        <div className="card card-flush">
          <div className="section-head" style={{ padding: '14px 16px 8px' }}>
            <h2>Recent assessments</h2>
            <Link to="/inventory" className="muted" style={{ fontSize: 11 }}>All trees</Link>
          </div>
          <div className="tw">
            <table className="table-dense">
              <thead>
                <tr><th>Tree</th><th>Species</th><th>Condition</th><th>Source</th><th>When</th></tr>
              </thead>
              <tbody>
                {(data.recentAssessments || []).length ? data.recentAssessments.map((a) => (
                  <tr key={`${a.treeId}-${a.at || a.assessedAt}`}>
                    <td><Link to={`/tree/${a.treeId}`}>{a.treeCode}</Link></td>
                    <td>{a.species || a.commonName || 'Unidentified'}</td>
                    <td><Badge value={a.health || a.overallCondition} /></td>
                    <td><Badge value={a.source || a.dataSource} /></td>
                    <td className="nowrap muted">{formatDate(a.at || a.assessedAt)}</td>
                  </tr>
                )) : <tr><td colSpan="5" className="muted">No health assessments recorded.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card card-flush">
          <div className="section-head" style={{ padding: '14px 16px 8px' }}>
            <h2>Recent registrations</h2>
            <Link to="/inventory" className="muted" style={{ fontSize: 11 }}>All trees</Link>
          </div>
          <div className="tw">
            <table className="table-dense">
              <thead>
                <tr><th>Tree</th><th>Species</th><th>Project</th><th>Status</th></tr>
              </thead>
              <tbody>
                {(data.recentRegistrations || []).length ? data.recentRegistrations.map((t) => (
                  <tr key={t.id}>
                    <td><Link to={`/tree/${t.id}`}>{t.treeCode}</Link></td>
                    <td>{t.commonName || t.scientificName || 'Unidentified'}</td>
                    <td>{t.projectName}</td>
                    <td><Badge value={t.status} /></td>
                  </tr>
                )) : <tr><td colSpan="4" className="muted">No trees registered yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="grid g2 mt">
        <div className="card card-flush">
          <div className="section-head" style={{ padding: '14px 16px 8px' }}>
            <h2>Project overview</h2>
            <span className="hint">targets and stored carbon</span>
          </div>
          <div className="tw">
            <table className="table-dense">
              <thead>
                <tr><th>Project</th><th>Status</th><th className="num">Trees</th><th>Target progress</th><th className="num">Carbon (est.)</th></tr>
              </thead>
              <tbody>
                {(data.projects || []).length ? data.projects.map((p) => (
                  <tr key={p.id}>
                    <td><b>{p.name}</b></td>
                    <td><Badge value={p.status} /></td>
                    <td className="num">{p.trees}{p.targetTreeCount ? <span className="muted"> / {p.targetTreeCount}</span> : null}</td>
                    <td style={{ minWidth: 120 }}>
                      {p.progressPct != null ? (
                        <div className="progress" title={`${p.progressPct}% of target`}>
                          <i style={{ width: `${Math.min(100, p.progressPct)}%` }} />
                          <span>{p.progressPct}%</span>
                        </div>
                      ) : <span className="muted">no target</span>}
                    </td>
                    <td className="num">{formatMass(p.carbonKg)}</td>
                  </tr>
                )) : <tr><td colSpan="5" className="muted">No projects in scope.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="section-head"><h2>Environmental insights</h2><span className="hint">{scopeLabel}</span></div>
          <ul style={{ paddingLeft: 16, margin: 0 }}>
            {(data.insights || []).map((ins, idx) => <li key={idx} style={{ marginBottom: 8 }}>{ins}</li>)}
          </ul>
          <p className="muted" style={{ marginTop: 10, fontSize: 11.5 }}>
            The 10-20-30 rule asks for no more than 10% of one species, 20% of one genus and 30% of one family.
          </p>
        </div>
      </div>

      <div className="card mt">
        <div className="section-head">
          <h2>Geographic overview</h2>
          <span className="hint">{geoPoints.length} located tree(s) · OpenStreetMap</span>
        </div>
        {geoPoints.length ? (
          <TreeMap points={geoPoints} heightClass="map" showLegend />
        ) : (
          <p className="muted">No GPS locations recorded in this scope. Add a location when registering a tree.</p>
        )}
        <div className="legend" style={{ display: 'none' }}>{DEMO_META.city}</div>
      </div>
    </div>
  );
}
