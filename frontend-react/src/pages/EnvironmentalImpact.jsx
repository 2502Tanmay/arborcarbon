import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer, BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid, Tooltip,
  AreaChart, Area, Legend,
} from 'recharts';
import apiClient from '../api/client';
import Icon from '../components/Icon';
import { useAuth } from '../context/AuthContext';
import { DEMO_TREES, DEMO_PROJECTS, DEMO_META } from '../data/demo';
import { formatNumber, formatMass } from '../utils/format';
import { HEALTH_COLORS, speciesColor } from '../utils/constants';
import {
  buildDemoImpact, groupByArea, healthBreakdown, qualityBreakdown, impactScore,
  percent, IMPACT_BENCHMARKS,
} from '../utils/impact';

const tooltipStyle = {
  background: 'var(--card)',
  border: '1px solid var(--bd)',
  borderRadius: 8,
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

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

/** One row shape for live TreeDto rows and for demo rows. */
function normaliseRows(trees) {
  return trees.map((t) => ({
    id: t.id,
    name: t.commonName || t.scientificName || 'Unidentified',
    project: t.projectName || '—',
    area: t.area || t.location || t.city || '',
    health: t.health || t.overallCondition || null,
    carbonKg: num(t.carbonKg),
    co2eKg: num(t.co2eKg),
    annualCo2eKg: num(t.annualCo2eKg),
    quality: t.dataQuality || null,
    hasGps: t.latitude != null && t.longitude != null,
  }));
}

const BENEFITS = [
  {
    key: 'greening',
    tag: 'Derived indicator',
    title: 'Urban greening',
    body: 'Registered trees and the localities they cover, from the inventory and GPS records.',
  },
  {
    key: 'climate',
    tag: 'Model estimate',
    title: 'Climate mitigation',
    body: 'Stored carbon and its CO₂ equivalent, derived from measured DBH and height with species parameters.',
  },
  {
    key: 'cooling',
    tag: 'Potential benefit',
    title: 'Urban cooling support',
    body: 'Requires canopy-cover or land-surface-temperature data, which this inventory does not yet record.',
  },
  {
    key: 'biodiversity',
    tag: 'Derived indicator',
    title: 'Biodiversity support',
    body: 'Species richness and the share of the most common species, as an indicator of planting diversity.',
  },
  {
    key: 'air',
    tag: 'Potential benefit',
    title: 'Air quality support',
    body: 'Presented as a potential benefit only; no air-quality measurements are stored against trees.',
  },
  {
    key: 'sequestration',
    tag: 'Model estimate',
    title: 'Annual sequestration',
    body: 'Estimated yearly CO₂e uptake from the species growth increment applied to the latest measurements.',
  },
];

const QUALITY_COPY = [
  { key: 'HIGH', label: 'High', text: 'Known species parameters and manager-verified measurements.' },
  { key: 'MEDIUM', label: 'Medium', text: 'Known species parameters, measurements not yet verified.' },
  { key: 'LOW', label: 'Low', text: 'Default parameters used because species values are unknown.' },
];

function ScoreRing({ score }) {
  const circumference = 2 * Math.PI * 52;
  const dash = score == null ? 0 : (Math.min(100, Math.max(0, score)) / 100) * circumference;
  return (
    <svg viewBox="0 0 120 120" width="132" height="132" role="img" aria-label={score == null ? 'Impact score not available' : `Environmental impact score ${score} out of 100`}>
      <circle cx="60" cy="60" r="52" fill="none" stroke="var(--bd)" strokeWidth="10" />
      <circle
        cx="60" cy="60" r="52" fill="none" stroke="var(--brand)" strokeWidth="10"
        strokeLinecap="round" strokeDasharray={`${dash} ${circumference}`}
        transform="rotate(-90 60 60)"
      />
      <text x="60" y="58" textAnchor="middle" fill="var(--ink)" fontSize="30" fontWeight="600">{score == null ? '–' : score}</text>
      <text x="60" y="78" textAnchor="middle" fill="var(--mut)" fontSize="10">out of 100</text>
    </svg>
  );
}

function ImpactSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite">
      <div className="grid kpis">
        {[0, 1, 2, 3].map((i) => <div key={i} className="card skel skel-kpi" />)}
      </div>
      <div className="grid g2 mt">
        <div className="card skel skel-block" />
        <div className="card skel skel-block" />
      </div>
      <p className="muted mt">Loading environmental impact…</p>
    </div>
  );
}

