import React from 'react';

/**
 * 16px line icons drawn inline. Chosen per screen, not as decoration:
 * a map pin for the GIS page, a clipboard for assessment, a leaf for carbon.
 */
const PATHS = {
  dashboard: <><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /></>,
  projects: <><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></>,
  register: <><path d="M12 5v14M5 12h14" /></>,
  ai: <><rect x="4" y="4" width="16" height="16" rx="1" /><path d="M4 9h4M4 15h4M16 9h4M16 15h4M9 4v4M15 4v4M9 16v4M15 16v4" /></>,
  assess: <><rect x="5" y="4" width="14" height="17" rx="1" /><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3" /></>,
  inventory: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
  map: <><path d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11z" /><circle cx="12" cy="10" r="2.5" /></>,
  carbon: <><path d="M20 4c0 9-5.5 14-13 15C7 10 12 4 20 4z" /><path d="M6 20c1.5-5 4-8 9-10" /></>,
  recommend: <><path d="M4 20 9 15M9 6a3 3 0 1 0 0 5 3 3 0 0 0 0-5zM20 14a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM14 10l6-6M4 4l5 5" /></>,
  reports: <><path d="M12 3v10m0 0 4-4m-4 4-4-4" /><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" /></>,
  users: <><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3 2.7-5 6-5s6 2 6 5" /><path d="M16 5.5a3 3 0 0 1 0 5.6M18 20c0-2-.7-3.7-2-4.8" /></>,
  orgs: <><path d="M4 21V6l8-3v18M12 21h8V10l-8-4" /><path d="M7 9v.01M7 13v.01M7 17v.01M16 10v.01M16 14v.01M16 18v.01" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1" /></>,
  menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
  close: <><path d="M6 6l12 12M18 6 6 18" /></>,
  search: <><circle cx="11" cy="11" r="6" /><path d="M20 20l-4.2-4.2" /></>,
  left: <><path d="M14 6l-6 6 6 6" /></>,
  right: <><path d="M10 6l6 6-6 6" /></>,
  theme: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19" /></>,
  logout: <><path d="M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5" /><path d="M15 8l4 4-4 4M9 12h10" /></>,
  camera: <><path d="M4 8h3l2-2h6l2 2h3v11H4z" /><circle cx="12" cy="13" r="3" /></>,
  crosshair: <><circle cx="12" cy="12" r="7" /><path d="M12 2v4M12 18v4M2 12h4M18 12h4" /></>,
  alert: <><path d="M12 3 2 20h20z" /><path d="M12 9v5M12 17v.01" /></>,
  check: <><path d="M4 12l5 5L20 6" /></>,
  leaf: <><path d="M4 20c0-9 6-15 16-16 0 10-6 16-16 16z" /><path d="M4 20 14 10" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  download: <><path d="M12 4v10m0 0 4-4m-4 4-4-4" /><path d="M4 18h16" /></>,
  filter: <><path d="M3 5h18l-7 8v6l-4-2v-4z" /></>,
  external: <><path d="M14 4h6v6" /><path d="M20 4 10 14" /><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5v.01" /></>,
  footprint: <><ellipse cx="15.5" cy="7.5" rx="3" ry="4.5" /><ellipse cx="8" cy="16.5" rx="3" ry="4.5" /></>,
  car: <><path d="M4 15v-3l2-5h12l2 5v3" /><path d="M3 15h18" /><circle cx="7" cy="18" r="1.5" /><circle cx="17" cy="18" r="1.5" /></>,
  shirt: <><path d="M9 4 5 6l-2 5 3 1v7h12v-7l3-1-2-5-4-2a3 3 0 0 1-6 0z" /></>,
  food: <><path d="M3 11h18a9 9 0 0 1-18 0z" /><path d="M12 3c0 3-2 3.5-2 5M16 4.5c0 2-1.5 2.5-1.5 3.5" /></>,
  device: <><rect x="7" y="2" width="10" height="20" rx="2" /><path d="M11 18.5h2" /></>,
  streaming: <><rect x="3" y="4" width="18" height="12" rx="1" /><path d="M8 20h8M12 16v4" /><path d="M11 8.5l4 1.5-4 1.5z" /></>,
  cup: <><path d="M5 9h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z" /><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16" /><path d="M5 5h9" /></>,
  bell: <><path d="M18 15V10a6 6 0 1 0-12 0v5l-2 3h16z" /><path d="M10 21h4" /></>,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.1 1-1.1 1.8v.5" /><path d="M12 17.5v.01" /></>,
  print: <><path d="M7 8V3h10v5" /><rect x="4" y="8" width="16" height="8" rx="1" /><path d="M7 16h10v5H7z" /></>,
  layers: <><path d="M12 3 3 8l9 5 9-5z" /><path d="m3 13 9 5 9-5" /><path d="m3 17.5 9 5 9-5" /></>,
  expand: <><path d="M4 9V4h5M20 15v5h-5M15 4h5v5M9 20H4v-5" /></>,
  target: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="4" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></>,
};

export default function Icon({ name, size = 16, className = '' }) {
  const body = PATHS[name];
  if (!body) return null;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {body}
    </svg>
  );
}
