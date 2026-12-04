/**
 * Google basemaps through the Map Tiles API, which is the Google service meant for
 * non-Google map renderers such as Leaflet. A key alone is not enough: the key's
 * Cloud project needs the Map Tiles API enabled and billing turned on, so every
 * failure here is reported to the map instead of breaking it.
 */
const KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

export const hasGoogleTilesKey = Boolean(KEY);

/** Session tokens are cached per map type; the promise also de-duplicates requests. */
const sessions = new Map();

export function getGoogleSession(mapType = 'roadmap') {
  if (!KEY) return Promise.reject(new Error('No Google Maps key is configured (VITE_GOOGLE_MAPS_API_KEY).'));
  if (sessions.has(mapType)) return sessions.get(mapType);

  const request = fetch(`https://tile.googleapis.com/v1/createSession?key=${encodeURIComponent(KEY)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mapType, language: 'en', region: 'IN' }),
  }).then(async (response) => {
    if (!response.ok) {
      throw new Error(
        response.status === 403 || response.status === 401
          ? 'This Google key cannot serve map tiles.'
          : `Google tiles answered HTTP ${response.status}.`
      );
    }
    const data = await response.json();
    if (!data.session) throw new Error('Google tiles returned no session.');
    return data.session;
  });

  sessions.set(mapType, request);
  // A rejected promise must not be cached, or one transient failure would stick.
  request.catch(() => sessions.delete(mapType));
  return request;
}

export function googleTileUrl(session) {
  return `https://tile.googleapis.com/v1/2dtiles/{z}/{x}/{y}?session=${encodeURIComponent(session)}&key=${encodeURIComponent(KEY)}`;
}
