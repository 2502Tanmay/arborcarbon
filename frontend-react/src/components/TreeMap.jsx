import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import {
  Circle,
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import { HEALTH_COLORS } from '../utils/constants';
import { getGoogleSession, googleTileUrl, hasGoogleTilesKey } from '../utils/googleTiles';
import { clusterIcon, pickMarkerIcon, treeMarkerIcon } from '../utils/treeIcons';
import Icon from './Icon';
import TreeGlyph from './TreeGlyph';

const CARTO_BASE = 'https://{s}.basemaps.cartocdn.com';
const SATELLITE_URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const SATELLITE_ATTRIBUTION = 'Imagery &copy; Esri, Maxar, Earthstar Geographics';
const BASEMAP_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>';
const FALLBACK_CENTER = [18.6298, 73.7997];

function healthColor(health) {
  return HEALTH_COLORS[health] || '#9aa8a0';
}

/**
 * CARTO raster tiles take the Basemaps key as `?key=`. Without it the tiles come back with
 * an "API key required" watermark, so the key is appended whenever one is configured.
 */
const CARTO_KEY = import.meta.env.VITE_CARTO_API_KEY || '';
const cartoUrl = (style) =>
  `${CARTO_BASE}/${style}/{z}/{x}/{y}{r}.png${CARTO_KEY ? `?key=${encodeURIComponent(CARTO_KEY)}` : ''}`;

/** Basemap that follows the app theme, so the map never fights the page. */
const BASEMAPS = {
  light: { url: cartoUrl('light_all'), attribution: BASEMAP_ATTRIBUTION },
  dark: { url: cartoUrl('dark_all'), attribution: BASEMAP_ATTRIBUTION },
  satellite: { url: SATELLITE_URL, attribution: SATELLITE_ATTRIBUTION },
};

/** Order the layers button cycles through. Google is only offered when its key is set. */
const BASEMAP_ORDER = hasGoogleTilesKey ? ['street', 'satellite', 'google'] : ['street', 'satellite'];
const BASEMAP_LABELS = { street: 'Street map', satellite: 'Satellite', google: 'Google' };

const GOOGLE_TILE_ATTRIBUTION = 'Map data &copy; <a href="https://www.google.com/maps">Google</a>';

/**
 * Google Map Tiles layer. The session token is fetched once per mount, and a refusal
 * is handed back to the map so it can fall back to the street basemap.
 */
function GoogleTileLayer({ onUnavailable }) {
  const [session, setSession] = useState(null);
  useEffect(() => {
    let live = true;
    getGoogleSession('roadmap')
      .then((token) => {
        if (live) setSession(token);
      })
      .catch((error) => {
        if (live) onUnavailable(error.message);
      });
    return () => {
      live = false;
    };
  }, [onUnavailable]);

  if (!session) return null;
  return (
    <TileLayer
      key={session}
      url={googleTileUrl(session)}
      attribution={GOOGLE_TILE_ATTRIBUTION}
      maxZoom={20}
    />
  );
}

/** Reads the theme from <html data-theme> and follows live changes. */
function useTheme() {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme || 'light');
  useEffect(() => {
    const observer = new MutationObserver(() =>
      setTheme(document.documentElement.dataset.theme || 'light')
    );
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);
  return theme;
}

function FitBounds({ points, enabled }) {
  const map = useMap();
  useEffect(() => {
    if (!enabled || !points.length) return;
    if (points.length === 1) {
      map.setView([points[0].lat, points[0].lng], 16);
      return;
    }
    map.fitBounds(points.map((p) => [p.lat, p.lng]), { padding: [30, 30], maxZoom: 16 });
    // Fit only when the set of points changes size, so panning is not reset on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points.length, enabled, map]);
  return null;
}

/** Keeps Leaflet in sync when the map container itself is resized (split drag, layout). */
function InvalidateOnResize() {
  const map = useMap();
  useEffect(() => {
    const el = map.getContainer();
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    let frame = 0;
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => map.invalidateSize({ animate: false }));
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [map]);
  return null;
}

function PickHandler({ onPick }) {
  useMapEvents({
    click(event) {
      if (onPick) onPick(event.latlng);
    },
  });
  return null;
}

/** Reports zoom, centre and cursor position up to the scale bar / coordinate readout. */
function ViewTracker({ onView }) {
  const map = useMap();
  const lastMove = useRef(0);
  useEffect(() => {
    onView({ zoom: map.getZoom(), center: map.getCenter(), cursor: undefined });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);
  useMapEvents({
    zoomend() {
      onView({ zoom: map.getZoom(), center: map.getCenter(), cursor: undefined });
    },
    moveend() {
      onView({ zoom: map.getZoom(), center: map.getCenter(), cursor: undefined });
    },
    mousemove(event) {
      // Throttled: the readout does not need a render on every pixel of travel.
      const now = performance.now();
      if (now - lastMove.current < 90) return;
      lastMove.current = now;
      onView({ cursor: event.latlng });
    },
    mouseout() {
      onView({ cursor: null });
    },
  });
  return null;
}

/** A round scale length in metres for roughly 90 css pixels at this zoom. */
function scaleFor(lat, zoom) {
  const metersPerPixel = (40075016.686 * Math.cos((lat * Math.PI) / 180)) / (256 * 2 ** zoom);
  const target = metersPerPixel * 90;
  const power = 10 ** Math.floor(Math.log10(target));
  const nice = [10, 5, 2, 1].map((m) => m * power).find((v) => v <= target) || power;
  return {
    width: Math.max(18, Math.round(nice / metersPerPixel)),
    label: nice >= 1000 ? `${nice / 1000} km` : `${nice} m`,
  };
}

function PopupBody({ point, showCoords }) {
  return (
    <div className="map-popup">
      <b>{point.code || point.label || 'Tree'}</b>
      <dl className="map-popup-kv">
        {point.species && (
          <>
            <dt>Species</dt>
            <dd className="map-popup-species">
              <TreeGlyph species={point.species} size={13} />
              {point.species}
            </dd>
          </>
        )}
        {point.area && (<><dt>Area</dt><dd>{point.area}</dd></>)}
        {point.project && (<><dt>Project</dt><dd>{point.project}</dd></>)}
        <dt>Health</dt>
        <dd className="map-popup-health">
          <span className="pin" style={{ background: point.color || healthColor(point.health) }} />
          {(point.health || 'Not assessed').replace(/_/g, ' ').toLowerCase()}
        </dd>
        {point.meta && (<><dt>Carbon</dt><dd>{point.meta}</dd></>)}
        {showCoords && Number.isFinite(point.lat) && (
          <><dt>Coordinates</dt><dd className="mono">{point.lat.toFixed(5)}, {point.lng.toFixed(5)}</dd></>
        )}
      </dl>
      {point.id && (
        <Link className="btn sm ghost popup-link" to={`/tree/${point.id}`}>View tree details</Link>
      )}
    </div>
  );
}

/** One recorded tree on the map. */
function TreeMarker({ point, color, selected, showCoords, onSelect, onHover, size }) {
  const handlers = {};
  if (onSelect) handlers.click = () => onSelect(point);
  if (onHover) {
    handlers.mouseover = () => onHover(point.id);
    handlers.mouseout = () => onHover(null);
  }
  return (
    <Marker
      position={[point.lat, point.lng]}
      icon={treeMarkerIcon({ species: point.species, health: point.health, color, selected, size })}
      eventHandlers={Object.keys(handlers).length ? handlers : undefined}
    >
      {point.code && (
        <Tooltip direction="top" offset={[0, -(size / 2) - 2]} opacity={1} className="tree-tip">
          <b>{point.code}</b>
          {point.species ? ` · ${point.species}` : ''}
        </Tooltip>
      )}
      <Popup>
        <PopupBody point={{ ...point, color }} showCoords={showCoords} />
      </Popup>
    </Marker>
  );
}

/**
 * Grid clustering that follows the zoom level. Clicking a cluster zooms in; when the
 * group is small enough, or the map is already at its closest zoom, the members
 * spread out (spiderfy) around the cluster so each tree can be opened.
 */
const ClusterLayer = React.memo(function ClusterLayer({
  points,
  selectedId,
  highlightId,
  onSelect,
  onHover,
  colorFor,
  sizeFor,
  showCoords,
}) {
  const map = useMap();
  const [zoom, setZoom] = useState(map.getZoom());
  const [spider, setSpider] = useState(null);

  // A filtered-out tree must not stay on the map in a spread-out group.
  useEffect(() => setSpider(null), [points]);

  useMapEvents({
    zoomend: () => {
      setZoom(map.getZoom());
      // Positions were computed for the old zoom level, so a spread-out group is closed.
      setSpider(null);
    },
    dragstart: () => setSpider(null),
  });

  const groups = useMemo(() => {
    const cellSize = 66;
    const cells = new Map();
    points.forEach((p) => {
      const projected = map.project([p.lat, p.lng], zoom);
      const key = `${Math.floor(projected.x / cellSize)}:${Math.floor(projected.y / cellSize)}`;
      const cell = cells.get(key) || { lat: 0, lng: 0, items: [] };
      cell.lat += p.lat;
      cell.lng += p.lng;
      cell.items.push(p);
      cells.set(key, cell);
    });
    return Array.from(cells.entries()).map(([key, cell]) => ({
      key,
      lat: cell.lat / cell.items.length,
      lng: cell.lng / cell.items.length,
      items: cell.items,
    }));
  }, [points, zoom, map]);

  const spiderPoints = useMemo(() => {
    if (!spider) return [];
    const centre = map.latLngToContainerPoint([spider.lat, spider.lng]);
    const radius = Math.max(44, Math.min(96, 16 * spider.items.length + 26));
    const count = spider.items.length;
    return spider.items.map((p, i) => {
      const angle = (2 * Math.PI * i) / count - Math.PI / 2;
      return {
        point: p,
        origin: [spider.lat, spider.lng],
        position: map.containerPointToLatLng(
          L.point(centre.x + radius * Math.cos(angle), centre.y + radius * Math.sin(angle))
        ),
      };
    });
  }, [spider, map]);

  const openCluster = (group) => {
    if (spider && spider.key === group.key) {
      setSpider(null);
      return;
    }
    if (group.items.length <= 12 || zoom >= 17) {
      setSpider({ key: group.key, lat: group.lat, lng: group.lng, items: group.items });
      return;
    }
    map.setView([group.lat, group.lng], Math.min(zoom + 2, 18));
  };

  const colorOf = (p) => (colorFor ? colorFor(p) : healthColor(p.health));
  const sizeOf = (p) => (sizeFor ? sizeFor(p) : 30);

  return (
    <>
      {groups.map((group) => {
        if (group.items.length === 1) {
          const p = group.items[0];
          const color = colorOf(p);
          return (
            <TreeMarker
              key={`p-${p.id ?? `${p.lat}-${p.lng}`}`}
              point={p}
              color={color}
              size={sizeOf(p)}
              selected={p.id === selectedId || p.id === highlightId}
              showCoords={showCoords}
              onSelect={onSelect}
              onHover={onHover}
            />
          );
        }
        if (spider && spider.key === group.key) return null;
        return (
          <Marker
            key={`c-${group.key}-${zoom}`}
            position={[group.lat, group.lng]}
            icon={clusterIcon(group.items)}
            eventHandlers={{ click: () => openCluster(group) }}
          >
            <Popup>
              <div className="map-popup">
                <b>{group.items.length} trees in this area</b>
                <p className="muted" style={{ margin: '4px 0' }}>
                  Ring shows the condition mix. Click the cluster to zoom in, or to spread the trees out.
                </p>
                {group.items.slice(0, 5).map((p, i) => (
                  <div key={p.id ?? i} className="map-popup-species">
                    <TreeGlyph species={p.species} size={12} />
                    <Link to={`/tree/${p.id}`}>{p.code || 'Tree'}</Link>
                    {' · '}
                    {(p.health || 'Not assessed').toLowerCase()}
                  </div>
                ))}
              </div>
            </Popup>
          </Marker>
        );
      })}

      {spiderPoints.length > 0 && (
        <>
          {spiderPoints.map(({ origin, position }) => (
            <Polyline
              key={`l-${position.lat}-${position.lng}`}
              positions={[origin, [position.lat, position.lng]]}
              pathOptions={{ color: '#7d8a72', weight: 1, dashArray: '2 4', opacity: 0.9 }}
            />
          ))}
          {spiderPoints.map(({ point, position }) => (
            <Marker
              key={`s-${point.id ?? `${point.lat}-${point.lng}`}`}
              position={[position.lat, position.lng]}
              icon={treeMarkerIcon({
                species: point.species,
                health: point.health,
                color: colorOf(point),
                selected: point.id === selectedId || point.id === highlightId,
                size: sizeOf(point),
              })}
              eventHandlers={{
                click: () => onSelect?.(point),
                ...(onHover
                  ? { mouseover: () => onHover(point.id), mouseout: () => onHover(null) }
                  : {}),
              }}
            >
              <Tooltip direction="top" offset={[0, -15]} opacity={1} className="tree-tip">
                <b>{point.code || 'Tree'}</b>
                {point.species ? ` · ${point.species}` : ''}
              </Tooltip>
              <Popup>
                <PopupBody point={{ ...point, color: colorOf(point) }} showCoords={showCoords} />
              </Popup>
            </Marker>
          ))}
        </>
      )}
    </>
  );
});

/** Zoom, locate, basemap, fullscreen and reset, anchored over the map. */
function MapToolbar({ map, points, initialCenter, zoom, basemap, onCycleBasemap, message }) {
  const [notice, setNotice] = useState('');
  const wrapRef = useRef(null);
  const nextBasemap = BASEMAP_ORDER[(BASEMAP_ORDER.indexOf(basemap) + 1) % BASEMAP_ORDER.length];

  const withNotice = (text) => {
    setNotice(text);
    window.setTimeout(() => setNotice(''), 2600);
  };

  const locate = () => {
    if (!navigator.geolocation) { withNotice('Location is not available in this browser.'); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (map) map.setView([pos.coords.latitude, pos.coords.longitude], 16);
      },
      () => withNotice('Could not read your location. Check browser permission.'),
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const reset = () => {
    if (!map) return;
    if (points.length > 1) map.fitBounds(points.map((p) => [p.lat, p.lng]), { padding: [30, 30], maxZoom: 16 });
    else map.setView(initialCenter, zoom);
  };

  const fullscreen = () => {
    const el = wrapRef.current?.closest('.map-wrap') || wrapRef.current;
    if (!el) return;
    const finish = () => window.setTimeout(() => map?.invalidateSize(), 300);
    if (document.fullscreenElement) {
      document.exitFullscreen?.().then(finish).catch(() => {});
    } else {
      el.requestFullscreen?.().then(finish).catch(() => withNotice('Fullscreen was blocked by the browser.'));
    }
  };

  return (
    <div className="map-toolbar" ref={wrapRef} role="group" aria-label="Map controls">
      <button type="button" onClick={() => map?.zoomIn()} aria-label="Zoom in" title="Zoom in">+</button>
      <button type="button" onClick={() => map?.zoomOut()} aria-label="Zoom out" title="Zoom out">−</button>
      <button type="button" onClick={locate} aria-label="Locate me" title="Locate me"><Icon name="crosshair" size={14} /></button>
      <button type="button" onClick={reset} aria-label="Reset view" title="Reset view"><Icon name="target" size={14} /></button>
      <button
        type="button"
        onClick={onCycleBasemap}
        aria-label={`Basemap: ${BASEMAP_LABELS[basemap]}. Switch to ${BASEMAP_LABELS[nextBasemap].toLowerCase()}.`}
        title={`Basemap: ${BASEMAP_LABELS[basemap]}`}
      >
        <Icon name="layers" size={14} />
      </button>
      <button type="button" onClick={fullscreen} aria-label="Fullscreen" title="Fullscreen"><Icon name="expand" size={14} /></button>
      {(notice || message) && <span className="map-toolbar-note" role="status">{notice || message}</span>}
    </div>
  );
}

/** Scale bar and cursor coordinates, bottom-left over the map. */
function MapReadout({ view }) {
  const lat = view.center?.lat ?? FALLBACK_CENTER[0];
  const { width, label } = scaleFor(lat, view.zoom ?? 13);
  return (
    <div className="map-hud">
      <span className="scalebar" aria-label={`Scale ${label}`}>
        <span className="scalebar-bar" style={{ width }} />
        <span className="scalebar-label">{label}</span>
      </span>
      <span className="map-cursor mono">
        {view.cursor ? `${view.cursor.lat.toFixed(5)}, ${view.cursor.lng.toFixed(5)}` : 'Move over the map'}
      </span>
    </div>
  );
}

/**
 * Shared Leaflet map: species-crown markers coloured by condition, grid clustering that
 * follows the zoom level with spiderfy, hover tooltips, popups with tree links, optional
 * click-to-pick, optional legend, an optional toolbar, a scale bar and an optional marker
 * colour / size function for other data layers.
 */
export default function TreeMap({
  points = [],
  heightClass = 'map',
  mapHeight,
  fit = true,
  onPick,
  pickPosition,
  showLegend = false,
  center,
  zoom = 13,
  controls = false,
  colorFor,
  sizeFor,
  showCoords = false,
  highlightId = null,
  onHover,
}) {
  const theme = useTheme();
  const [map, setMap] = useState(null);
  const [basemap, setBasemap] = useState('street');
  const [basemapNote, setBasemapNote] = useState('');
  const [view, setView] = useState({ zoom, center: null, cursor: null });
  const valid = useMemo(
    () => points.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng)),
    [points]
  );
  const initialCenter = center || (valid.length ? [valid[0].lat, valid[0].lng] : FALLBACK_CENTER);
  const speciesInView = useMemo(
    () => Array.from(new Set(valid.map((p) => p.species).filter(Boolean))).slice(0, 8),
    [valid]
  );
  const accuracyPoint = useMemo(() => {
    if (highlightId == null) return null;
    const hit = valid.find((p) => p.id === highlightId);
    const accuracy = Number(hit?.accuracy);
    return hit && Number.isFinite(accuracy) && accuracy > 0 ? hit : null;
  }, [valid, highlightId]);

  const raster = basemap === 'satellite' ? BASEMAPS.satellite : BASEMAPS[theme === 'dark' ? 'dark' : 'light'];

  const googleUnavailable = useCallback((reason) => {
    setBasemapNote(`${reason} It needs the Map Tiles API and billing on the key's Cloud project. Showing the street map.`);
    setBasemap('street');
  }, []);

  const cycleBasemap = () => {
    setBasemapNote('');
    setBasemap((current) => BASEMAP_ORDER[(BASEMAP_ORDER.indexOf(current) + 1) % BASEMAP_ORDER.length]);
  };

  return (
    // MapContainer props are read once on mount, so a resized height is passed as a CSS
    // variable on the wrapper instead of through the container's style prop.
    <div
      className={`map-wrap ${controls ? 'has-toolbar' : ''}`}
      style={mapHeight ? { '--map-h': `${mapHeight}px` } : undefined}
    >
      <MapContainer
        center={initialCenter}
        zoom={zoom}
        className={heightClass}
        scrollWheelZoom
        zoomControl={!controls}
        style={{ zIndex: 1 }}
        ref={setMap}
      >
        {basemap === 'google' ? (
          <GoogleTileLayer onUnavailable={googleUnavailable} />
        ) : (
          <TileLayer key={basemap === 'satellite' ? 'sat' : theme} url={raster.url} attribution={raster.attribution} />
        )}
        <InvalidateOnResize />
        <FitBounds points={valid} enabled={fit} />
        <ViewTracker onView={(next) => setView((prev) => ({ ...prev, ...next }))} />
        {onPick && <PickHandler onPick={onPick} />}
        <ClusterLayer
          points={valid}
          colorFor={colorFor}
          sizeFor={sizeFor}
          showCoords={showCoords}
          highlightId={highlightId}
          onHover={onHover}
        />
        {accuracyPoint && (
          <Circle
            center={[accuracyPoint.lat, accuracyPoint.lng]}
            radius={Number(accuracyPoint.accuracy)}
            pathOptions={{ color: '#8a6a45', weight: 1, dashArray: '3 4', fillOpacity: 0.08 }}
          />
        )}
        {pickPosition && Number.isFinite(pickPosition.lat) && Number.isFinite(pickPosition.lng) && (
          <Marker position={[pickPosition.lat, pickPosition.lng]} icon={pickMarkerIcon()}>
            <Popup>Trees will be recorded at this point</Popup>
          </Marker>
        )}
      </MapContainer>
      {controls && (
        <>
          <MapToolbar
            map={map}
            points={valid}
            initialCenter={initialCenter}
            zoom={zoom}
            basemap={basemap}
            onCycleBasemap={cycleBasemap}
            message={basemapNote}
          />
          <MapReadout view={view} />
        </>
      )}
      {showLegend && (
        <div className="map-legend">
          <div className="legend">
            <span className="legend-cap">Condition</span>
            {Object.entries(HEALTH_COLORS).map(([name, color]) => (
              <span key={name}>
                <i style={{ background: color }} />
                {name}
              </span>
            ))}
            <span><i style={{ background: 'conic-gradient(#2f6b3c,#b06a12,#b3402c,#2f6b3c)' }} />cluster ring: condition mix</span>
          </div>
          {speciesInView.length > 0 && (
            <div className="legend">
              <span className="legend-cap">Species crown</span>
              {speciesInView.map((name) => (
                <span key={name}>
                  <TreeGlyph species={name} size={13} />
                  {name}
                </span>
              ))}
            </div>
          )}
          <div className="legend legend-note">
            Dense crown = healthy · sparse crown = unhealthy · bare outline = critical
            {sizeFor ? ' · symbol size = stored carbon' : ''}
          </div>
        </div>
      )}
    </div>
  );
}
