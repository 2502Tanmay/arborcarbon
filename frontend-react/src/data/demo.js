/**
 * Demo dataset. Used only when the Spring Boot API cannot be reached, and for the
 * "All projects" view the database does not yet contain. Every screen that shows
 * these rows labels them as demo data.
 */

export const DEMO_ORGS = {
  1: { id: 1, name: 'Pimpri Municipal Corp', color: '#1e4d2b' },
  2: { id: 2, name: 'Pune Smart City', color: '#1565c0' },
};

export const DEMO_PROJECTS = [
  { id: 3, name: 'AB', organizationId: 1, status: 'ACTIVE', targetTreeCount: null, carbonKg: 880.5, trees: 1 },
  { id: 4, name: 'Nigdi Green Belt', organizationId: 1, status: 'ACTIVE', targetTreeCount: 250, carbonKg: 8420, trees: 5 },
  { id: 5, name: 'Bhosari Spine Road', organizationId: 1, status: 'PLANNED', targetTreeCount: 120, carbonKg: 2110, trees: 3 },
  { id: 6, name: 'Pune Riverside', organizationId: 2, status: 'ACTIVE', targetTreeCount: 400, carbonKg: 5320, trees: 3 },
];

export const SPECIES = [
  { id: 1, common: 'Neem', scientific: 'Azadirachta indica', color: '#2f7d32', woodDensity: 0.68 },
  { id: 2, common: 'Banyan', scientific: 'Ficus benghalensis', color: '#6a8f3f', woodDensity: 0.58 },
  { id: 3, common: 'Mango', scientific: 'Mangifera indica', color: '#e67e22', woodDensity: 0.6 },
  { id: 4, common: 'Teak', scientific: 'Tectona grandis', color: '#8d6e63', woodDensity: 0.66 },
  { id: 5, common: 'Copperpod', scientific: 'Peltophorum pterocarpum', color: '#c9a227', woodDensity: 0.72 },
  { id: 6, common: 'Gulmohar', scientific: 'Delonix regia', color: '#d8434f', woodDensity: 0.5 },
  { id: 7, common: 'Rain Tree', scientific: 'Samanea saman', color: '#4a9e6b', woodDensity: 0.55 },
  { id: 8, common: 'Badam', scientific: 'Terminalia catappa', color: '#7b6ea5', woodDensity: 0.53 },
];

export const SPECIES_BY_ID = Object.fromEntries(SPECIES.map((s) => [s.id, s]));

const tree = (id, code, speciesId, extra) => ({
  id,
  treeCode: code,
  speciesId,
  commonName: SPECIES_BY_ID[speciesId].common,
  scientificName: SPECIES_BY_ID[speciesId].scientific,
  projectId: 3,
  projectName: 'AB',
  organizationId: 1,
  latitude: 18.6298,
  longitude: 73.7997,
  ...extra,
});

