import { useState, useEffect, useCallback } from 'react';
import type { FavoriteLocation } from '@/types/weather';

const STORAGE_KEY = 'cosmoweather-favorites';

export function useFavorites() {
  const [favorites, setFavorites] = useState<FavoriteLocation[]>([]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) setFavorites(JSON.parse(stored));
    } catch {
      // ignore
    }
  }, []);

  const persist = useCallback((favs: FavoriteLocation[]) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(favs));
    } catch {
      // ignore
    }
  }, []);

  const addFavorite = useCallback((loc: FavoriteLocation) => {
    setFavorites((prev) => {
      if (prev.some((f) => f.latitude === loc.latitude && f.longitude === loc.longitude)) return prev;
      const updated = [...prev, loc];
      persist(updated);
      return updated;
    });
  }, [persist]);

  const removeFavorite = useCallback((id: string) => {
    setFavorites((prev) => {
      const updated = prev.filter((f) => f.id !== id);
      persist(updated);
      return updated;
    });
  }, [persist]);

  const isFavorite = useCallback((lat: number, lon: number) => {
    return favorites.some((f) => f.latitude === lat && f.longitude === lon);
  }, [favorites]);

  return { favorites, addFavorite, removeFavorite, isFavorite };
}
