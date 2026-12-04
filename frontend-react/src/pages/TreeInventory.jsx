import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import apiClient, { getImageUrl } from '../api/client';
import Badge from '../components/Badge';
import Icon from '../components/Icon';
import TreeMap from '../components/TreeMap';
import { useAuth } from '../context/AuthContext';
import { formatNumber, formatMass } from '../utils/format';
import { HEALTH_OPTIONS, SPECIES_COLORS } from '../utils/constants';
import { DEMO_TREES, DEMO_PROJECTS } from '../data/demo';

const PAGE_SIZE = 20;

const COLUMNS = [
  { key: 'photo', label: 'Photo', sortable: false },
  { key: 'treeCode', label: 'Tree ID' },
  { key: 'commonName', label: 'Species' },
  { key: 'location', label: 'Location' },
  { key: 'heightM', label: 'Height', num: true },
  { key: 'girthCm', label: 'Girth', num: true },
  { key: 'dbhCm', label: 'DBH', num: true },
  { key: 'health', label: 'Health' },
  { key: 'carbonKg', label: 'Carbon (est.)', num: true },
  { key: 'status', label: 'Status' },
  { key: 'surveyor', label: 'Surveyor' },
  { key: 'registeredAt', label: 'Registered' },
];

const normaliseApiTree = (t) => ({
  id: t.id,
  treeCode: t.treeCode,
  projectId: t.projectId,
  commonName: t.commonName || t.scientificName || 'Unidentified',
  scientificName: t.scientificName,
  location: t.area || t.locationText || '—',
  heightM: t.heightM,
  girthCm: t.girthCm,
  dbhCm: t.dbhCm,
  canopyWidthM: t.canopyWidthM,
  ageYears: t.ageYears,
  health: t.overallCondition || 'Not assessed',
  carbonKg: t.carbonKg,
  biomassKg: t.biomassKg,
  co2eKg: t.co2eKg,
  status: t.status,
  thumbnailImageId: t.thumbnailImageId,
  surveyor: t.registeredByName || t.surveyorName || '—',
  registeredAt: t.createdAt,
  projectName: t.projectName,
  latitude: t.latitude,
  longitude: t.longitude,
  canEdit: t.canEdit,
});

