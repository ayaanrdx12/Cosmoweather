import { useState, useEffect, useCallback } from 'react';
import { CloudSun, Loader2, AlertCircle, RefreshCw, MapPin } from 'lucide-react';
import type { GeoLocation, FavoriteLocation } from '@/types/weather';
import { useWeather, useGeolocation } from '@/hooks/useWeather';
import { useFavorites } from '@/hooks/useFavorites';
import { reverseGeocode } from '@/lib/weatherApi';
import WeatherScene from '@/components/WeatherScene';
import EarthScene from '@/components/EarthScene';
import LocationSearch from '@/components/LocationSearch';
import LiveWeatherPanel from '@/components/LiveWeatherPanel';
import WeatherDetails from '@/components/WeatherDetails';
import ForecastSystem from '@/components/ForecastSystem';
import RiskAlerts from '@/components/RiskAlerts';
import WeatherCharts from '@/components/WeatherCharts';
import WeatherBubbles from '@/components/WeatherBubbles';

export default function App() {
  const [location, setLocation] = useState<GeoLocation | null>(null);
  const { data, loading, error, reload } = useWeather(location);
  const { coords, request: requestGeo, loading: geoLoading, error: geoError } = useGeolocation();
  const { favorites, addFavorite, removeFavorite, isFavorite } = useFavorites();
  const [showWelcome, setShowWelcome] = useState(true);

  // Handle geolocation result
  useEffect(() => {
    if (coords) {
      (async () => {
        const loc = await reverseGeocode(coords.lat, coords.lon);
        setLocation(loc);
        setShowWelcome(false);
      })();
    }
  }, [coords]);

  const handleLocationSelect = useCallback((loc: GeoLocation) => {
    setLocation(loc);
    setShowWelcome(false);
  }, []);

  const handleUseGeolocation = useCallback(() => {
    requestGeo();
  }, [requestGeo]);

  const handleToggleFavorite = useCallback(() => {
    if (!location) return;
    const favId = `${location.latitude},${location.longitude}`;
    if (isFavorite(location.latitude, location.longitude)) {
      removeFavorite(favId);
    } else {
      const fav: FavoriteLocation = {
        id: favId,
        name: location.name,
        admin1: location.admin1,
        latitude: location.latitude,
        longitude: location.longitude,
        addedAt: Date.now(),
      };
      addFavorite(fav);
    }
  }, [location, isFavorite, addFavorite, removeFavorite]);

  return (
    <div className="min-h-screen bg-slate-950 text-white relative overflow-x-hidden">
      {/* Ambient background */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/4 w-[600px] h-[600px] bg-cyan-500/10 rounded-full blur-[120px]" />
        <div className="absolute bottom-0 right-1/4 w-[500px] h-[500px] bg-blue-600/10 rounded-full blur-[100px]" />
        <div className="absolute top-1/2 left-1/2 w-[400px] h-[400px] bg-teal-500/5 rounded-full blur-[80px]" />
      </div>

      {/* Header */}
      <header className="relative z-30 px-4 sm:px-6 lg:px-8 pt-6 pb-4">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center gap-4 justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/30">
              <CloudSun className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">
                <span className="bg-gradient-to-r from-cyan-300 to-blue-400 bg-clip-text text-transparent">CosmoWeather</span>
              </h1>
              <p className="text-white/40 text-xs">India's Next-Gen Weather Platform</p>
            </div>
          </div>
          <LocationSearch
            onLocationSelect={handleLocationSelect}
            onUseGeolocation={handleUseGeolocation}
            geoLoading={geoLoading}
            currentLocation={location}
            favorites={favorites}
            isFavorite={location ? isFavorite(location.latitude, location.longitude) : false}
            onToggleFavorite={handleToggleFavorite}
          />
        </div>
      </header>

      {/* Welcome / Onboarding */}
      {showWelcome && !location && (
        <WelcomeScreen
          onUseGeolocation={handleUseGeolocation}
          geoLoading={geoLoading}
          geoError={geoError}
          onLocationSelect={handleLocationSelect}
        />
      )}

      {/* Loading state */}
      {loading && !data && (
        <div className="relative z-20 flex flex-col items-center justify-center min-h-[60vh] gap-4">
          <Loader2 className="w-12 h-12 text-cyan-400 animate-spin" />
          <p className="text-white/60 text-lg">Fetching live weather data...</p>
        </div>
      )}

      {/* Error state */}
      {error && !loading && (
        <div className="relative z-20 flex flex-col items-center justify-center min-h-[60vh] gap-4 px-4">
          <AlertCircle className="w-12 h-12 text-red-400" />
          <p className="text-white/80 text-lg text-center">{error}</p>
          <button
            onClick={() => location && reload()}
            className="px-6 py-2.5 rounded-xl bg-cyan-500/30 hover:bg-cyan-500/40 text-cyan-200 font-medium transition-all flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" /> Try Again
          </button>
        </div>
      )}

      {/* Main content */}
      {data && !loading && (
        <main className="relative z-20 px-4 sm:px-6 lg:px-8 pb-12 animate-fade-in">
          <div className="max-w-7xl mx-auto">
            {/* Interactive 3D Earth */}
            <section className="relative rounded-3xl overflow-hidden border border-white/10 mb-6 h-[420px] sm:h-[480px] lg:h-[600px]">
              <EarthScene
                latitude={data.location.latitude}
                longitude={data.location.longitude}
              />
              <div className="absolute top-4 left-4 z-10 pointer-events-none">
                <h2 className="text-white text-xl font-bold">Earth Explorer</h2>
                <p className="text-white/60 text-xs">Interactive 3D Globe</p>
              </div>
            </section>

            {/* Hero section with animated scene */}
            <section className="relative rounded-3xl overflow-hidden border border-white/10 mb-6 h-[420px] sm:h-[480px] lg:h-[540px]">
              <WeatherScene data={data} />
              {/* Overlay gradient for readability */}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent pointer-events-none" />

              {/* Floating weather bubbles */}
              <WeatherBubbles data={data} />

              {/* Location name */}
              <div className="absolute bottom-4 left-4 sm:bottom-6 sm:left-6 z-30">
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/30 backdrop-blur-md border border-white/10">
                  <MapPin className="w-4 h-4 text-cyan-300" />
                  <span className="text-white font-medium text-sm">
                    {data.location.name}
                    {data.location.admin1 && <span className="text-white/50">, {data.location.admin1}</span>}
                  </span>
                </div>
              </div>

              {/* Refresh button */}
              <button
                onClick={reload}
                className="absolute bottom-4 right-4 sm:bottom-6 sm:right-6 z-30 p-2.5 rounded-full bg-black/30 backdrop-blur-md border border-white/10 text-white/70 hover:text-white hover:bg-black/40 transition-all"
                title="Refresh data"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </section>

            {/* Dashboard grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left column - Live weather panel */}
              <div className="lg:col-span-1">
                <LiveWeatherPanel data={data} />
              </div>

              {/* Right column - Forecast + Charts */}
              <div className="lg:col-span-2 space-y-6">
                <WeatherCharts data={data} />
                <ForecastSystem data={data} />
              </div>
            </div>

            {/* Risk alerts - full width */}
            <div className="mt-6">
              <RiskAlerts data={data} />
            </div>

            {/* Weather details - full width */}
            <div className="mt-6">
              <WeatherDetails data={data} />
            </div>

            {/* Footer */}
            <footer className="mt-10 text-center text-white/30 text-sm">
              <p>CosmoWeather - Powered by Open-Meteo API | Real-time weather for India</p>
              <p className="text-xs mt-1">Data updates automatically every 10 minutes</p>
            </footer>
          </div>
        </main>
      )}
    </div>
  );
}

function WelcomeScreen({
  onUseGeolocation,
  geoLoading,
  geoError,
  onLocationSelect,
}: {
  onUseGeolocation: () => void;
  geoLoading: boolean;
  geoError: string | null;
  onLocationSelect: (loc: GeoLocation) => void;
}) {
  const [popular] = useState<GeoLocation[]>([
    { id: 1, name: 'Mumbai', latitude: 19.076, longitude: 72.8778, country: 'India', country_code: 'IN', admin1: 'Maharashtra' },
    { id: 2, name: 'Delhi', latitude: 28.6139, longitude: 77.209, country: 'India', country_code: 'IN', admin1: 'Delhi' },
    { id: 3, name: 'Bangalore', latitude: 12.9716, longitude: 77.5946, country: 'India', country_code: 'IN', admin1: 'Karnataka' },
    { id: 4, name: 'Chennai', latitude: 13.0827, longitude: 80.2707, country: 'India', country_code: 'IN', admin1: 'Tamil Nadu' },
    { id: 5, name: 'Kolkata', latitude: 22.5726, longitude: 88.3639, country: 'India', country_code: 'IN', admin1: 'West Bengal' },
    { id: 6, name: 'Hyderabad', latitude: 17.385, longitude: 78.4867, country: 'India', country_code: 'IN', admin1: 'Telangana' },
    { id: 7, name: 'Pune', latitude: 18.5204, longitude: 73.8567, country: 'India', country_code: 'IN', admin1: 'Maharashtra' },
    { id: 8, name: 'Jaipur', latitude: 26.9124, longitude: 75.7873, country: 'India', country_code: 'IN', admin1: 'Rajasthan' },
  ]);

  return (
    <div className="relative z-20 flex flex-col items-center justify-center min-h-[70vh] px-4 py-12 animate-fade-in">
      <div className="text-center max-w-2xl">
        <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-gradient-to-br from-cyan-400 to-blue-600 mb-6 shadow-2xl shadow-cyan-500/30 animate-glow-pulse">
          <CloudSun className="w-10 h-10 text-white" />
        </div>
        <h2 className="text-4xl sm:text-5xl font-bold mb-4">
          <span className="bg-gradient-to-r from-cyan-300 via-blue-400 to-teal-300 bg-clip-text text-transparent">
            Welcome to CosmoWeather
          </span>
        </h2>
        <p className="text-white/60 text-lg mb-8">
          Get real-time weather, 14-day forecasts, 100+ climate parameters, and intelligent risk alerts for any location across India.
        </p>

        <button
          onClick={onUseGeolocation}
          disabled={geoLoading}
          className="px-8 py-4 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-semibold text-lg shadow-xl shadow-cyan-500/30 hover:shadow-cyan-500/50 hover:scale-105 transition-all disabled:opacity-50 disabled:hover:scale-100 flex items-center gap-3 mx-auto"
        >
          {geoLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <MapPin className="w-5 h-5" />}
          {geoLoading ? 'Detecting your location...' : 'Use My Current Location'}
        </button>

        {geoError && (
          <p className="mt-4 text-orange-300/80 text-sm">{geoError}</p>
        )}

        <div className="mt-10">
          <p className="text-white/40 text-sm mb-4">Or pick a popular city:</p>
          <div className="flex flex-wrap gap-2 justify-center">
            {popular.map((city) => (
              <button
                key={city.id}
                onClick={() => onLocationSelect(city)}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-cyan-500/20 border border-white/15 hover:border-cyan-400/40 text-white/80 hover:text-cyan-200 text-sm font-medium transition-all"
              >
                {city.name}
              </button>
            ))}
          </div>
          <p className="text-white/30 text-xs mt-6">
            You can also search for any city using the search bar above
          </p>
        </div>
      </div>
    </div>
  );
}
