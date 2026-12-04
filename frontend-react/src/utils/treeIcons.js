import L from 'leaflet';
import { HEALTH_COLORS } from './constants';

/**
 * Map markers encode two things at once:
 *   shape     = species (broad canopy, palm, conifer, columnar, fruiting, flowering)
 *   fill/ring = condition (dense canopy when healthy, sparse when unhealthy, bare outline when critical)
 * The ring colour still follows the active layer, so the carbon and density layers keep working.
 */

const TRUNK = 'M11.3 15.4h1.4V21h-1.4z';

export const GLYPHS = {
  // Broad rounded canopy: Neem, Teak, Mahogany and other shade trees.
  round: `<g class="canopy"><circle cx="12" cy="9.3" r="6.3"/></g><path class="trunk" d="${TRUNK}"/>`,

  // Wide, spreading umbrella crown: Banyan, Peepal, Rain Tree, Copperpod.
  umbrella: `<g class="canopy"><path d="M12 2.4c5.2 0 9.2 3 9.2 6.3 0 1.3-1 2-2.4 2H5.2c-1.4 0-2.4-.7-2.4-2C2.8 5.4 6.8 2.4 12 2.4Z"/><path d="M12 10.4c3 0 5.4.9 5.4 2H6.6c0-1.1 2.4-2 5.4-2Z"/></g><path class="trunk" d="M11.3 12.4h1.4V21h-1.4z"/><path class="branch" d="M12 12.6 8.4 16M12 12.6l3.6 3.4"/>`,

  // Layered triangular crown: Pine, Deodar, Casuarina, Cypress.
  conifer: `<g class="canopy"><path d="M12 2.2 17.4 10.6H6.6L12 2.2Z"/><path d="M12 7 19.4 16.6H4.6L12 7Z"/></g><path class="trunk" d="M11.3 16.6h1.4V21h-1.4z"/>`,

  // Narrow upright crown: Ashoka and other columnar street trees.
  columnar: `<g class="canopy"><path d="M12 2.4c2.5 0 4.1 3.5 4.1 8s-1.6 7.2-4.1 7.2-4.1-2.7-4.1-7.2 1.6-8 4.1-8Z"/></g><path class="trunk" d="M11.4 17.2h1.2V21h-1.2z"/>`,

  // Fronds on a slim trunk: Palms and coconut.
  palm: `<g class="canopy"><path d="M12.4 11.6c-1.7-2.6-4.7-3.5-7.4-2.4 1.9 2.2 4.8 3 7.4 2.4Z"/><path d="M12.4 11.6c1.7-2.6 4.7-3.5 7.4-2.4-1.9 2.2-4.8 3-7.4 2.4Z"/><path d="M12.4 11.4C11.5 8.3 12.4 4.9 14.6 3c.4 3-.3 6.2-1.4 8.4Z"/><path d="M12.2 11.4C9.9 9.9 8.4 7 8.9 4.4c2.2 1.6 3.4 4.4 3.3 7Z"/><path d="M12.6 12.2c1.8-.8 4-.6 5.6.6-1.9.8-4.1.5-5.6-.6Z"/></g><path class="trunk" d="M11.7 21c.5-3.2.5-6 .3-9h1.5c.1 3-.2 6-.6 9Z"/>`,

  // Rounded crown with fruit: Mango, Badam, Tamarind, Jamun.
  fruit: `<g class="canopy"><circle cx="12" cy="9.2" r="6.2"/></g><g class="fruit"><circle cx="9.4" cy="10.4" r="1.1"/><circle cx="13.5" cy="7.8" r="1.1"/><circle cx="12.6" cy="11.9" r="1.1"/></g><path class="trunk" d="${TRUNK}"/>`,

  // Five-petal crown: Gulmohar, Jacaranda, Amaltas and other flowering trees.
  flower: `<g class="canopy"><path d="M12 2.6c1.5 0 2.6 1.3 2.5 2.7 1.3-.6 2.9-.2 3.5 1.1s.1 2.7-.9 3.4c1 .7 1.3 2.1.7 3.4s-2.3 1.6-3.5 1c.1 1.4-1 2.6-2.3 2.6s-2.4-1.2-2.3-2.6c-1.2.6-2.9.3-3.5-1s-.1-2.7.9-3.4c-1-.7-1.3-2.1-.7-3.4s2.2-1.7 3.5-1.1C9.4 3.9 10.5 2.6 12 2.6Z"/></g><path class="trunk" d="M11.3 16.6h1.4V21h-1.4z"/>`,
};

