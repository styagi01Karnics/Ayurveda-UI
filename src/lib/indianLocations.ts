/**
 * Indian states and cities loaded from the CountriesNow open API.
 * https://countriesnow.space/api/v0.1/countries/states/q?country=India
 * https://countriesnow.space/api/v0.1/countries/state/cities/q?country=India&state=...
 */

const COUNTRIES_NOW_BASE = 'https://countriesnow.space/api/v0.1';
const INDIA = 'India';

const STATE_ALIASES: Record<string, string> = {
  'nct of delhi': 'Delhi',
  'national capital territory of delhi': 'Delhi',
  'new delhi': 'Delhi',
  pondicherry: 'Puducherry',
  orissa: 'Odisha',
  uttaranchal: 'Uttarakhand',
};

type CountriesNowResponse<T> = {
  error?: boolean;
  msg?: string;
  data?: T;
};

type IndiaStatesPayload = {
  states?: Array<{ name?: string } | string>;
};

let statesCache: string[] | null = null;
let statesInflight: Promise<string[]> | null = null;
const citiesCache = new Map<string, string[]>();
const citiesInflight = new Map<string, Promise<string[]>>();

export function normalizePlaceName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function uniqueSorted(names: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of names) {
    const name = normalizePlaceName(raw);
    if (!name || /\bDivision$/i.test(name)) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(name);
  }

  return result.sort((a, b) => a.localeCompare(b, 'en'));
}

export function resolveIndianStateName(state?: string): string {
  const value = normalizePlaceName(state ?? '');
  if (!value) return '';
  return STATE_ALIASES[value.toLowerCase()] ?? value;
}

function includeSavedValue(options: string[], current?: string): string[] {
  const value = current?.trim();
  if (!value) return options;
  if (options.some((option) => option.toLowerCase() === value.toLowerCase())) {
    return options;
  }
  return [value, ...options];
}

/** Keep a saved state visible even if the API list does not include it. */
export function statesWithSaved(states: string[], currentState?: string): string[] {
  return includeSavedValue(states, currentState);
}

/** Keep a saved city visible even if the API list does not include it. */
export function citiesForState(cities: string[], currentCity?: string): string[] {
  return includeSavedValue(cities, currentCity);
}

async function readCountriesNow<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('Could not load Indian locations.');
  }

  const payload = (await response.json()) as CountriesNowResponse<T>;
  if (payload.error || payload.data == null) {
    throw new Error(payload.msg || 'Could not load Indian locations.');
  }

  return payload.data;
}

export async function fetchIndianStates(): Promise<string[]> {
  if (statesCache) return statesCache;
  if (statesInflight) return statesInflight;

  statesInflight = (async () => {
    const url = `${COUNTRIES_NOW_BASE}/countries/states/q?country=${encodeURIComponent(INDIA)}`;
    const data = await readCountriesNow<IndiaStatesPayload>(url);
    const names = (data.states ?? []).map((entry) =>
      typeof entry === 'string' ? entry : (entry.name ?? ''),
    );
    statesCache = uniqueSorted(names);
    return statesCache;
  })();

  try {
    return await statesInflight;
  } finally {
    statesInflight = null;
  }
}

async function fetchCitiesByStateName(state: string): Promise<string[]> {
  const url =
    `${COUNTRIES_NOW_BASE}/countries/state/cities/q` +
    `?country=${encodeURIComponent(INDIA)}&state=${encodeURIComponent(state)}`;
  const data = await readCountriesNow<string[]>(url);
  return uniqueSorted(Array.isArray(data) ? data : []);
}

export async function fetchCitiesForState(state?: string): Promise<string[]> {
  const resolved = resolveIndianStateName(state);
  if (!resolved) return [];

  const cacheKey = resolved.toLowerCase();
  const cached = citiesCache.get(cacheKey);
  if (cached) return cached;

  const inflight = citiesInflight.get(cacheKey);
  if (inflight) return inflight;

  const request = (async () => {
    let cities = await fetchCitiesByStateName(resolved);

    if (
      cities.length === 0 &&
      resolved.toLowerCase() === 'dadra and nagar haveli and daman and diu'
    ) {
      const [dadra, daman] = await Promise.all([
        fetchCitiesByStateName('Dadra and Nagar Haveli'),
        fetchCitiesByStateName('Daman and Diu'),
      ]);
      cities = uniqueSorted([...dadra, ...daman]);
    }

    citiesCache.set(cacheKey, cities);
    return cities;
  })();

  citiesInflight.set(cacheKey, request);

  try {
    return await request;
  } finally {
    citiesInflight.delete(cacheKey);
  }
}

export function resetIndianLocationsCache() {
  statesCache = null;
  statesInflight = null;
  citiesCache.clear();
  citiesInflight.clear();
}
