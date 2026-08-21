import { useState, useRef, useEffect } from 'react';
import { Search, MapPin, X, Loader2, Star, StarOff, LocateFixed } from 'lucide-react';
import type { GeoLocation, FavoriteLocation } from '@/types/weather';

interface Props {
  onLocationSelect: (loc: GeoLocation) => void;
  onUseGeolocation: () => void;
  geoLoading: boolean;
  currentLocation: GeoLocation | null;
  favorites: FavoriteLocation[];
  isFavorite: boolean;
  onToggleFavorite: () => void;
}

export default function LocationSearch({
  onLocationSelect,
  onUseGeolocation,
  geoLoading,
  currentLocation,
  favorites,
  isFavorite,
  onToggleFavorite,
}: Props) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeoLocation[]>([]);
  const [loading, setLoading] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [showFavs, setShowFavs] = useState(false);
  const debounceRef = useRef<number | undefined>(undefined);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return;
    }
    clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=8&language=en&format=json`
        );
        const data = await res.json();
        setResults(data.results || []);
        setShowResults(true);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 350);
    return () => clearTimeout(debounceRef.current);
  }, [query]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowResults(false);
        setShowFavs(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleSelect = (loc: GeoLocation) => {
    onLocationSelect(loc);
    setQuery('');
    setResults([]);
    setShowResults(false);
    setShowFavs(false);
  };

  return (
    <div ref={containerRef} className="relative w-full max-w-2xl">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/60" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => { if (results.length) setShowResults(true); }}
            placeholder="Search city, state, or area in India..."
            className="w-full pl-12 pr-10 py-3.5 rounded-2xl bg-white/10 backdrop-blur-xl border border-white/20 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-cyan-400/50 transition-all"
          />
          {query && (
            <button
              onClick={() => { setQuery(''); setResults([]); }}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-white/60 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
          {loading && (
            <Loader2 className="absolute right-10 top-1/2 -translate-y-1/2 w-5 h-5 text-cyan-400 animate-spin" />
          )}
        </div>
        <button
          onClick={onUseGeolocation}
          disabled={geoLoading}
          title="Use my current location"
          className="flex-shrink-0 p-3.5 rounded-2xl bg-cyan-500/30 backdrop-blur-xl border border-cyan-400/40 text-cyan-100 hover:bg-cyan-500/40 transition-all disabled:opacity-50"
        >
          {geoLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <LocateFixed className="w-5 h-5" />}
        </button>
        {currentLocation && (
          <button
            onClick={onToggleFavorite}
            title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
            className="flex-shrink-0 p-3.5 rounded-2xl bg-yellow-500/20 backdrop-blur-xl border border-yellow-400/30 text-yellow-200 hover:bg-yellow-500/30 transition-all"
          >
            {isFavorite ? <Star className="w-5 h-5 fill-yellow-300" /> : <StarOff className="w-5 h-5" />}
          </button>
        )}
        <button
          onClick={() => { setShowFavs(!showFavs); setShowResults(false); }}
          title="Saved locations"
          className="flex-shrink-0 p-3.5 rounded-2xl bg-white/10 backdrop-blur-xl border border-white/20 text-white/80 hover:bg-white/20 transition-all"
        >
          <Star className="w-5 h-5" />
        </button>
      </div>

      {/* Search results dropdown */}
      {showResults && results.length > 0 && (
        <div className="absolute top-full mt-2 w-full rounded-2xl bg-slate-900/90 backdrop-blur-2xl border border-white/15 shadow-2xl overflow-hidden z-50 max-h-80 overflow-y-auto">
          {results.map((loc) => (
            <button
              key={`${loc.id}-${loc.latitude}`}
              onClick={() => handleSelect(loc)}
              className="w-full px-4 py-3 flex items-center gap-3 hover:bg-cyan-500/20 transition-colors text-left border-b border-white/5 last:border-0"
            >
              <MapPin className="w-4 h-4 text-cyan-400 flex-shrink-0" />
              <div className="min-w-0">
                <p className="text-white font-medium truncate">{loc.name}</p>
                <p className="text-white/50 text-sm truncate">
                  {[loc.admin1, loc.country].filter(Boolean).join(', ')}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Favorites dropdown */}
      {showFavs && (
        <div className="absolute top-full mt-2 w-full rounded-2xl bg-slate-900/90 backdrop-blur-2xl border border-white/15 shadow-2xl overflow-hidden z-50 max-h-80 overflow-y-auto">
          {favorites.length === 0 ? (
            <div className="px-4 py-6 text-center text-white/50">
              <Star className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p className="text-sm">No saved locations yet</p>
              <p className="text-xs mt-1">Star a location to save it here</p>
            </div>
          ) : (
            favorites.map((fav) => (
              <button
                key={fav.id}
                onClick={() => handleSelect({
                  id: 0,
                  name: fav.name,
                  latitude: fav.latitude,
                  longitude: fav.longitude,
                  country: 'India',
                  country_code: 'IN',
                  admin1: fav.admin1,
                })}
                className="w-full px-4 py-3 flex items-center gap-3 hover:bg-cyan-500/20 transition-colors text-left border-b border-white/5 last:border-0"
              >
                <Star className="w-4 h-4 text-yellow-400 fill-yellow-400 flex-shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-white font-medium truncate">{fav.name}</p>
                  {fav.admin1 && <p className="text-white/50 text-sm truncate">{fav.admin1}</p>}
                </div>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