export default function TreeInventory() {
  const { user, isDemo } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [demoMode, setDemoMode] = useState(false);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState({ key: 'registeredAt', dir: 'desc' });
  const [openId, setOpenId] = useState(null);
  const [toast, setToast] = useState('');

  const [filters, setFilters] = useState({
    search: '',
    project: '',
    species: '',
    health: searchParams.get('status') ? '' : '',
    status: searchParams.get('status') || '',
  });

  const canSurvey = user && ['ADMIN', 'ORG_MANAGER', 'SURVEYOR'].includes(user.role);
  const canReview = user && ['ADMIN', 'ORG_MANAGER'].includes(user.role);

  useEffect(() => {
    if (isDemo) { setDemoMode(true); setLoading(false); return; }
    let cancelled = false;
    setLoading(true);
    const params = new URLSearchParams({
      page: 1, size: 200,
      search: filters.search,
      project_id: filters.project.startsWith('demo:') ? '' : filters.project,
      health: filters.health,
      status: filters.status,
    });
    apiClient
      .get(`/api/trees?${params.toString()}`)
      .then((res) => {
        if (cancelled) return;
        setRows(res.data.items.map(normaliseApiTree));
        setDemoMode(false);
        setError('');
      })
      .catch((e) => {
        if (cancelled) return;
        setDemoMode(true);
        setError(e.message);
      })
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [filters, isDemo]);

  const allRows = useMemo(() => {
    if (!demoMode) return rows;
    const scoped = user?.role === 'ADMIN' ? DEMO_TREES : DEMO_TREES.filter((t) => t.organizationId === user?.organizationId);
    return scoped.map((t) => ({ ...t, health: t.health, canEdit: canSurvey }));
  }, [demoMode, rows, user, canSurvey]);

  const filtered = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    return allRows.filter((r) => {
      if (filters.project) {
        const p = filters.project.startsWith('demo:') ? Number(filters.project.split(':')[1]) : Number(filters.project);
        if (Number(r.projectId) !== p) return false;
      }
      if (filters.species && r.commonName !== filters.species) return false;
      if (filters.health && r.health !== filters.health) return false;
      if (filters.status && r.status !== filters.status) return false;
      if (!q) return true;
      return [r.treeCode, r.commonName, r.location, r.projectName, r.surveyor]
        .filter(Boolean).some((v) => String(v).toLowerCase().includes(q));
    });
  }, [allRows, filters]);

  const sorted = useMemo(() => {
    const copy = [...filtered];
    copy.sort((a, b) => {
      const av = a[sort.key];
      const bv = b[sort.key];
      if (av == null) return 1;
      if (bv == null) return -1;
      const cmp = typeof av === 'number' && typeof bv === 'number'
        ? av - bv
        : String(av).localeCompare(String(bv));
      return sort.dir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [filtered, sort]);

  const pageCount = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const visible = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const openTree = allRows.find((r) => r.id === openId) || null;

  const toggleSort = (key) => {
    setSort((s) => ({ key, dir: s.key === key && s.dir === 'asc' ? 'desc' : 'asc' }));
  };

  const exportCsv = () => {
    const header = ['Tree ID', 'Species', 'Location', 'Project', 'Height m', 'Girth cm', 'DBH cm', 'Health', 'Carbon kg (est.)', 'Status', 'Surveyor', 'Registered'];
    const lines = sorted.map((r) => [
      r.treeCode, r.commonName, r.location, r.projectName,
      r.heightM ?? '', r.girthCm ?? '', r.dbhCm ?? '', r.health,
      r.carbonKg != null ? Number(r.carbonKg).toFixed(1) : '', r.status, r.surveyor,
      String(r.registeredAt || '').slice(0, 10),
    ]);
    const csv = [header, ...lines]
      .map((row) => row.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `arborcarbon-inventory-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const review = async (tree, action) => {
    if (demoMode) {
      setToast('Demo row: approvals need the Spring Boot backend.');
      return;
    }
    try {
      await apiClient.post(`/api/trees/${tree.id}/review`, { action, comment: '' });
      setRows((prev) => prev.map((r) => (r.id === tree.id ? { ...r, status: action === 'APPROVE' ? 'APPROVED' : 'REJECTED' } : r)));
      setToast(action === 'APPROVE' ? `${tree.treeCode} approved.` : `${tree.treeCode} rejected.`);
    } catch (e) {
      setToast(e.message);
    }
  };

  const speciesOptions = Array.from(new Set(allRows.map((r) => r.commonName))).sort();
  const projectOptions = demoMode
    ? DEMO_PROJECTS.filter((p) => allRows.some((r) => r.projectId === p.id)).map((p) => ({ id: `demo:${p.id}`, name: p.name }))
    : Array.from(new Map(allRows.map((r) => [r.projectId || r.projectName, { id: r.projectId, name: r.projectName }])).values());

  return (
    <div>
      <div className="pagehead">
        <div>
          <h1>Tree inventory</h1>
          <p>
            {sorted.length} tree(s) in {demoMode ? 'the demo dataset' : 'the register'}.
            Carbon is a Chave et al. 2014 estimate from height and DBH.
          </p>
        </div>
        <div className="pagehead-actions">
          {canSurvey && <Link to="/trees/new" className="btn"><Icon name="plus" size={14} /> Register tree</Link>}
          <button type="button" className="btn ghost" onClick={exportCsv}><Icon name="download" size={14} /> Export CSV</button>
        </div>
      </div>

      {demoMode && (
        <div className="warnb">
          {error ? `Backend unavailable (${error}). ` : ''}
          Showing the demo dataset, not MySQL rows.
        </div>
      )}
      {toast && <div className="info" role="status">{toast}</div>}

      <div className="card card-flush">
        <div style={{ padding: '12px 16px 0' }}>
          <form className="filters" onSubmit={(e) => e.preventDefault()}>
            <div className="wide">
              <label htmlFor="inv-search">Search</label>
              <div className="searchbar">
                <Icon name="search" />
                <input
                  id="inv-search"
                  placeholder="Tree ID, species, location, surveyor"
                  value={filters.search}
                  onChange={(e) => { setFilters({ ...filters, search: e.target.value }); setPage(1); }}
                />
              </div>
            </div>
            <div>
              <label htmlFor="inv-project">Project</label>
              <select id="inv-project" value={filters.project} onChange={(e) => { setFilters({ ...filters, project: e.target.value }); setPage(1); }}>
                <option value="">All projects</option>
                {projectOptions.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="inv-species">Species</label>
              <select id="inv-species" value={filters.species} onChange={(e) => { setFilters({ ...filters, species: e.target.value }); setPage(1); }}>
                <option value="">All species</option>
                {speciesOptions.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="inv-health">Health</label>
              <select id="inv-health" value={filters.health} onChange={(e) => { setFilters({ ...filters, health: e.target.value }); setPage(1); }}>
                <option value="">All</option>
                {HEALTH_OPTIONS.map((h) => <option key={h.value} value={h.value}>{h.label}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="inv-status">Status</label>
              <select
                id="inv-status"
                value={filters.status}
                onChange={(e) => { setFilters({ ...filters, status: e.target.value }); setPage(1); setSearchParams(e.target.value ? { status: e.target.value } : {}); }}
              >
                <option value="">All</option>
                {['DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED'].map((s) => <option key={s} value={s}>{s.toLowerCase()}</option>)}
              </select>
            </div>
          </form>
        </div>

        <div className="tw">
          <table className="table-dense">
            <thead>
              <tr>
                {COLUMNS.map((c) => (
                  <th
                    key={c.key}
                    className={`${c.sortable === false ? '' : 's'} ${c.num ? 'num' : ''}`}
                    aria-sort={sort.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                    onClick={c.sortable === false ? undefined : () => toggleSort(c.key)}
                  >
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={COLUMNS.length} className="muted">Loading trees…</td></tr>}
              {!loading && !visible.length && (
                <tr>
                  <td colSpan={COLUMNS.length} className="muted" style={{ padding: '18px 10px' }}>
                    No tree matches these filters. Clear the filters, or <Link to="/trees/new">register the first tree</Link>.
                  </td>
                </tr>
              )}
              {visible.map((r) => (
                <tr
                  key={r.id}
                  className="clickable"
                  onClick={() => setOpenId(r.id)}
                  tabIndex={0}
                  onKeyDown={(e) => { if (e.key === 'Enter') setOpenId(r.id); }}
                >
                  <td>
                    {r.thumbnailImageId
                      ? <img className="row-photo" src={getImageUrl(r.thumbnailImageId)} alt={`${r.commonName} at ${r.location}`} loading="lazy" />
                      : r.hasPhoto === false
                        ? <span className="photo-fallback">no photo</span>
                        : <span className="row-photo" style={{ background: `${SPECIES_COLORS[r.commonName] || '#6a8f3f'}22`, display: 'grid', placeItems: 'center', fontWeight: 700, color: SPECIES_COLORS[r.commonName] || '#1e4d2b' }}>{r.commonName.slice(0, 2)}</span>}
                  </td>
                  <td className="nowrap"><b>{r.treeCode}</b></td>
                  <td className="nowrap">{r.commonName}</td>
                  <td>{r.location}</td>
                  <td className="num">{r.heightM ? `${formatNumber(r.heightM)} m` : '—'}</td>
                  <td className="num">{r.girthCm ? `${formatNumber(r.girthCm)} cm` : '—'}</td>
                  <td className="num">{r.dbhCm ? `${formatNumber(r.dbhCm)} cm` : '—'}</td>
                  <td><Badge value={r.health} /></td>
                  <td className="num">{formatMass(r.carbonKg)}</td>
                  <td><Badge value={r.status} /></td>
                  <td className="nowrap">{r.surveyor}</td>
                  <td className="nowrap muted">{String(r.registeredAt || '').slice(0, 10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="pager">
          <span className="grow">Page {page} of {pageCount} · {PAGE_SIZE} per page</span>
          <button type="button" className="btn sm ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            <Icon name="left" size={12} /> Previous
          </button>
          <button type="button" className="btn sm ghost" disabled={page >= pageCount} onClick={() => setPage(page + 1)}>
            Next <Icon name="right" size={12} />
          </button>
        </div>
      </div>

      {openTree && (
        <div className="drawer-bg" role="presentation" onClick={(e) => { if (e.target === e.currentTarget) setOpenId(null); }}>
          <aside className="drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title" onKeyDown={(e) => e.key === 'Escape' && setOpenId(null)}>
            <div className="drawer-head">
              <div>
                <h2 id="drawer-title" style={{ marginBottom: 2 }}>{openTree.treeCode}</h2>
                <div className="muted">{openTree.commonName} · {openTree.projectName}</div>
              </div>
              <div className="flex">
                <Badge value={openTree.health} />
                <button type="button" className="btn ghost sm" onClick={() => setOpenId(null)} aria-label="Close details">
                  <Icon name="close" size={14} />
                </button>
              </div>
            </div>

            <h3>Photographs</h3>
            {openTree.thumbnailImageId ? (
              <>
                <img
                  src={getImageUrl(openTree.thumbnailImageId)}
                  alt={`${openTree.commonName} at ${openTree.location}`}
                  style={{ width: '100%', borderRadius: 4, display: 'block', marginBottom: 6 }}
                />
                <p className="muted" style={{ fontSize: 11 }}>
                  <Link to={`/tree/${openTree.id}`}>Open the full record</Link> for every photograph.
                </p>
              </>
            ) : openTree.hasPhoto === false ? (
              <p className="muted">
                {openTree.photoNote || 'No photograph on file.'} <Link to={`/trees/edit/${openTree.id}`}>Attach one</Link>.
              </p>
            ) : (
              <p className="muted">Photographs are stored on the backend and served per tree. <Link to={`/tree/${openTree.id}`}>Open the full record</Link>.</p>
            )}

            <h3 style={{ marginTop: 14 }}>Measurements</h3>
            <dl className="kv">
              <dt>Height</dt><dd>{openTree.heightM ? `${formatNumber(openTree.heightM)} m` : '—'}</dd>
              <dt>Girth at 1.37 m</dt><dd>{openTree.girthCm ? `${formatNumber(openTree.girthCm)} cm` : '—'}</dd>
              <dt>DBH</dt><dd>{openTree.dbhCm ? `${formatNumber(openTree.dbhCm)} cm` : '—'}</dd>
              <dt>Canopy width</dt><dd>{openTree.canopyWidthM ? `${formatNumber(openTree.canopyWidthM)} m` : '—'}</dd>
              <dt>Age</dt><dd>{openTree.ageYears ? `${openTree.ageYears} years (estimate)` : '—'}</dd>
              <dt>Surveyor</dt><dd>{openTree.surveyor}</dd>
              <dt>Registered</dt><dd>{String(openTree.registeredAt || '').slice(0, 16).replace('T', ' ')}</dd>
            </dl>

            <h3 style={{ marginTop: 14 }}>Carbon breakdown (Chave et al. 2014)</h3>
            <div className="carbon-panel">
              <div className="carbon-line"><span>Above-ground biomass</span><b>{formatMass(openTree.biomassKg ? openTree.biomassKg / 1.26 : null)}</b></div>
              <div className="carbon-line"><span>Total biomass</span><b>{formatMass(openTree.biomassKg)}</b></div>
              <div className="carbon-line"><span>Carbon stored (47% of biomass)</span><b>{formatMass(openTree.carbonKg)}</b></div>
              <div className="carbon-line"><span>CO₂ equivalent (× 3.6667)</span><b>{formatMass(openTree.co2eKg)}</b></div>
              <div className="carbon-line"><span>Annual sequestration</span><b>{formatMass(openTree.annualCo2eKg)}/yr</b></div>
            </div>
            <p className="muted" style={{ fontSize: 11, marginTop: 6 }}>
              Estimated from species wood density, height and DBH. Not a direct measurement.
            </p>

            <h3 style={{ marginTop: 14 }}>Species identification</h3>
            <p className="muted">
              {openTree.commonName} ({openTree.scientificName || 'scientific name not recorded'}).
              PlantNet results and confidence are stored per image; low confidence requires manual verification.
            </p>

            <h3 style={{ marginTop: 14 }}>Location</h3>
            {openTree.latitude != null ? (
              <TreeMap
                points={[{ id: openTree.id, lat: Number(openTree.latitude), lng: Number(openTree.longitude), health: openTree.health, code: openTree.treeCode }]}
                heightClass="mini"
                showLegend={false}
              />
            ) : <p className="muted">No GPS point recorded.</p>}

            <h3 style={{ marginTop: 14 }}>Notes</h3>
            <textarea rows="3" defaultValue={openTree.notes || ''} aria-label="Field notes" disabled={!canSurvey} />
            {!canSurvey && <p className="muted" style={{ fontSize: 11 }}>Viewers can read notes but not edit them.</p>}

            <h3 style={{ marginTop: 14 }}>Audit trail</h3>
            <ul className="muted" style={{ paddingLeft: 16, margin: 0, fontSize: 11.5 }}>
              <li>{String(openTree.registeredAt || '').slice(0, 10)} registered by {openTree.surveyor}</li>
              <li>{openTree.assessedAt ? `${String(openTree.assessedAt).slice(0, 10)} health assessed` : 'No health assessment yet'}</li>
              <li>Status: {String(openTree.status).toLowerCase()}</li>
            </ul>

            <div className="actions">
              <Link to={`/tree/${openTree.id}`} className="btn ghost">Open full record</Link>
              {canReview && openTree.status === 'SUBMITTED' && (
                <>
                  <button type="button" className="btn danger" onClick={() => review(openTree, 'REJECT')}>Reject</button>
                  <button type="button" className="btn" onClick={() => review(openTree, 'APPROVE')}>Approve</button>
                </>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