export default function EnvironmentalImpact() {
  const { user, isDemo } = useAuth();
  const [scope, setScope] = useState('');
  const [apiData, setApiData] = useState(null);
  const [treeRows, setTreeRows] = useState([]);
  const [liveProjects, setLiveProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isDemo) { setLoading(false); setError(''); return undefined; }
    if (scope.startsWith('demo')) { setLoading(false); setError(''); return undefined; }
    let cancelled = false;
    setLoading(true);
    setError('');
    const dashUrl = scope ? `/api/dashboard?project_id=${scope}` : '/api/dashboard';
    const treeUrl = `/api/trees?size=500${scope ? `&project_id=${scope}` : ''}`;
    Promise.allSettled([
      apiClient.get(dashUrl),
      apiClient.get(treeUrl),
      apiClient.get('/api/projects'),
    ]).then(([dash, trees, projects]) => {
      if (cancelled) return;
      if (dash.status === 'fulfilled') {
        setApiData(dash.value.data);
        setError('');
      } else {
        setApiData(null);
        setError(dash.reason?.message || 'Unable to load tree data.');
      }
      setTreeRows(trees.status === 'fulfilled' ? normaliseRows(trees.value.data.items || []) : []);
      if (projects.status === 'fulfilled') setLiveProjects(projects.value.data || []);
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [isDemo, scope, reloadKey]);

  const usingDemo = isDemo || scope.startsWith('demo') || Boolean(error);

  const demoAll = useMemo(() => {
    const scoped = user?.role === 'ADMIN' ? DEMO_TREES : DEMO_TREES.filter((t) => t.organizationId === user?.organizationId);
    if (scope.startsWith('demo:')) {
      const projectId = Number(scope.split(':')[1]);
      return scoped.filter((t) => t.projectId === projectId);
    }
    return scoped;
  }, [isDemo, scope, user]);

  const data = useMemo(() => {
    if (usingDemo) return buildDemoImpact(demoAll, DEMO_PROJECTS, DEMO_META);
    return apiData;
  }, [usingDemo, demoAll, apiData]);

  const rows = useMemo(() => {
    if (usingDemo) return normaliseRows(demoAll);
    return treeRows;
  }, [usingDemo, demoAll, treeRows]);

  const projects = usingDemo ? DEMO_PROJECTS : liveProjects;

  const view = useMemo(() => {
    if (!data) return null;
    const k = data.kpis;
    const total = k.totalTrees || 0;
    const health = rows.length
      ? healthBreakdown(rows)
      : Object.fromEntries((data.healthDistribution || []).map((h) => [h.name, h.count]));
    const assessed = Math.max(0, total - (health['Not assessed'] || 0));
    const areas = rows.length ? groupByArea(rows) : [];
    const located = rows.length ? rows.filter((r) => r.hasGps).length : null;
    const carbonPerTree = total ? k.carbonKg / total : null;
    const annualPerTree = total ? k.annualCo2eKg / total : null;
    const healthyPct = percent(k.healthy, total);
    const score = impactScore({
      totalTrees: total,
      healthyPct,
      speciesCount: total ? k.totalSpecies : null,
      carbonPerTreeKg: carbonPerTree,
      annualPerTreeKg: annualPerTree,
      locatedPct: rows.length && total ? percent(located, rows.length) : null,
      assessedPct: total ? percent(assessed, total) : null,
    });
    return {
      k, total, health, assessed, areas, located, carbonPerTree, annualPerTree,
      healthyPct, score,
      co2PerTree: total ? k.co2eKg / total : null,
      quality: qualityBreakdown(rows),
      species: data.carbonBySpecies || [],
    };
  }, [data, rows]);

  const trend = useMemo(
    () => (data?.sequestrationTrend || []).map((d) => ({ ...d, label: monthLabel(d.month) })),
    [data]
  );

  const goals = useMemo(
    () => (projects || []).filter((p) => p.targetTreeCount && p.trees != null)
      .map((p) => ({
        id: p.id,
        name: p.name,
        trees: p.trees,
        target: p.targetTreeCount,
        pct: p.progressPct != null ? p.progressPct : Math.round((p.trees / p.targetTreeCount) * 1000) / 10,
      })),
    [projects]
  );

  const recommendations = useMemo(() => {
    if (!view) return [];
    const list = [];
    const critical = view.health.CRITICAL || 0;
    const unhealthy = view.health.UNHEALTHY || 0;
    const unassessed = view.health['Not assessed'] || 0;
    const noGps = view.located == null ? null : rows.length - view.located;

    if (critical > 0) {
      list.push({
        priority: 'High',
        reason: `${critical} tree(s) are recorded as critical.`,
        action: 'Schedule a field assessment and decide between treatment, removal or replacement.',
        related: 'Recommendations',
        to: '/recommendations',
      });
    }
    if (unhealthy > 0) {
      list.push({
        priority: 'Medium',
        reason: `${unhealthy} tree(s) are recorded as unhealthy.`,
        action: 'Re-inspect within the current assessment cycle and record the follow-up.',
        related: 'Tree assessment',
        to: '/assess',
      });
    }
    if (unassessed > 0) {
      list.push({
        priority: 'Medium',
        reason: `${unassessed} tree(s) have no health assessment yet.`,
        action: 'Complete the health checklist so condition counts and recommendations are complete.',
        related: 'Tree assessment',
        to: '/assess',
      });
    }
    if (noGps > 0) {
      list.push({
        priority: 'Medium',
        reason: `${noGps} tree(s) have no recorded coordinates or GPS.`,
        action: 'Capture a GPS point or map pick during the next field visit.',
        related: 'GIS map',
        to: '/map',
      });
    }
    if (view.areas.length > 1) {
      const avg = view.areas.reduce((s, a) => s + a.trees, 0) / view.areas.length;
      const sparse = view.areas.filter((a) => a.trees < avg * 0.5);
      if (sparse.length) {
        list.push({
          priority: 'Medium',
          reason: `${sparse.map((a) => a.area).slice(0, 3).join(', ')} hold fewer trees than half the inventory average per area.`,
          action: 'Prioritise these localities for plantation planning in the next project phase.',
          related: 'GIS map',
          to: '/map',
        });
      }
    }
    if (view.total && view.species.length) {
      const top = view.species[0];
      const share = percent(top.count, view.total);
      if (share != null && share > 30) {
        list.push({
          priority: 'Medium',
          reason: `${top.name} is ${Math.round(share)}% of the inventory, above the 30% single-species guideline.`,
          action: 'Plant complementary native species to reduce single-species dominance.',
          related: 'Recommendations',
          to: '/recommendations',
        });
      }
    }
    if (view.healthyPct != null && view.healthyPct >= 60) {
      list.push({
        priority: 'Positive insight',
        reason: `Healthy trees represent ${Math.round(view.healthyPct)}% of the current inventory.`,
        action: 'Maintain the current inspection cadence for this cohort.',
        related: 'Tree inventory',
        to: '/inventory',
      });
    }
    return list;
  }, [view, rows]);

  const share = async () => {
    const url = `${window.location.origin}/impact`;
    try {
      if (navigator.share) await navigator.share({ title: 'ArborCarbon environmental impact', url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
      }
    } catch {
      setCopied(false);
    }
  };

  const scopeLabel = scope.startsWith('demo')
    ? (scope === 'demo' ? 'Demo dataset' : `Demo · ${DEMO_PROJECTS.find((p) => `demo:${p.id}` === scope)?.name || 'Project'}`)
    : scope
      ? (liveProjects.find((p) => String(p.id) === scope)?.name || 'Selected project')
      : 'All projects';

  if (loading && !data) return (
    <div>
      <div className="pagehead"><div><h1>Environmental impact</h1><p>What the registered trees are contributing, from stored inventory data.</p></div></div>
      <ImpactSkeleton />
    </div>
  );

  if (!data) {
    return (
      <div>
        <div className="pagehead"><div><h1>Environmental impact</h1><p>What the registered trees are contributing, from stored inventory data.</p></div></div>
        <div className="card">
          <h2>Unable to load environmental data</h2>
          <p className="muted">The dashboard service did not return tree data. Check the backend, then retry.</p>
          {error && <p className="muted mono">{error}</p>}
          <div className="flex mt">
            <button type="button" className="btn" onClick={() => setReloadKey((v) => v + 1)}>Retry</button>
            <button type="button" className="btn ghost" onClick={() => setScope('demo')}>Open the demo dataset</button>
            <Link className="btn ghost" to="/dashboard">Go back</Link>
          </div>
        </div>
      </div>
    );
  }

  if (!view.total) {
    return (
      <div>
        <div className="pagehead"><div><h1>Environmental impact</h1><p>What the registered trees are contributing.</p></div></div>
        <div className="card empty-state">
          <Icon name="leaf" size={26} />
          <h2>No trees found</h2>
          <p className="muted">Try another project scope, or register a tree to start tracking environmental impact.</p>
          <div className="flex">
            <Link to="/trees/new" className="btn">Register tree</Link>
            <button type="button" className="btn ghost" onClick={() => setScope('')}>Clear scope</button>
          </div>
        </div>
      </div>
    );
  }

  const { k, health, areas, score, quality } = view;
  const maxAreaCarbon = areas.reduce((m, a) => Math.max(m, a.carbonKg), 0) || 1;

  return (
    <div className="impact-page">
      <div className="print-head">
        <b>ArborCarbon Environmental Impact Report</b>
        <span>{user?.organizationName || 'All organizations'} · {scopeLabel} · generated {new Date().toLocaleDateString()}</span>
      </div>

      <div className="pagehead">
        <div>
          <h1>Environmental impact</h1>
          <p>
            What the registered trees are contributing: stored carbon, CO₂ equivalent, annual sequestration,
            condition and geographic spread. Carbon and CO₂ figures are model estimates, not measurements.
          </p>
        </div>
        <div className="pagehead-actions">
          <label style={{ margin: 0 }}>
            <span className="muted" style={{ fontSize: 10.5 }}>Scope</span>
            <select value={scope} onChange={(e) => setScope(e.target.value)} style={{ width: 230 }}>
              <option value="">All projects (live)</option>
              <option value="demo">All projects (demo dataset)</option>
              {DEMO_PROJECTS.map((p) => (
                <option key={`d${p.id}`} value={`demo:${p.id}`}>Demo · {p.name}</option>
              ))}
              {liveProjects.map((p) => (
                <option key={p.id} value={p.id}>Live · {p.name}</option>
              ))}
            </select>
          </label>
          <button type="button" className="btn ghost" onClick={() => window.print()}>
            <Icon name="print" size={14} /> Print / PDF
          </button>
          <button type="button" className="btn ghost" onClick={share}>
            <Icon name="external" size={14} /> {copied ? 'Link copied' : 'Share'}
          </button>
        </div>
      </div>

      {(usingDemo || error) && (
        <div className="warnb">
          {error
            ? `Backend unavailable (${error}). Showing the demo dataset labelled below, not MySQL rows.`
            : 'Reading the demo dataset for this scope. Sign in with a real account to read the live database.'}
        </div>
      )}

      <div className="grid kpis">
        <div className="card kpi accent">
          <span className="kpi-top"><span className="l">Trees conserved</span><Icon name="inventory" size={15} /></span>
          <span className="v">{formatNumber(k.totalTrees, 0)}</span>
          <span className="s">{k.totalSpecies} species · {areas.length || '–'} area(s) recorded</span>
        </div>
        <div className="card kpi kpi-co2">
          <span className="kpi-top"><span className="l">CO₂ equivalent stored</span><Icon name="leaf" size={15} /></span>
          <span className="v">{formatMass(k.co2eKg)}</span>
          <span className="s">model estimate · carbon × 44/12</span>
        </div>
        <div className="card kpi">
          <span className="kpi-top"><span className="l">Carbon stored</span><Icon name="carbon" size={15} /></span>
          <span className="v">{formatMass(k.carbonKg)}</span>
          <span className="s">above and below ground biomass</span>
        </div>
        <div className="card kpi">
          <span className="kpi-top"><span className="l">Annual sequestration</span><Icon name="dashboard" size={15} /></span>
          <span className="v">{formatMass(k.annualCo2eKg)}<span className="unit">/yr</span></span>
          <span className="s">estimated yearly CO₂e uptake</span>
        </div>
        <div className="card kpi">
          <span className="kpi-top"><span className="l">Average impact per tree</span><Icon name="map" size={15} /></span>
          <span className="v">{formatMass(view.co2PerTree)}</span>
          <span className="s">CO₂e per tree · {formatMass(view.carbonPerTree)} carbon</span>
        </div>
        <div className="card kpi kpi-healthy">
          <span className="kpi-top"><span className="l">Healthy tree share</span><Icon name="check" size={15} /></span>
          <span className="v">{view.healthyPct == null ? '–' : `${Math.round(view.healthyPct)}%`}</span>
          <span className="s">{k.healthy} of {k.totalTrees} trees scored healthy</span>
        </div>
      </div>

      <div className="card mt impact-flow-card">
        <div className="section-head">
          <h2>From tree data to environmental benefit</h2>
          <span className="hint">each step uses stored inventory values</span>
        </div>
        <div className="impact-flow">
          {[
            { icon: 'inventory', label: 'Trees', value: formatNumber(k.totalTrees, 0) },
            { icon: 'carbon', label: 'Carbon stored', value: formatMass(k.carbonKg) },
            { icon: 'leaf', label: 'CO₂ equivalent', value: formatMass(k.co2eKg) },
            { icon: 'dashboard', label: 'Annual sequestration', value: `${formatMass(k.annualCo2eKg)}/yr` },
            { icon: 'check', label: 'Healthy trees', value: formatNumber(k.healthy, 0) },
            { icon: 'map', label: 'Areas covered', value: areas.length || '—' },
          ].map((step, i) => (
            <React.Fragment key={step.label}>
              {i > 0 && <span className="flow-arrow" aria-hidden="true">→</span>}
              <div className="flow-step">
                <Icon name={step.icon} size={17} />
                <span className="label">{step.label}</span>
                <b>{step.value}</b>
              </div>
            </React.Fragment>
          ))}
        </div>
      </div>

      <div className="grid g2 mt">
        <div className="card">
          <div className="section-head">
            <h2>Environmental impact score</h2>
            <span className="hint">derived indicator</span>
          </div>
          {score.score == null ? (
            <p className="muted">Not enough data to calculate the score yet.</p>
          ) : (
            <>
              <div className="score-row">
                <ScoreRing score={score.score} />
                <div>
                  <b className="score-value">{score.score} / 100</b>
                  <p className="muted" style={{ margin: '4px 0 0', fontSize: 12 }}>
                    Weighted from six inventory indicators. Weight used: {score.weightUsed} of 100.
                    Reference benchmarks are display targets, not an environmental standard.
                  </p>
                </div>
              </div>
              <div className="tw mt">
                <table className="table-dense">
                  <thead>
                    <tr><th>Indicator</th><th>Current</th><th className="num">Weight</th><th className="num">Points</th></tr>
                  </thead>
                  <tbody>
                    {score.components.map((c) => (
                      <tr key={c.key}>
                        <td>
                          <b>{c.label}</b>
                          <div className="muted" style={{ fontSize: 10.5 }}>{c.benchmark}</div>
                        </td>
                        <td className="nowrap">{c.display}</td>
                        <td className="num">{c.weight}</td>
                        <td className="num">{c.points == null ? '—' : Math.round(c.points)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        <div className="card">
          <div className="section-head">
            <h2>Environmental goals</h2>
            <span className="hint">targets stored on projects</span>
          </div>
          {goals.length ? (
            <div className="goal-list">
              {goals.map((g) => (
                <div key={g.id} className="goal">
                  <div className="spread">
                    <b>{g.name}</b>
                    <span className="muted tnum">{g.trees} / {g.target} trees · {g.pct}%</span>
                  </div>
                  <div className="progress progress-lg" role="progressbar" aria-valuenow={Math.min(100, g.pct)} aria-valuemin="0" aria-valuemax="100" aria-label={`${g.name} tree registration progress`}>
                    <i style={{ width: `${Math.min(100, g.pct)}%` }} />
                  </div>
                </div>
              ))}
              <p className="muted" style={{ fontSize: 11.5, margin: '10px 0 0' }}>
                Carbon and healthy-tree targets need dedicated target fields, which the database does not store yet:
                <b> data not available</b>.
              </p>
            </div>
          ) : (
            <div className="empty-state compact">
              <Icon name="target" size={20} />
              <b>No project targets set</b>
              <p className="muted">Add a target tree count to a project to track completion here.</p>
            </div>
          )}
        </div>
      </div>

      <div className="grid g2 mt">
        <div className="card">
          <div className="section-head"><h2>Environmental impact over time</h2><span className="hint">cumulative estimates</span></div>
          {trend.length ? (
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={trend} margin={{ top: 8, right: 12, left: -6, bottom: 0 }}>
                <defs>
                  <linearGradient id="impactFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#4a7c59" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#4a7c59" stopOpacity={0.04} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--bd)" strokeDasharray="2 3" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="var(--mut)" />
                <YAxis tick={{ fontSize: 11 }} stroke="var(--mut)" width={64} tickFormatter={(v) => formatMass(v)} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v, n) => (n === 'Annual CO₂e' ? formatMass(v) : v)} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area type="monotone" dataKey="annualCo2eKg" name="Annual CO₂e" stroke="#2f6b3c" strokeWidth={2} fill="url(#impactFill)" />
              </AreaChart>
            </ResponsiveContainer>
          ) : <p className="muted">No registration history in this scope yet.</p>}
          <p className="muted" style={{ fontSize: 11, margin: '6px 0 0' }}>
            Cumulative annual sequestration of the trees registered up to each month. It is an estimate, not a
            field measurement.
          </p>
        </div>

        <div className="card">
          <div className="section-head"><h2>Environmental contribution by species</h2><span className="hint">stored carbon</span></div>
          {view.species.length ? (
            <ResponsiveContainer width="100%" height={Math.max(220, view.species.length * 34)}>
              <BarChart data={view.species.slice(0, 10)} layout="vertical" margin={{ top: 0, right: 24, left: 8, bottom: 0 }}>
                <CartesianGrid stroke="var(--bd)" strokeDasharray="2 3" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11 }} stroke="var(--mut)" tickFormatter={(v) => formatMass(v)} />
                <YAxis type="category" dataKey="name" width={104} tick={{ fontSize: 11 }} stroke="var(--mut)" />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => formatMass(v)} />
                <Bar dataKey="carbonKg" name="Carbon stored" radius={[0, 5, 5, 0]} barSize={13}>
                  {view.species.slice(0, 10).map((s, i) => <Cell key={s.name} fill={speciesColor(s.name, i)} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : <p className="muted">No species carbon data in scope.</p>}
        </div>
      </div>

      <div className="card card-flush mt">
        <div className="section-head" style={{ padding: '14px 18px 8px' }}>
          <h2>Impact by species</h2>
          <span className="hint">all values model estimates</span>
        </div>
        <div className="tw">
          <table>
            <thead>
              <tr>
                <th>Species</th><th className="num">Trees</th><th className="num">Carbon stored</th>
                <th className="num">CO₂ equivalent</th><th className="num">Annual CO₂e</th>
                <th className="num">Average carbon / tree</th><th className="num">Share</th>
              </tr>
            </thead>
            <tbody>
              {view.species.map((s, i) => (
                <tr key={s.name}>
                  <td className="nowrap"><span className="pin" style={{ background: speciesColor(s.name, i) }} /> {s.name}</td>
                  <td className="num">{s.count}</td>
                  <td className="num">{formatMass(s.carbonKg)}</td>
                  <td className="num">{formatMass(s.co2eKg)}</td>
                  <td className="num">{formatMass(s.annualCo2eKg)}</td>
                  <td className="num">{formatMass(s.count ? s.carbonKg / s.count : null)}</td>
                  <td className="num">{k.carbonKg ? `${formatNumber((s.carbonKg / k.carbonKg) * 100, 1)}%` : '—'}</td>
                </tr>
              ))}
              {!view.species.length && <tr><td colSpan="7" className="muted">No species data in scope.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid g2 mt">
        <div className="card">
          <div className="section-head"><h2>Impact by project</h2><span className="hint">registered trees and carbon</span></div>
          {(data.projects || []).length ? (
            <div className="goal-list">
              {(data.projects || []).map((p) => {
                const co2 = p.co2eKg != null ? p.co2eKg : (Number(p.carbonKg) || 0) * (44 / 12);
                return (
                  <div key={p.id} className="goal project-goal">
                    <div className="spread">
                      <b>{p.name}</b>
                      <span className="chip">{p.trees} trees</span>
                    </div>
                    <div className="project-goal-metrics">
                      <span>Carbon <b>{formatMass(p.carbonKg)}</b></span>
                      <span>CO₂e <b>{formatMass(co2)}</b></span>
                      <span>Target <b>{p.targetTreeCount || '—'}</b></span>
                    </div>
                    {p.progressPct != null && (
                      <div className="progress" title={`${p.progressPct}% of target`}>
                        <i style={{ width: `${Math.min(100, p.progressPct)}%` }} />
                        <span>{p.progressPct}%</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : <p className="muted">No project data in scope.</p>}
        </div>

        <div className="card">
          <div className="section-head"><h2>Impact by area</h2><span className="hint">from tree locations</span></div>
          {areas.length ? (
            <div className="area-list">
              {areas.slice(0, 8).map((a) => (
                <div key={a.area} className="area-row">
                  <div className="spread">
                    <span className="nm"><Icon name="map" size={13} /> {a.area}</span>
                    <span className="muted tnum">{a.trees} trees · {formatMass(a.carbonKg)} C</span>
                  </div>
                  <span className="area-bar"><i style={{ width: `${Math.max(3, (a.carbonKg / maxAreaCarbon) * 100)}%` }} /></span>
                </div>
              ))}
              <p className="muted" style={{ fontSize: 11.5, margin: '10px 0 0' }}>
                Areas come from each tree's recorded area or locality. <Link to="/map">Open the GIS map</Link> to
                switch between health, carbon and density layers.
              </p>
            </div>
          ) : (
            <p className="muted">Area breakdown requires tree records. Open the <Link to="/map">GIS map</Link> for the geographic view.</p>
          )}
        </div>
      </div>

      <div className="card mt">
        <div className="section-head"><h2>Environmental benefits</h2><span className="hint">what the data supports, and what it does not</span></div>
        <div className="benefit-grid">
          {BENEFITS.map((b) => (
            <div key={b.key} className="benefit">
              <span className={`tag tag-${b.tag.split(' ')[0].toLowerCase()}`}>{b.tag}</span>
              <b>{b.title}</b>
              <p>{b.body}</p>
            </div>
          ))}
        </div>
        <p className="muted" style={{ fontSize: 11.5, margin: '12px 0 0' }}>
          Measured data here is limited to recorded tree measurements, coordinates and health assessments.
          Carbon, CO₂ equivalent and sequestration are model estimates. Cooling and air-quality benefits are
          potential benefits: this system does not measure them.
        </p>
      </div>

      <div className="card mt">
        <div className="section-head"><h2>Recommendations</h2><span className="hint">generated from this scope</span></div>
        {recommendations.length ? (
          <div className="rec-grid">
            {recommendations.map((r, i) => (
              <div key={`${r.priority}-${i}`} className={`rec rec-${r.priority === 'High' ? 'high' : r.priority === 'Positive insight' ? 'positive' : 'medium'}`}>
                <span className="rec-prio">{r.priority}</span>
                <b>{r.reason}</b>
                <p>{r.action}</p>
                <div className="spread">
                  <Link to={r.to} className="btn link">{r.related} →</Link>
                  <span className="muted" style={{ fontSize: 11 }}>Status: open</span>
                </div>
              </div>
            ))}
          </div>
        ) : <p className="muted">No follow-up items generated from this scope.</p>}
      </div>

      <div className="grid g2 mt">
        <div className="card">
          <div className="section-head"><h2>Data quality</h2><span className="hint">per carbon calculation</span></div>
          {quality.tagged ? (
            <>
              <div className="grid g3" style={{ gap: 8 }}>
                {QUALITY_COPY.map((q) => (
                  <div key={q.key} className={`dq dq-${q.key.toLowerCase()}`}>
                    <span className="l">{q.label}</span>
                    <b>{quality.counts[q.key]}</b>
                    <span className="muted">{percent(quality.counts[q.key], quality.tagged) == null ? '—' : `${Math.round(percent(quality.counts[q.key], quality.tagged))}%`}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="muted">
              Data-quality tags are stored with each carbon calculation. This view could not read the per-tree
              tags; open a tree's Carbon Analysis section to see its tag.
            </p>
          )}
          <ul className="mini-list mt">
            {QUALITY_COPY.map((q) => <li key={q.key}><b>{q.label}</b> — {q.text}</li>)}
          </ul>
        </div>

        <div className="card">
          <div className="section-head"><h2>Method &amp; data</h2><span className="hint">unchanged calculation</span></div>
          <ul className="mini-list">
            <li>Above-ground biomass from DBH and height using the stored allometric method; below-ground from the root:shoot ratio.</li>
            <li>Carbon = total biomass × carbon fraction; CO₂ equivalent = carbon × 44/12.</li>
            <li>Annual sequestration uses the species growth increment over one year, as stored by the backend.</li>
            <li>Health counts use the latest assessment per tree.</li>
            <li>Impact score is a derived indicator from six inventory measures listed above; it is not a measured environmental outcome.</li>
          </ul>
          <p className="muted" style={{ fontSize: 11.5, margin: '10px 0 0' }}>
            Species benchmark for the score: {IMPACT_BENCHMARKS.species} species; carbon benchmark{' '}
            {IMPACT_BENCHMARKS.carbonPerTreeKg} kg/tree; sequestration benchmark{' '}
            {IMPACT_BENCHMARKS.annualCo2ePerTreeKg} kg CO₂e/tree/yr.
          </p>
        </div>
      </div>
    </div>
  );
}