/** Twelve trees across the four PCMC projects. Tree UTC-2026-000002 matches the database row. */
export const DEMO_TREES = [
  tree(1, 'UTC-2026-000002', 3, {
    heightM: 9.4, girthCm: 96.2, dbhCm: 30.62, canopyWidthM: 6.1, ageYears: 26,
    health: 'HEALTHY', status: 'SUBMITTED', carbonKg: 880.5, biomassKg: 1873.4,
    co2eKg: 3229, annualCo2eKg: 435,
    location: 'Rupnagar Road, Morwadi, Pimpri', surveyor: 'Priya Deshpande',
    registeredAt: '2026-11-26T10:12:00', assessedAt: '2026-11-19T00:48:00',
    hasPhoto: false, photoNote: 'Full-tree photo not uploaded', gpsAccuracyM: 12,
  }),
  tree(2, 'UTC-2026-000003', 1, {
    heightM: 11.2, girthCm: 124.5, dbhCm: 39.63, canopyWidthM: 8.4, ageYears: 34,
    health: 'HEALTHY', status: 'APPROVED', carbonKg: 1642.8, biomassKg: 3495.3,
    co2eKg: 6023, annualCo2eKg: 512, projectId: 4, projectName: 'Nigdi Green Belt',
    location: 'Sector 27, Nigdi', surveyor: 'Amit Kulkarni',
    registeredAt: '2026-11-21T09:20:00', assessedAt: '2026-11-24T16:05:00',
    hasPhoto: true, gpsAccuracyM: 5,
  }),
  tree(3, 'UTC-2026-000004', 2, {
    heightM: 14.8, girthCm: 210.0, dbhCm: 66.85, canopyWidthM: 15.2, ageYears: 68,
    health: 'MODERATE', status: 'APPROVED', carbonKg: 5891.4, biomassKg: 12534.9,
    co2eKg: 21602, annualCo2eKg: 980, projectId: 4, projectName: 'Nigdi Green Belt',
    location: 'Akurdi Railway Road', surveyor: 'Priya Deshpande',
    registeredAt: '2026-11-18T08:40:00', assessedAt: '2026-11-20T11:30:00',
    hasPhoto: true, gpsAccuracyM: 8,
  }),
  tree(4, 'UTC-2026-000005', 4, {
    heightM: 8.1, girthCm: 71.0, dbhCm: 22.6, canopyWidthM: 4.5, ageYears: 19,
    health: 'UNHEALTHY', status: 'SUBMITTED', carbonKg: 412.6, biomassKg: 877.9,
    co2eKg: 1513, annualCo2eKg: 231, projectId: 4, projectName: 'Nigdi Green Belt',
    location: 'Chinchwad Station Road', surveyor: 'Amit Kulkarni',
    registeredAt: '2026-11-17T15:05:00', assessedAt: '2026-11-18T10:15:00',
    hasPhoto: true, gpsAccuracyM: 6,
  }),
  tree(5, 'UTC-2026-000006', 5, {
    heightM: 7.6, girthCm: 64.2, dbhCm: 20.44, canopyWidthM: 5.8, ageYears: 21,
    health: 'HEALTHY', status: 'APPROVED', carbonKg: 356.9, biomassKg: 759.4,
    co2eKg: 1309, annualCo2eKg: 198, projectId: 4, projectName: 'Nigdi Green Belt',
    location: 'Pimpri Chowk', surveyor: 'Priya Deshpande',
    registeredAt: '2026-11-14T12:00:00', assessedAt: '2026-11-15T09:10:00',
    hasPhoto: true, gpsAccuracyM: 9,
  }),
  tree(6, 'UTC-2026-000007', 6, {
    heightM: 6.4, girthCm: 52.8, dbhCm: 16.81, canopyWidthM: 4.2, ageYears: 15,
    health: 'MODERATE', status: 'SUBMITTED', carbonKg: 188.2, biomassKg: 400.4,
    co2eKg: 690, annualCo2eKg: 121, projectId: 5, projectName: 'Bhosari Spine Road',
    location: 'Spine Road, Bhosari', surveyor: 'Amit Kulkarni',
    registeredAt: '2026-11-12T10:45:00', assessedAt: '2026-11-13T14:20:00',
    hasPhoto: true, gpsAccuracyM: 7,
  }),
  tree(7, 'UTC-2026-000008', 7, {
    heightM: 10.5, girthCm: 143.0, dbhCm: 45.52, canopyWidthM: 13.6, ageYears: 41,
    health: 'HEALTHY', status: 'APPROVED', carbonKg: 2410.7, biomassKg: 5129.1,
    co2eKg: 8839, annualCo2eKg: 604, projectId: 5, projectName: 'Bhosari Spine Road',
    location: 'Spine Road, Bhosari', surveyor: 'Priya Deshpande',
    registeredAt: '2026-11-10T08:00:00', assessedAt: '2026-11-11T09:00:00',
    hasPhoto: true, gpsAccuracyM: 11,
  }),
  tree(8, 'UTC-2026-000009', 8, {
    heightM: 7.2, girthCm: 61.4, dbhCm: 19.54, canopyWidthM: 4.8, ageYears: 17,
    health: 'CRITICAL', status: 'SUBMITTED', carbonKg: 264.5, biomassKg: 562.8,
    co2eKg: 970, annualCo2eKg: 148, projectId: 5, projectName: 'Bhosari Spine Road',
    location: 'Morwadi, Pimpri', surveyor: 'Amit Kulkarni',
    registeredAt: '2026-11-08T16:30:00', assessedAt: '2026-11-09T08:30:00',
    hasPhoto: false, photoNote: 'Photo rejected: too dark', gpsAccuracyM: 18,
  }),
  tree(9, 'UTC-2026-000010', 1, {
    heightM: 9.8, girthCm: 104.0, dbhCm: 33.1, canopyWidthM: 7.1, ageYears: 29,
    health: 'HEALTHY', status: 'APPROVED', carbonKg: 1135.3, biomassKg: 2415.5,
    co2eKg: 4163, annualCo2eKg: 402, projectId: 6, projectName: 'Pune Riverside',
    organizationId: 2, location: 'Riverside Road, Pune', surveyor: 'Sneha Joshi',
    registeredAt: '2026-11-05T11:00:00', assessedAt: '2026-11-07T10:00:00',
    hasPhoto: true, gpsAccuracyM: 6,
  }),
  tree(10, 'UTC-2026-000011', 2, {
    heightM: 12.6, girthCm: 168.0, dbhCm: 53.48, canopyWidthM: 11.4, ageYears: 52,
    health: 'MODERATE', status: 'SUBMITTED', carbonKg: 3680.2, biomassKg: 7830.2,
    co2eKg: 13495, annualCo2eKg: 720, projectId: 6, projectName: 'Pune Riverside',
    organizationId: 2, location: 'Riverside Road, Pune', surveyor: 'Sneha Joshi',
    registeredAt: '2026-11-03T09:15:00', assessedAt: '2026-11-04T15:40:00',
    hasPhoto: true, gpsAccuracyM: 4,
  }),
  tree(11, 'UTC-2026-000012', 3, {
    heightM: 6.9, girthCm: 58.0, dbhCm: 18.46, canopyWidthM: 5.2, ageYears: 14,
    health: 'HEALTHY', status: 'DRAFT', carbonKg: 201.4, biomassKg: 428.5,
    co2eKg: 738, annualCo2eKg: 132, projectId: 6, projectName: 'Pune Riverside',
    organizationId: 2, location: 'Rupnagar Road, Pimpri', surveyor: 'Sneha Joshi',
    registeredAt: '2026-10-29T14:20:00', assessedAt: null,
    hasPhoto: false, photoNote: 'Survey not finished', gpsAccuracyM: 24,
  }),
  tree(12, 'UTC-2026-000013', 4, {
    heightM: 7.9, girthCm: 66.0, dbhCm: 21.0, canopyWidthM: 3.9, ageYears: 18,
    health: null, status: 'DRAFT', carbonKg: 322.8, biomassKg: 686.8,
    co2eKg: 1184, annualCo2eKg: 0, projectId: 4, projectName: 'Nigdi Green Belt',
    location: 'Rupnagar Road, Pimpri', surveyor: 'Priya Deshpande',
    registeredAt: '2026-10-27T10:30:00', assessedAt: null,
    hasPhoto: true, gpsAccuracyM: 10,
  }),
];

