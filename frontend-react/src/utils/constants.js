export const PALETTE = [
  '#2f6b3c',
  '#b06a12',
  '#6b9b37',
  '#8d6e63',
  '#c08a2e',
  '#b3402c',
  '#4a9e6b',
  '#7b6ea5',
  '#2d7d7a',
  '#1f6a8a',
];

/** Species keep one colour across charts, badges, the map legend and tables. */
export const SPECIES_COLORS = {
  Neem: '#2f6b3c',
  Banyan: '#6b9b37',
  Mango: '#b06a12',
  Teak: '#8d6e63',
  Copperpod: '#c08a2e',
  Gulmohar: '#b3402c',
  'Rain Tree': '#4a9e6b',
  Badam: '#7b6ea5',
};

export function speciesColor(name, index = 0) {
  return SPECIES_COLORS[name] || PALETTE[index % PALETTE.length];
}

export const HEALTH_COLORS = {
  HEALTHY: '#2f6b3c',
  MODERATE: '#b06a12',
  UNHEALTHY: '#a34a0f',
  CRITICAL: '#b3402c',
  'Not assessed': '#8a8f8b',
};

export const ROLE_LABELS = {
  ADMIN: 'Administrator',
  ORG_MANAGER: 'Organization Manager',
  SURVEYOR: 'Surveyor',
  VIEWER: 'Viewer',
};

export const DATA_SOURCES = {
  AI_PREDICTED: 'AI predicted',
  MANUAL: 'manual entry',
  VERIFIED: 'verified',
};

export const CONDITION_OPTIONS = [
  { value: 'GOOD', label: 'Good' },
  { value: 'FAIR', label: 'Fair' },
  { value: 'POOR', label: 'Poor' },
];

export const HEALTH_OPTIONS = [
  { value: 'HEALTHY', label: 'Healthy' },
  { value: 'MODERATE', label: 'Moderate' },
  { value: 'UNHEALTHY', label: 'Unhealthy' },
  { value: 'CRITICAL', label: 'Critical' },
];

export const PROJECT_STATUS_OPTIONS = [
  { value: 'PLANNED', label: 'Planned' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'ARCHIVED', label: 'Archived' },
];

export const TREE_STATUS_OPTIONS = [
  { value: 'DRAFT', label: 'Draft' },
  { value: 'SUBMITTED', label: 'Submitted' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
];

/** Leaf close-up is required because PlantNet needs one organ filling the frame. */
export const IMAGE_SLOTS = [
  { type: 'LEAVES_CANOPY', label: 'Leaf close-up', organ: 'leaf', required: true,
    hint: 'One or two leaves, filling the frame, no sky. PlantNet identifies from this photo.' },
  { type: 'FULL_TREE', label: 'Full tree', organ: 'habit', required: true,
    hint: 'Whole tree from about 3 m, base and crown in frame.' },
  { type: 'TRUNK_BARK', label: 'Trunk and bark', organ: 'bark', required: false,
    hint: 'Bark at 1.37 m breast height, for the record.' },
  { type: 'SURROUNDINGS', label: 'Surroundings', organ: null, required: false,
    hint: 'Ground within 3 m of the trunk, for relocation.' },
];

export const REPORT_TYPES = [
  { key: 'INVENTORY', label: 'Tree inventory' },
  { key: 'SPECIES_DIVERSITY', label: 'Species diversity' },
  { key: 'HEALTH', label: 'Tree health' },
  { key: 'BIOMASS', label: 'Biomass' },
  { key: 'CARBON_STORAGE', label: 'Carbon storage' },
  { key: 'ANNUAL_SEQUESTRATION', label: 'Annual sequestration' },
  { key: 'PROJECT_PERFORMANCE', label: 'Project performance' },
];

export const REPORT_FORMATS = ['PDF', 'XLSX', 'CSV'];

export const NAV_ITEMS = [
  { path: '/dashboard', label: 'Dashboard', icon: 'dashboard', roles: null, group: 'Overview' },
  { path: '/projects', label: 'Projects', icon: 'projects', roles: null, group: 'Overview' },
  { path: '/trees/new', label: 'Tree Registration', icon: 'register', roles: ['ADMIN', 'ORG_MANAGER', 'SURVEYOR'], group: 'Field work' },
  { path: '/ai', label: 'AI Identification', icon: 'ai', roles: ['ADMIN', 'ORG_MANAGER', 'SURVEYOR'], group: 'Field work' },
  { path: '/assess', label: 'Tree Assessment', icon: 'assess', roles: ['ADMIN', 'ORG_MANAGER', 'SURVEYOR'], group: 'Field work' },
  { path: '/inventory', label: 'Tree Inventory', icon: 'inventory', roles: null, group: 'Data' },
  { path: '/map', label: 'GIS Map', icon: 'map', roles: null, group: 'Data' },
  { path: '/carbon', label: 'Carbon Analytics', icon: 'carbon', roles: null, group: 'Data' },
  { path: '/impact', label: 'Environmental Impact', icon: 'leaf', roles: null, group: 'Data' },
  { path: '/footprint', label: 'Carbon Footprint', icon: 'footprint', roles: null, group: 'Data' },
  { path: '/recommendations', label: 'Recommendations', icon: 'recommend', roles: null, group: 'Data' },
  { path: '/reports', label: 'Reports', icon: 'reports', roles: null, group: 'Data' },
  { path: '/users', label: 'User Management', icon: 'users', roles: ['ADMIN', 'ORG_MANAGER'], group: 'Administration' },
  { path: '/orgs', label: 'Organizations', icon: 'orgs', roles: ['ADMIN', 'ORG_MANAGER'], group: 'Administration' },
  { path: '/settings', label: 'Settings', icon: 'settings', roles: null, group: 'Administration' },
];
