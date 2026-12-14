import { useCallback, useEffect, useRef, useState } from 'react';
import { RADAR_POLL_INTERVAL_MS } from '../constants/transit';
import { fetchRadarVehicles } from '../services/vbbApi';
import type { RadarBounds, RadarMovement } from '../types/transit';

export interface RadarSnapshot {
  movements: RadarMovement[];
  fetchedAt: number; // performance.now() timestamp for 60fps interpolation
  wallClockAt: number; // Date.now() timestamp for UI display
}

interface UseRadarPollingResult {
  snapshot: RadarSnapshot;
  isLoading: boolean;
  error: string | null;
  isPaused: boolean;
  togglePause: () => void;
  setPaused: (paused: boolean) => void;
  refreshNow: () => void;
  secondsUntilNextPoll: number;
}

export function useRadarPolling(
  bounds: RadarBounds | null,
  enabled = true
): UseRadarPollingResult {
  const [snapshot, setSnapshot] = useState<RadarSnapshot>({
    movements: [],
    fetchedAt: performance.now(),
    wallClockAt: Date.now(),
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [secondsUntilNextPoll, setSecondsUntilNextPoll] = useState(
    Math.round(RADAR_POLL_INTERVAL_MS / 1000)
  );

  const abortRef = useRef<AbortController | null>(null);
  const boundsRef = useRef<RadarBounds | null>(bounds);
  const nextPollAtRef = useRef<number>(Date.now() + RADAR_POLL_INTERVAL_MS);

  boundsRef.current = bounds;

  const executeFetch = useCallback(async (targetBounds: RadarBounds | null) => {
    if (!targetBounds) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setError(null);

    try {
      const data = await fetchRadarVehicles(targetBounds, {}, controller.signal);
      if (controller.signal.aborted) return;

      const nowPerf = performance.now();
      const nowWall = Date.now();
      setSnapshot({
        movements: data.movements,
        fetchedAt: nowPerf,
        wallClockAt: nowWall,
      });
      nextPollAtRef.current = nowWall + RADAR_POLL_INTERVAL_MS;
      setSecondsUntilNextPoll(Math.round(RADAR_POLL_INTERVAL_MS / 1000));
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      const message =
        err instanceof Error ? err.message : 'Unable to reach VBB live radar API.';
      setError(message);
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  // Fetch immediately whenever bounds change and polling is active
  useEffect(() => {
    if (!bounds || !enabled || isPaused) return;
    executeFetch(bounds);
  }, [bounds, enabled, isPaused, executeFetch]);

  // Periodic polling interval + 1s countdown ticker
  useEffect(() => {
    if (!enabled || isPaused || !bounds) return;

    nextPollAtRef.current = Date.now() + RADAR_POLL_INTERVAL_MS;

    const pollTimer = window.setInterval(() => {
      executeFetch(boundsRef.current);
    }, RADAR_POLL_INTERVAL_MS);

    const countdownTimer = window.setInterval(() => {
      const remaining = Math.max(
        0,
        Math.ceil((nextPollAtRef.current - Date.now()) / 1000)
      );
      setSecondsUntilNextPoll(remaining);
    }, 1000);

    return () => {
      window.clearInterval(pollTimer);
      window.clearInterval(countdownTimer);
    };
  }, [bounds, enabled, isPaused, executeFetch]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const togglePause = useCallback(() => {
    setIsPaused((prev) => !prev);
  }, []);

  const refreshNow = useCallback(() => {
    executeFetch(boundsRef.current);
  }, [executeFetch]);

  return {
    snapshot,
    isLoading,
    error,
    isPaused,
    togglePause,
    setPaused: setIsPaused,
    refreshNow,
    secondsUntilNextPoll,
  };
}
