import { useCallback, useEffect, useRef, useState } from 'react';
import { DEPARTURES_POLL_INTERVAL_MS } from '../constants/transit';
import { fetchStopDepartures } from '../services/vbbApi';
import type { Departure } from '../types/transit';

interface UseStopDeparturesResult {
  departures: Departure[];
  isLoading: boolean;
  error: string | null;
  lastUpdatedAt: number | null;
  refresh: () => void;
}

export function useStopDepartures(stopId: string | null): UseStopDeparturesResult {
  const [departures, setDepartures] = useState<Departure[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const loadDepartures = useCallback(async (id: string, showSpinner: boolean) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    if (showSpinner) {
      setIsLoading(true);
    }
    setError(null);

    try {
      const data = await fetchStopDepartures(id, { duration: 60, results: 35 }, controller.signal);
      if (controller.signal.aborted) return;
      setDepartures(data.departures);
      setLastUpdatedAt(Date.now());
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setError(err instanceof Error ? err.message : 'Failed to load live departures.');
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!stopId) {
      abortRef.current?.abort();
      setDepartures([]);
      setError(null);
      setLastUpdatedAt(null);
      setIsLoading(false);
      return;
    }

    loadDepartures(stopId, true);

    const timer = window.setInterval(() => {
      loadDepartures(stopId, false);
    }, DEPARTURES_POLL_INTERVAL_MS);

    return () => {
      window.clearInterval(timer);
      abortRef.current?.abort();
    };
  }, [stopId, loadDepartures]);

  const refresh = useCallback(() => {
    if (stopId) {
      loadDepartures(stopId, true);
    }
  }, [stopId, loadDepartures]);

  return {
    departures,
    isLoading,
    error,
    lastUpdatedAt,
    refresh,
  };
}
