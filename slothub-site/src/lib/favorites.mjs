export const FAVORITES_STORAGE_KEY = 'slothub-favorites';
export const RECENT_STORAGE_KEY = 'slothub-recent';
export const FAVORITES_EVENT = 'slothub:favorites';

const limits = { [FAVORITES_STORAGE_KEY]: 60, [RECENT_STORAGE_KEY]: 12 };
const lists = new Map();
let storageFailed = false;

function normalize(values, limit) {
  return Array.isArray(values)
    ? [...new Set(values.filter((slug) => typeof slug === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(slug)))].slice(0, limit)
    : [];
}

function load(key, raw) {
  let values;
  try { values = JSON.parse(raw ?? '[]'); } catch { values = []; }
  lists.set(key, normalize(values, limits[key]));
}

function read(key) {
  if (typeof window === 'undefined') return [];
  if (!lists.has(key)) {
    try {
      load(key, window.localStorage.getItem(key));
    } catch {
      storageFailed = true;
      lists.set(key, []);
    }
  }
  return lists.get(key);
}

function write(key, values) {
  const list = normalize(values, limits[key]);
  lists.set(key, list);
  try {
    window.localStorage.setItem(key, JSON.stringify(list));
  } catch {
    storageFailed = true;
  }
  window.dispatchEvent(new Event(FAVORITES_EVENT));
}

export function getFavorites() { return read(FAVORITES_STORAGE_KEY); }
export function getRecent() { return read(RECENT_STORAGE_KEY); }
export function favoritesStorageFailed() { return storageFailed; }
export function removeFavorite(slug) { write(FAVORITES_STORAGE_KEY, getFavorites().filter((item) => item !== slug)); }
export function clearFavorites() { write(FAVORITES_STORAGE_KEY, []); }
export function toggleFavorite(slug) {
  const current = getFavorites();
  if (current.includes(slug)) removeFavorite(slug);
  else write(FAVORITES_STORAGE_KEY, [slug, ...current]);
}
export function recordRecent(slug) { write(RECENT_STORAGE_KEY, [slug, ...getRecent()]); }

export function subscribeFavorites(callback) {
  window.addEventListener(FAVORITES_EVENT, callback);
  return () => window.removeEventListener(FAVORITES_EVENT, callback);
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    try {
      if (event.storageArea !== window.localStorage) return;
      if (event.key === null) {
        lists.clear();
      } else if (Object.hasOwn(limits, event.key)) {
        // Read the latest value in case several changes arrived before this callback.
        load(event.key, window.localStorage.getItem(event.key));
      } else return;
    } catch {
      storageFailed = true;
    }
    window.dispatchEvent(new Event(FAVORITES_EVENT));
  });
}
