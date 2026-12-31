import { useEffect, useState } from 'react';
import {
  citiesForState,
  fetchCitiesForState,
  fetchIndianStates,
  statesWithSaved,
} from '@/lib/indianLocations';

export function useIndianLocations(selectedState?: string, currentCity?: string) {
  const [states, setStates] = useState<string[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [statesLoading, setStatesLoading] = useState(true);
  const [citiesLoading, setCitiesLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setStatesLoading(true);

    fetchIndianStates()
      .then((nextStates) => {
        if (!cancelled) {
          setStates(nextStates);
          setError(null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setStates([]);
          setError('Could not load Indian states.');
        }
      })
      .finally(() => {
        if (!cancelled) setStatesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const state = selectedState?.trim() ?? '';

    if (!state) {
      setCities([]);
      setCitiesLoading(false);
      return;
    }

    setCities([]);
    setCitiesLoading(true);
    fetchCitiesForState(state)
      .then((nextCities) => {
        if (!cancelled) {
          setCities(nextCities);
          setError(null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCities([]);
          setError('Could not load cities for the selected state.');
        }
      })
      .finally(() => {
        if (!cancelled) setCitiesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedState]);

  return {
    states: statesWithSaved(states, selectedState),
    cities: citiesForState(cities, currentCity),
    statesLoading,
    citiesLoading,
    error,
  };
}