const SHAPE_RULES = [
  { shape: 'palm', terms: ['palm', 'coconut', 'areca', 'fishtail', 'royal palm'] },
  { shape: 'conifer', terms: ['pine', 'deodar', 'cedar', 'cypress', 'spruce', 'fir', 'juniper', 'casuarina', 'thuja', 'araucaria'] },
  { shape: 'columnar', terms: ['ashoka', 'asoka', 'polyalthia'] },
  { shape: 'flower', terms: ['gulmohar', 'delonix', 'jacaranda', 'amaltas', 'laburnum', 'champak', 'magnolia', 'hibiscus', 'bougainvillea', 'frangipani', 'plumeria', 'crape'] },
  { shape: 'umbrella', terms: ['banyan', 'peepal', 'pipal', 'ficus', 'rain tree', 'saman', 'copperpod', 'peltophorum', 'siris', 'albizia', 'kadamba', 'silk'] },
  { shape: 'fruit', terms: ['mango', 'badam', 'tamarind', 'jackfruit', 'guava', 'amla', 'sapota', 'chikoo', 'custard', 'jamun', 'ber '] },
];

export const SHAPE_LABELS = {
  round: 'Rounded shade crown',
  umbrella: 'Spreading umbrella crown',
  conifer: 'Conical evergreen',
  columnar: 'Columnar street tree',
  palm: 'Palm fronds',
  fruit: 'Fruiting crown',
  flower: 'Flowering crown',
};

/** Shape key for a common or scientific species name; unknown species fall back to a rounded crown. */
export function speciesShape(name) {
  const text = String(name || '').toLowerCase();
  if (!text) return 'round';
  const hit = SHAPE_RULES.find((rule) => rule.terms.some((term) => text.includes(term)));
  return hit ? hit.shape : 'round';
}

const CONDITION_CLASS = {
  HEALTHY: 'c-healthy',
  MODERATE: 'c-moderate',
  UNHEALTHY: 'c-unhealthy',
  CRITICAL: 'c-critical',
};

function markColor(health) {
  return HEALTH_COLORS[health] || HEALTH_COLORS['Not assessed'];
}

/**
 * Marker icon. `size` lets a data layer scale the symbol (the carbon layer uses it to
 * show stored carbon proportionally); the default 30 px is the legend size.
 */
export function treeMarkerIcon({ species, health, color, selected = false, size = 30 }) {
  const shape = speciesShape(species);
  const condition = CONDITION_CLASS[health] || 'c-unknown';
  const mark = color || markColor(health);
  return L.divIcon({
    className: 'tree-pin-wrap',
    html:
      `<span class="tree-mark ${condition}${selected ? ' sel' : ''}" style="--mark:${mark};width:${size}px;height:${size}px">` +
      `<svg viewBox="0 0 24 24" aria-hidden="true">${GLYPHS[shape]}</svg></span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
}

/** Plain pin used for a map-picked position that is not a recorded tree yet. */
export function pickMarkerIcon() {
  return L.divIcon({
    className: 'tree-pin-wrap',
    html: '<span class="tree-mark c-unknown sel" style="--mark:#2d5016"><svg viewBox="0 0 24 24" aria-hidden="true"><g class="canopy"><circle cx="12" cy="9.3" r="6.3"/></g><path class="trunk" d="M11.3 15.4h1.4V21h-1.4z"/></svg></span>',
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -15],
  });
}

/** Cluster marker whose ring shows the condition mix inside the group. */
export function clusterIcon(items) {
  const count = items.length;
  const size = count > 50 ? 50 : count > 10 ? 44 : 38;
  const mix = { HEALTHY: 0, MODERATE: 0, UNHEALTHY: 0, CRITICAL: 0, 'Not assessed': 0 };
  items.forEach((item) => {
    const key = HEALTH_COLORS[item.health] ? item.health : 'Not assessed';
    mix[key] += 1;
  });
  let at = 0;
  const stops = Object.entries(mix)
    .filter(([, n]) => n > 0)
    .map(([name, n]) => {
      const from = (at / count) * 100;
      at += n;
      return `${HEALTH_COLORS[name]} ${from.toFixed(1)}% ${((at / count) * 100).toFixed(1)}%`;
    });
  const dominant = Object.entries(mix).sort((a, b) => b[1] - a[1])[0][0];
  return L.divIcon({
    className: 'tree-pin-wrap',
    html:
      `<span class="tree-cluster2" style="width:${size}px;height:${size}px;background:conic-gradient(${stops.join(',')})">` +
      `<span class="tree-cluster-n" style="color:${HEALTH_COLORS[dominant]}">${count}</span></span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
}
