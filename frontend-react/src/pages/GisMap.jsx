import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import apiClient from '../api/client';
import Icon from '../components/Icon';
import TreeGlyph from '../components/TreeGlyph';
import TreeMap from '../components/TreeMap';
import { useAuth } from '../context/AuthContext';
import { DEMO_TREES, DEMO_META } from '../data/demo';
import { HEALTH_COLORS } from '../utils/constants';
import { formatMass, formatNumber } from '../utils/format';

const HEALTH_OPTIONS = ['HEALTHY', 'MODERATE', 'UNHEALTHY', 'CRITICAL'];
const LAYERS = [
  { value: 'health', label: 'Tree health' },
  { value: 'carbon', label: 'Carbon storage' },
  { value: 'density', label: 'Tree density' },
];

const MIN_MAP_HEIGHT = 320;

/** Carbon layer: darker green for more stored carbon. */
function carbonColor(carbonKg, max) {
  const share = max > 0 ? Number(carbonKg || 0) / max : 0;
  if (share >= 0.75) return '#2d5016';
  if (share >= 0.5) return '#4a7c59';
  if (share >= 0.25) return '#8bab6a';
  return '#cfe0b8';
}

/** Density layer: darker blue where more trees share the same locality. */
function densityColor(count) {
  if (count >= 10) return '#123c66';
  if (count >= 5) return '#1f6a8a';
  if (count >= 2) return '#4a90b8';
  return '#a8cbe0';
}

