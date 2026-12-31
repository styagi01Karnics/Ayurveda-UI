import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  citiesForState,
  fetchCitiesForState,
  fetchIndianStates,
  resetIndianLocationsCache,
} from '@/lib/indianLocations';

const statesPayload = {
  error: false,
  msg: 'states retrieved',
  data: {
    name: 'India',
    states: [
      { name: 'Maharashtra' },
      { name: 'Uttarakhand' },
      { name: 'Delhi' },
    ],
  },
};

const uttarakhandCities = {
  error: false,
  msg: 'cities retrieved',
  data: ['Dehradun', 'Pithorāgarh', 'Haldwani', 'Garhwāl Division'],
};

const maharashtraCities = {
  error: false,
  msg: 'cities retrieved',
  data: ['Mumbai', 'Pune', 'Nagpur'],
};

function jsonResponse(body: unknown) {
  return {
    ok: true,
    json: async () => body,
  } as Response;
}

describe('indianLocations', () => {
  beforeEach(() => {
    resetIndianLocationsCache();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/countries/states/q')) {
          return jsonResponse(statesPayload);
        }
        if (url.includes('state=Uttarakhand')) {
          return jsonResponse(uttarakhandCities);
        }
        if (url.includes('state=Maharashtra')) {
          return jsonResponse(maharashtraCities);
        }
        return jsonResponse({ error: false, data: [] });
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    resetIndianLocationsCache();
  });

  it('loads Indian states from the open API', async () => {
    const states = await fetchIndianStates();
    expect(states).toEqual(['Delhi', 'Maharashtra', 'Uttarakhand']);
    expect(fetch).toHaveBeenCalledWith(
      'https://countriesnow.space/api/v0.1/countries/states/q?country=India',
    );
  });

  it('returns Uttarakhand cities for Uttarakhand only', async () => {
    const cities = await fetchCitiesForState('Uttarakhand');
    expect(cities).toContain('Dehradun');
    expect(cities).toContain('Pithoragarh');
    expect(cities).not.toContain('Mumbai');
    expect(cities).not.toContain('Garhwal Division');
  });

  it('keeps a saved city that is missing from the default list', () => {
    expect(citiesForState(['New Delhi'], 'Dwarka Sector 12')[0]).toBe(
      'Dwarka Sector 12',
    );
  });
});
