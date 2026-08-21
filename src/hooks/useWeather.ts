import { useState, useEffect, useCallback } from 'react';
import { fetchWeather, searchLocations, reverseGeocode } from '@/lib/weatherApi';
import type { GeoLocation, WeatherData } from '@/types/weather';

export function useWeather(location: GeoLocation | null) {
  const [data, setData] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (loc: GeoLocation) => {
    setLoading(true);
    setError(null);
    try {
      const weather = await fetchWeather(loc);
      setData(weather);
    } catch (e: any) {
      setError(e.message || 'Failed to load weather data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (location) load(location);
  }, [location, load]);

  useEffect(() => {
    if (!location) return;
    const interval = setInterval(() => load(location), 10 * 60 * 1000);
    return () => clearInterval(interval);
  }, [location, load]);

  return { data, loading, error, reload: () => location && load(location) };
}

export function useGeolocation() {
  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const request = useCallback(() => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser');
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lon: pos.coords.longitude });
        setError(null);
        setLoading(false);
      },
      (err) => {
        let msg = 'Unable to retrieve location';
        if (err.code === 1) msg = 'Location permission denied. Please search for a city instead.';
        else if (err.code === 2) msg = 'Location unavailable';
        else if (err.code === 3) msg = 'Location request timed out';
        setError(msg);
        setLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, []);

  return { coords, error, loading, request };
}

export function useLocationSearch() {
  const [results, setResults] = useState<GeoLocation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const search = useCallback(async (query: string) => {
    if (!query.trim()) {
      setResults([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await searchLocations(query);
      setResults(res);
    } catch (e: any) {
      setError(e.message);
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  return { results, loading, error, search };
}

export function useReverseGeocode() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resolve = useCallback(async (lat: number, lon: number): Promise<GeoLocation | null> => {
    setLoading(true);
    setError(null);
    try {
      const loc = await reverseGeocode(lat, lon);
      return loc;
    } catch (e: any) {
      setError(e.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  return { resolve, loading, error };
}
