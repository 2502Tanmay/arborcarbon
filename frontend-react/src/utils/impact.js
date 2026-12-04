/**
 * Environmental-impact derivations.
 *
 * Everything here is an aggregation of values the backend already stores
 * (biomass, carbon, CO2e, annual sequestration, health, coordinates, quality).
 * No carbon formula is re-implemented: CO2e is only converted from an existing
 * carbon value for display where the API does not send it per group.
 */

export const CO2_PER_CARBON = 44 / 12;

export const IMPACT_BENCHMARKS = {
  species: 8,
  carbonPerTreeKg: 500,
  annualCo2ePerTreeKg: 40,
};

export function co2FromCarbon(carbonKg) {
  const value = Number(carbonKg);
  return Number.isFinite(value) ? value * CO2_PER_CARBON : null;
}

export function percent(part, total) {
  const p = Number(part);
  const t = Number(total);
  if (!Number.isFinite(p) || !Number.isFinite(t) || t <= 0) return null;
  return (p / t) * 100;
}

export function groupByArea(trees) {
  const map = new Map();
  trees.forEach((t) => {
    const area = (t.area || '').trim() || 'Area not recorded';
    const row = map.get(area) || {
      area, trees: 0, healthy: 0, carbonKg: 0, co2eKg: 0, annualCo2eKg: 0,
    };
    row.trees += 1;
    if (t.health === 'HEALTHY') row.healthy += 1;
    row.carbonKg += Number(t.carbonKg) || 0;
    row.co2eKg += Number(t.co2eKg) || 0;
    row.annualCo2eKg += Number(t.annualCo2eKg) || 0;
    map.set(area, row);
  });
  return Array.from(map.values()).sort((a, b) => b.carbonKg - a.carbonKg);
}

export function qualityBreakdown(trees) {
  const counts = { HIGH: 0, MEDIUM: 0, LOW: 0 };
  let tagged = 0;
  trees.forEach((t) => {
    if (t.quality && counts[t.quality] != null) {
      counts[t.quality] += 1;
      tagged += 1;
    }
  });
  return { counts, tagged, untagged: trees.length - tagged };
}

export function healthBreakdown(trees) {
  const counts = { HEALTHY: 0, MODERATE: 0, UNHEALTHY: 0, CRITICAL: 0, 'Not assessed': 0 };
  trees.forEach((t) => {
    const key = t.health || 'Not assessed';
    if (counts[key] == null) counts['Not assessed'] += 1;
    else counts[key] += 1;
  });
  return counts;
}

/**
 * Environmental impact score.
 *
 * Six indicators, each converted to 0-100 against a stated reference benchmark,
 * then combined with fixed weights. Components with no data are left out and the
 * remaining weights are renormalised, so a missing field is never scored as zero.
 * The weights and benchmarks are display reference points, not an environmental
 * standard; the page lists every component so the number can be checked.
 */
export function impactScore({ totalTrees, healthyPct, speciesCount, carbonPerTreeKg, annualPerTreeKg, locatedPct, assessedPct }) {
  const components = [
    {
      key: 'health', label: 'Healthy share of assessed trees', weight: 30,
      benchmark: '100% healthy',
      points: healthyPct == null ? null : Math.min(100, healthyPct),
      display: healthyPct == null ? 'No health data' : `${Math.round(healthyPct)}%`,
    },
    {
      key: 'diversity', label: 'Species diversity', weight: 25,
      benchmark: `${IMPACT_BENCHMARKS.species} species = full marks`,
      points: speciesCount == null ? null : Math.min(100, (speciesCount / IMPACT_BENCHMARKS.species) * 100),
      display: speciesCount == null ? 'No species data' : `${speciesCount} species`,
    },
    {
      key: 'carbon', label: 'Carbon stock per tree', weight: 20,
      benchmark: `${IMPACT_BENCHMARKS.carbonPerTreeKg} kg per tree = full marks`,
      points: carbonPerTreeKg == null ? null : Math.min(100, (carbonPerTreeKg / IMPACT_BENCHMARKS.carbonPerTreeKg) * 100),
      display: carbonPerTreeKg == null ? 'No carbon data' : `${Math.round(carbonPerTreeKg)} kg/tree`,
    },
    {
      key: 'sequestration', label: 'Annual sequestration per tree', weight: 10,
      benchmark: `${IMPACT_BENCHMARKS.annualCo2ePerTreeKg} kg CO₂e per tree per year = full marks`,
      points: annualPerTreeKg == null ? null : Math.min(100, (annualPerTreeKg / IMPACT_BENCHMARKS.annualCo2ePerTreeKg) * 100),
      display: annualPerTreeKg == null ? 'No sequestration data' : `${Math.round(annualPerTreeKg)} kg CO₂e/tree/yr`,
    },
    {
      key: 'coverage', label: 'Trees with recorded coordinates', weight: 10,
      benchmark: '100% located',
      points: locatedPct == null ? null : Math.min(100, locatedPct),
      display: locatedPct == null ? 'No location data' : `${Math.round(locatedPct)}% located`,
    },
    {
      key: 'assessment', label: 'Trees with a health assessment', weight: 5,
      benchmark: '100% assessed',
      points: assessedPct == null ? null : Math.min(100, assessedPct),
      display: assessedPct == null ? 'No assessment data' : `${Math.round(assessedPct)}% assessed`,
    },
  ];

  const available = components.filter((c) => c.points != null);
  const weightUsed = available.reduce((sum, c) => sum + c.weight, 0);
  const weighted = available.reduce((sum, c) => sum + (c.weight * c.points) / 100, 0);

  return {
    score: totalTrees && weightUsed ? Math.round((weighted / weightUsed) * 100) : null,
    weightUsed,
    components,
  };
}