export default function GisMap() {
  const { user, isDemo } = useAuth();
  const [data, setData] = useState(null);
  const [speciesList, setSpeciesList] = useState([]);
  const [projects, setProjects] = useState([]);
  const [filters, setFilters] = useState({ species: '', project: '', health: '' });
  const [layer, setLayer] = useState('health');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [demoMode, setDemoMode] = useState(isDemo);
  const [error, setError] = useState('');
  const [railOpen, setRailOpen] = useState(true);
  const [hoverId, setHoverId] = useState(null);
  const [mapHeight, setMapHeight] = useState(() => {
    const saved = Number(localStorage.getItem('utc_map_height'));
    return Number.isFinite(saved) && saved >= MIN_MAP_HEIGHT ? saved : null;
  });
  const [resizing, setResizing] = useState(false);
  const stageRef = useRef(null);
  const dragRef = useRef(null);

  useEffect(() => {
    apiClient.get('/api/species').then((res) => setSpeciesList(res.data)).catch(() => {});
    apiClient.get('/api/projects').then((res) => setProjects(res.data)).catch(() => {});
  }, []);

  useEffect(() => {
    if (isDemo) { setLoading(false); setDemoMode(true); return undefined; }
    let cancelled = false;
    setLoading(true);
    const params = new URLSearchParams();
    if (filters.species) params.set('species_id', filters.species);
    if (filters.project) params.set('project_id', filters.project);
    if (filters.health) params.set('health', filters.health);
    apiClient
      .get(`/api/gis/trees${params.toString() ? `?${params.toString()}` : ''}`)
      .then((res) => {
        if (cancelled) return;
        setData(res.data);
        setError('');
        if (!(res.data.features || []).length) setDemoMode(true);
      })
      .catch((e) => {
        if (cancelled) return;
        setError(e.message);
        setDemoMode(true);
      })
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [filters, isDemo]);

  useEffect(() => {
    if (mapHeight) localStorage.setItem('utc_map_height', String(Math.round(mapHeight)));
  }, [mapHeight]);

  const demoRows = useMemo(() => {
    if (user?.role === 'ADMIN') return DEMO_TREES;
    return DEMO_TREES.filter((t) => t.organizationId === user?.organizationId);
  }, [user]);

  const points = useMemo(() => {
    if (demoMode) {
      return demoRows
        .filter((t) => t.latitude != null)
        .filter((t) => !filters.health || t.health === filters.health)
        .map((t) => ({
          id: t.id,
          lat: t.latitude,
          lng: t.longitude,
          health: t.health,
          code: t.treeCode,
          species: t.commonName,
          project: t.projectName,
          meta: `${formatMass(t.carbonKg)} C (est.) · ±${t.gpsAccuracyM} m GPS`,
          search: `${t.treeCode} ${t.commonName} ${t.projectName} ${t.location}`.toLowerCase(),
          accuracy: t.gpsAccuracyM,
          area: t.location,
          carbonKg: t.carbonKg,
        }));
    }
    const features = data?.features || [];
    return features.map((f) => {
      const p = f.properties;
      return {
        id: p.id,
        lat: Number(f.geometry.coordinates[1]),
        lng: Number(f.geometry.coordinates[0]),
        health: p.overall_condition,
        code: p.tree_code,
        species: p.common_name || p.scientific_name,
        project: p.project_name,
        meta: [
          p.height_m ? `${formatNumber(p.height_m, 1)} m tall` : null,
          p.dbh_cm ? `DBH ${formatNumber(p.dbh_cm, 1)} cm` : null,
          p.carbon_kg != null ? `${formatMass(p.carbon_kg)} C (est.)` : null,
        ].filter(Boolean).join(' · '),
        search: [p.tree_code, p.common_name, p.scientific_name, p.project_name, p.city, p.area, p.location_text]
          .filter(Boolean).join(' ').toLowerCase(),
        area: p.area || p.city,
        carbonKg: p.carbon_kg,
        accuracy: p.gps_accuracy_m,
      };
    });
  }, [data, demoMode, demoRows, filters.health]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return points;
    return points.filter((p) => p.search.includes(q));
  }, [points, search]);

  const healthCounts = useMemo(() => {
    const counts = {};
    visible.forEach((p) => { const k = p.health || 'Not assessed'; counts[k] = (counts[k] || 0) + 1; });
    return counts;
  }, [visible]);

  const withoutGps = demoMode ? demoRows.filter((t) => t.latitude == null).length : 0;
  const poorGps = visible.filter((p) => Number(p.accuracy) > 15).length;

  const maxCarbon = useMemo(
    () => visible.reduce((m, p) => Math.max(m, Number(p.carbonKg) || 0), 0),
    [visible]
  );
  const areaCounts = useMemo(() => {
    const counts = {};
    visible.forEach((p) => {
      const key = p.area || 'Area not recorded';
      counts[key] = (counts[key] || 0) + 1;
    });
    return counts;
  }, [visible]);
  const colorFor = useMemo(() => {
    if (layer === 'carbon') return (p) => carbonColor(p.carbonKg, maxCarbon);
    if (layer === 'density') return (p) => densityColor(areaCounts[p.area || 'Area not recorded'] || 1);
    return undefined;
  }, [layer, maxCarbon, areaCounts]);
  /**
   * Proportional symbols: the carbon layer draws bigger crowns for more stored carbon.
   * A cube root keeps the smaller values apart instead of piling them up at the minimum.
   */
  const sizeFor = useMemo(() => {
    if (layer !== 'carbon' || maxCarbon <= 0) return undefined;
    return (p) => 24 + Math.round(14 * Math.cbrt(Math.max(0, Number(p.carbonKg) || 0) / maxCarbon));
  }, [layer, maxCarbon]);
  const carbonShare = (p) => (maxCarbon > 0 ? Math.round(((Number(p.carbonKg) || 0) / maxCarbon) * 100) : 0);
  const totals = visible.length;
  const layerLegend = layer === 'carbon'
    ? [['#cfe0b8', 'low'], ['#8bab6a', 'moderate'], ['#4a7c59', 'high'], ['#2d5016', 'highest']]
    : layer === 'density'
      ? [['#a8cbe0', '1 tree'], ['#4a90b8', '2–4'], ['#1f6a8a', '5–9'], ['#123c66', '10+']]
      : null;

  const resetFilters = () => { setFilters({ species: '', project: '', health: '' }); setSearch(''); };
  const toggleHealth = (value) => setFilters({ ...filters, health: filters.health === value ? '' : value });

  const currentMapHeight = () => {
    const measured = stageRef.current?.querySelector('.leaflet-container')?.getBoundingClientRect().height;
    return mapHeight || measured || 400;
  };

  const startResize = (event) => {
    dragRef.current = { y: event.clientY, height: currentMapHeight() };
    try { event.currentTarget.setPointerCapture?.(event.pointerId); } catch { /* pointer already gone */ }
    setResizing(true);
  };
  const moveResize = (event) => {
    if (!dragRef.current) return;
    const next = dragRef.current.height + (event.clientY - dragRef.current.y);
    setMapHeight(Math.round(Math.max(MIN_MAP_HEIGHT, Math.min(window.innerHeight - 140, next))));
  };
  const endResize = (event) => {
    try { event.currentTarget.releasePointerCapture?.(event.pointerId); } catch { /* already released */ }
    dragRef.current = null;
    setResizing(false);
  };
  const keyResize = (event) => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    const step = event.key === 'ArrowDown' ? 40 : -40;
    setMapHeight(Math.round(Math.max(MIN_MAP_HEIGHT, Math.min(window.innerHeight - 140, currentMapHeight() + step))));
  };

  return (
    <div>
      <div className="pagehead compact">
        <div>
          <h1>GIS tree map</h1>
          <p>
            Every tree is drawn as its species crown and coloured by condition — dense crown healthy, sparse crown
            unhealthy, bare outline critical. Cluster rings show the condition mix inside the group; click one to zoom,
            or to spread the trees out. Hover a row below to find the same tree on the map.
          </p>
        </div>
        <div className="pagehead-actions">
          <span className="chip">{loading ? 'Loading' : `${visible.length} of ${points.length} shown`}</span>
          <Link to="/inventory" className="btn ghost">Open inventory</Link>
        </div>
      </div>

      {(demoMode || error) && (
        <div className="warnb">
          {error ? `Backend unavailable (${error}). ` : ''}
          Showing demo coordinates centred on Pimpri-Chinchwad, not live rows.
        </div>
      )}

      <div className="card">
        <div className="mini-stats">
          <button
            type="button"
            className="mini-stat"
            onClick={() => setFilters({ ...filters, health: '' })}
            aria-pressed={!filters.health}
            title="Show every condition"
          >
            <span className="l">Trees found</span>
            <b>{totals}</b>
          </button>
          {HEALTH_OPTIONS.map((h) => (
            <button
              type="button"
              className="mini-stat"
              key={h}
              onClick={() => toggleHealth(h)}
              aria-pressed={filters.health === h}
              title={`Filter to ${h.toLowerCase()} trees`}
            >
              <span className="l"><i className="dot" style={{ background: HEALTH_COLORS[h] }} />{h.toLowerCase()}</span>
              <b>{healthCounts[h] || 0}</b>
            </button>
          ))}
        </div>

        <div className="flex" style={{ margin: '0 0 10px' }}>
          <span className="chip">{totals} trees found</span>
          {withoutGps > 0 && <span className="chip">{withoutGps} tree(s) without GPS</span>}
          {poorGps > 0 && <span className="chip" style={{ borderLeft: '3px solid var(--amber)' }}>{poorGps} pin(s) worse than ±15 m</span>}
          {hoverId != null && (
            <span className="chip chip-link">Row {visible.findIndex((p) => p.id === hoverId) + 1} highlighted on the map</span>
          )}
        </div>

        {loading && !data && !demoMode ? (
          <div className="map-skel skel" aria-label="Loading map" />
        ) : visible.length ? (
          <>
            <div className="map-stage" ref={stageRef}>
              <div className={`map-rail${railOpen ? '' : ' is-closed'}`}>
                {railOpen ? (
                  <>
                    <div className="map-rail-head">
                      <b><Icon name="filter" size={13} /> Map filters</b>
                      <button
                        type="button"
                        className="btn ghost sm rail-close"
                        onClick={() => setRailOpen(false)}
                        aria-label="Hide map filters"
                      >
                        <Icon name="close" size={12} />
                      </button>
                    </div>

                    <label htmlFor="map-search" className="rail-label">Find a tree</label>
                    <div className="searchbar rail-search">
                      <Icon name="search" size={14} />
                      <input
                        id="map-search"
                        placeholder="Code, species, area"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                      />
                    </div>

                    <span className="rail-label">Condition</span>
                    <div className="rail-chips">
                      <button type="button" aria-pressed={!filters.health} onClick={() => setFilters({ ...filters, health: '' })}>
                        All
                      </button>
                      {HEALTH_OPTIONS.map((h) => (
                        <button
                          type="button"
                          key={h}
                          aria-pressed={filters.health === h}
                          onClick={() => toggleHealth(h)}
                        >
                          <i className="dot" style={{ background: HEALTH_COLORS[h] }} />
                          {h.toLowerCase()}
                        </button>
                      ))}
                    </div>

                    <span className="rail-label">Colour layer</span>
                    <div className="rail-chips">
                      {LAYERS.map((l) => (
                        <button
                          type="button"
                          key={l.value}
                          aria-pressed={layer === l.value}
                          onClick={() => setLayer(l.value)}
                        >
                          {l.label}
                        </button>
                      ))}
                    </div>

                    {!demoMode && (
                      <>
                        <label htmlFor="map-species" className="rail-label">Species</label>
                        <select id="map-species" value={filters.species} onChange={(e) => setFilters({ ...filters, species: e.target.value })}>
                          <option value="">All species</option>
                          {speciesList.map((s) => <option key={s.id} value={s.id}>{s.commonName || s.scientificName}</option>)}
                        </select>

                        <label htmlFor="map-project" className="rail-label">Project</label>
                        <select id="map-project" value={filters.project} onChange={(e) => setFilters({ ...filters, project: e.target.value })}>
                          <option value="">All projects</option>
                          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                        </select>
                      </>
                    )}

                    <div className="rail-foot">
                      <span className="muted">{visible.length} shown</span>
                      <button type="button" className="btn ghost sm" onClick={resetFilters}>Reset</button>
                    </div>
                  </>
                ) : (
                  <button type="button" className="map-rail-open" onClick={() => setRailOpen(true)} aria-expanded={false}>
                    <Icon name="filter" size={13} /> Filters
                  </button>
                )}
              </div>

              <TreeMap
                points={visible}
                heightClass="map big"
                mapHeight={mapHeight || undefined}
                showLegend={layer === 'health'}
                center={DEMO_META.center}
                zoom={13}
                controls
                colorFor={colorFor}
                sizeFor={sizeFor}
                highlightId={hoverId}
                onHover={setHoverId}
                showCoords
              />
            </div>

            <div
              className={`map-resizer${resizing ? ' on' : ''}`}
              role="separator"
              aria-orientation="horizontal"
              aria-label="Resize the map height"
              tabIndex={0}
              title="Drag, or use the arrow keys, to resize the map"
              onPointerDown={startResize}
              onPointerMove={moveResize}
              onPointerUp={endResize}
              onPointerCancel={endResize}
              onKeyDown={keyResize}
            >
              <span aria-hidden="true" />
            </div>

            {layerLegend && (
              <div className="legend" aria-label={`${LAYERS.find((l) => l.value === layer)?.label} legend`}>
                {layerLegend.map(([color, label]) => (
                  <span key={label}><i style={{ background: color }} />{label}</span>
                ))}
                <span className="muted">
                  {layer === 'carbon'
                    ? 'ring colour follows stored carbon per tree and the crown grows with it; shape still shows the species'
                    : 'ring colour follows trees recorded in the same locality; crown shape still shows the species'}
                </span>
              </div>
            )}
          </>
        ) : (
          <div className="okb">
            No tree location matches these filters. A tree appears on the map only after GPS or a map pick is recorded.
          </div>
        )}
      </div>

      <div className="card card-flush mt">
        <div className="section-head" style={{ padding: '14px 16px 8px' }}>
          <h2>Coordinates in scope</h2>
          <span className="hint">hover a row to find it on the map</span>
        </div>
        <div className="tw" style={{ maxHeight: 420 }}>
          <table className="table-dense table-zebra">
            <thead>
              <tr><th>Tree</th><th>Species</th><th>Project</th><th>Area</th><th>Coordinates</th><th>Health</th><th className="num">Carbon (est.)</th></tr>
            </thead>
            <tbody>
              {visible.map((p) => (
                <tr
                  key={p.id}
                  className={hoverId === p.id ? 'hl' : undefined}
                  onMouseEnter={() => setHoverId(p.id)}
                  onMouseLeave={() => setHoverId(null)}
                >
                  <td className="nowrap"><Link to={`/tree/${p.id}`}><b>{p.code}</b></Link></td>
                  <td className="nowrap">
                    <span className="map-popup-species">
                      <TreeGlyph species={p.species} size={13} />
                      {p.species || 'Unidentified'}
                    </span>
                  </td>
                  <td>{p.project}</td>
                  <td>{p.area || '—'}</td>
                  <td className="mono">{Number(p.lng).toFixed(4)}, {Number(p.lat).toFixed(4)}</td>
                  <td>
                    <span style={{ color: HEALTH_COLORS[p.health] || '#8a8f8b', fontWeight: 600 }}>
                      {(p.health || 'Not assessed').toLowerCase()}
                    </span>
                  </td>
                  <td className="num">
                    <span className="cbar" title={`${formatMass(p.carbonKg)} C stored (model estimate)`}>
                      <i style={{ width: `${carbonShare(p)}%` }} />
                    </span>
                    {formatMass(p.carbonKg)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