/** Tree UTC-2026-000002 is the only row in the live database for project AB. */
export const DEMO_AB_TREE = DEMO_TREES[0];

export const DEMO_USERS = [
  { id: 1, fullName: 'Asha Pawar', email: 'asha@pcmc.gov.in', role: 'ADMIN', organizationId: 1, organizationName: 'All organizations' },
  { id: 2, fullName: 'Ravi Shinde', email: 'ravi@pcmc.gov.in', role: 'ORG_MANAGER', organizationId: 1, organizationName: 'Pimpri Municipal Corp' },
  { id: 3, fullName: 'Priya Deshpande', email: 'priya@pcmc.gov.in', role: 'SURVEYOR', organizationId: 1, organizationName: 'Pimpri Municipal Corp' },
  { id: 4, fullName: 'Amit Kulkarni', email: 'amit@pcmc.gov.in', role: 'SURVEYOR', organizationId: 1, organizationName: 'Pimpri Municipal Corp' },
  { id: 5, fullName: 'Sneha Joshi', email: 'sneha@punecity.gov.in', role: 'ORG_MANAGER', organizationId: 2, organizationName: 'Pune Smart City' },
  { id: 6, fullName: 'Karan Mehta', email: 'karan@punecity.gov.in', role: 'VIEWER', organizationId: 2, organizationName: 'Pune Smart City' },
];

export const DEMO_ASSESSMENTS = [
  { treeId: 1, treeCode: 'UTC-2026-000002', species: 'Mango', health: 'HEALTHY', source: 'MANUAL', at: '2026-11-19T00:48:00' },
  { treeId: 3, treeCode: 'UTC-2026-000004', species: 'Banyan', health: 'MODERATE', source: 'MANUAL', at: '2026-11-20T11:30:00' },
  { treeId: 4, treeCode: 'UTC-2026-000005', species: 'Teak', health: 'UNHEALTHY', source: 'AI_PREDICTED', at: '2026-11-18T10:15:00' },
  { treeId: 8, treeCode: 'UTC-2026-000009', species: 'Badam', health: 'CRITICAL', source: 'MANUAL', at: '2026-11-09T08:30:00' },
  { treeId: 2, treeCode: 'UTC-2026-000003', species: 'Neem', health: 'HEALTHY', source: 'VERIFIED', at: '2026-11-24T16:05:00' },
];

export const DEMO_ALERTS = [
  { id: 1, kind: 'PENDING', text: '7 submissions await approval', action: 'Open inventory' },
  { id: 2, kind: 'GPS', text: '1 tree has GPS accuracy worse than 15 m', action: null },
  { id: 3, kind: 'PHOTO', text: '2 trees are missing a photograph', action: null },
  { id: 4, kind: 'AI', text: 'PlantNet 0.41 on UTC-2026-000009, verify the species manually', action: null },
];

export const DEMO_META = {
  lastSync: '19 Nov 2026 09:42',
  city: 'Pimpri-Chinchwad, Maharashtra',
  center: [18.6298, 73.7997],
};