/** Build the same dashboard shape from the demo rows, for offline sessions. */
export function buildDemoImpact(trees, projects, meta) {
  const health = healthBreakdown(trees);
  const carbonKg = trees.reduce((s, t) => s + (Number(t.carbonKg) || 0), 0);
  const co2eKg = trees.reduce((s, t) => s + (Number(t.co2eKg) || 0), 0);
  const annualCo2eKg = trees.reduce((s, t) => s + (Number(t.annualCo2eKg) || 0), 0);
  const biomassKg = trees.reduce((s, t) => s + (Number(t.biomassKg) || 0), 0);

  const speciesMap = new Map();
  trees.forEach((t) => {
    const row = speciesMap.get(t.commonName) || {
      name: t.commonName, count: 0, biomassKg: 0, carbonKg: 0, co2eKg: 0, annualCo2eKg: 0,
    };
    row.count += 1;
    row.biomassKg += Number(t.biomassKg) || 0;
    row.carbonKg += Number(t.carbonKg) || 0;
    row.co2eKg += Number(t.co2eKg) || 0;
    row.annualCo2eKg += Number(t.annualCo2eKg) || 0;
    speciesMap.set(t.commonName, row);
  });

  const scopedProjects = projects
    .filter((p) => trees.some((t) => t.projectId === p.id))
    .map((p) => {
      const rows = trees.filter((t) => t.projectId === p.id);
      return {
        id: p.id,
        name: p.name,
        status: p.status,
        targetTreeCount: p.targetTreeCount,
        trees: rows.length,
        carbonKg: rows.reduce((s, t) => s + (Number(t.carbonKg) || 0), 0),
        progressPct: p.targetTreeCount ? Math.round((rows.length / p.targetTreeCount) * 1000) / 10 : null,
      };
    });

  const months = Array.from(new Set(trees.map((t) => String(t.registeredAt).slice(0, 7)))).sort();
  const sequestrationTrend = months.map((month) => {
    const upTo = trees.filter((t) => String(t.registeredAt).slice(0, 7) <= month);
    return {
      month,
      annualCo2eKg: upTo.reduce((s, t) => s + (Number(t.annualCo2eKg) || 0), 0),
      cumulativeTrees: upTo.length,
    };
  });

  return {
    demo: true,
    scopeNote: 'Demo dataset',
    kpis: {
      totalTrees: trees.length,
      totalSpecies: speciesMap.size,
      healthy: health.HEALTHY,
      unhealthy: health.UNHEALTHY + health.CRITICAL,
      biomassKg, carbonKg, co2eKg, annualCo2eKg,
    },
    healthDistribution: Object.entries(health).map(([name, count]) => ({ name, count })),
    speciesDistribution: Array.from(speciesMap.values()).map((s) => ({ name: s.name, count: s.count })),
    carbonBySpecies: Array.from(speciesMap.values()).sort((a, b) => b.carbonKg - a.carbonKg),
    projects: scopedProjects,
    sequestrationTrend,
    insights: [],
    geo: trees.filter((t) => t.latitude != null).map((t) => ({
      id: t.id, lat: t.latitude, lng: t.longitude, health: t.health, treeCode: t.treeCode,
    })),
    meta,
  };
}
