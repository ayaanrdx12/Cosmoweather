
import {
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react';

import {
  CloudSun,
  CloudMoon,
  Cloud,
  CloudRain,
  Loader2,
  AlertCircle,
  AlertTriangle,
  RefreshCw,
  MapPin,
  Thermometer,
  Wind,
  Droplets,
  Sun,
  Sunrise,
  Sunset,
  Leaf,
  Clock,
  TrendingUp,
  ArrowUp,
  ArrowDown,
  ChevronDown,
  type LucideIcon,
} from 'lucide-react';

import type {
  GeoLocation,
  FavoriteLocation,
  WeatherData,
} from '@/types/weather';

import { useWeather, useGeolocation } from '@/hooks/useWeather';
import { useFavorites } from '@/hooks/useFavorites';
import { reverseGeocode } from '@/lib/weatherApi';

import {
  aqiLevel,
  uvIndexLevel,
  humidityLabel,
  cloudLabel,
  windDirectionName,
} from '@/lib/utils';

import { detectAlerts } from '@/lib/riskDetection';
import { getWeatherInfo } from '@/lib/weatherCodes';

import EarthScene from '@/components/EarthScene';
import LocationSearch from '@/components/LocationSearch';
import WeatherIcon from '@/components/WeatherIcon';
import WeatherDetails from '@/components/WeatherDetails';
import ForecastSystem from '@/components/ForecastSystem';
import RiskAlerts from '@/components/RiskAlerts';
import WeatherCharts from '@/components/WeatherCharts';

// ============================================
// WEATHER FORMATTING
// ============================================

function numberText(
  value: number | null | undefined,
  unit = '',
  decimals = 0
) {
  return typeof value === 'number' && Number.isFinite(value)
    ? `${value.toFixed(decimals)}${unit}`
    : '—';
}

function localTime(value?: string) {
  const match = value?.match(/T(\d{2}):(\d{2})/);

  if (!match) return '—';

  const hour = Number(match[1]);
  const minute = match[2];

  return `${hour % 12 || 12}:${minute} ${
    hour >= 12 ? 'PM' : 'AM'
  }`;
}

function localDate(value: string) {
  const date = new Date(value.slice(0, 10) + 'T00:00:00Z');

  if (!Number.isFinite(date.getTime())) return '—';

  return date.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function getForecastStart(data: WeatherData) {
  const index = data.hourly.time.findIndex(
    time => time >= data.current.time
  );

  return index >= 0 ? index : 0;
}

// ============================================
// MAIN APPLICATION
// ============================================

export default function App() {
  const [location, setLocation] =
    useState<GeoLocation | null>(null);

  const { data, loading, error, reload } =
    useWeather(location);

  const {
    coords,
    request: requestGeo,
    loading: geoLoading,
    error: geoError,
  } = useGeolocation();

  const {
    favorites,
    addFavorite,
    removeFavorite,
    isFavorite,
  } = useFavorites();

  const [showWelcome, setShowWelcome] = useState(true);

  useEffect(() => {
    if (!coords) return;

    let cancelled = false;

    reverseGeocode(coords.lat, coords.lon)
      .then(loc => {
        if (!cancelled) {
          setLocation(loc);
          setShowWelcome(false);
        }
      })
      .catch(console.error);

    return () => {
      cancelled = true;
    };
  }, [coords]);

  const handleLocationSelect = useCallback(
    (loc: GeoLocation) => {
      setLocation(loc);
      setShowWelcome(false);
    },
    []
  );

  const handleUseGeolocation = useCallback(() => {
    requestGeo();
  }, [requestGeo]);

  const handleToggleFavorite = useCallback(() => {
    if (!location) return;

    const favId =
      `${location.latitude},${location.longitude}`;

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
    <div className="min-h-screen bg-[#030914] text-white relative overflow-x-hidden">

      {/* Ambient Background */}

      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/4 w-[600px] h-[600px] bg-cyan-500/10 rounded-full blur-[120px]" />

        <div className="absolute bottom-0 right-1/4 w-[500px] h-[500px] bg-blue-600/10 rounded-full blur-[120px]" />
      </div>

      {/* Navigation Header */}

      <header className="relative z-30 px-4 sm:px-6 lg:px-8 pt-6 pb-4">

        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center gap-4 justify-between">

          <div className="flex items-center gap-3">

            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/30">

              <CloudSun className="w-6 h-6 text-white" />

            </div>

            <div>
              <h1 className="text-xl font-bold tracking-tight">
                <span className="bg-gradient-to-r from-cyan-300 to-blue-400 bg-clip-text text-transparent">
                  CosmoWeather
                </span>
              </h1>

              <p className="text-white/40 text-xs">
                India's Next-Gen Weather Platform
              </p>
            </div>

          </div>

          <LocationSearch
            onLocationSelect={handleLocationSelect}
            onUseGeolocation={handleUseGeolocation}
            geoLoading={geoLoading}
            currentLocation={location}
            favorites={favorites}
            isFavorite={
              location
                ? isFavorite(
                    location.latitude,
                    location.longitude
                  )
                : false
            }
            onToggleFavorite={handleToggleFavorite}
          />

        </div>

      </header>

      {/* Welcome Screen */}

      {showWelcome && !location && (
        <WelcomeScreen
          onUseGeolocation={handleUseGeolocation}
          geoLoading={geoLoading}
          geoError={geoError}
          onLocationSelect={handleLocationSelect}
        />
      )}

      {/* Loading Screen */}

      {loading && !data && (
        <div className="relative flex flex-col items-center justify-center min-h-[60vh] gap-4">

          <Loader2 className="w-12 h-12 text-cyan-400 animate-spin" />

          <p className="text-white/60">
            Fetching live weather data...
          </p>

        </div>
      )}

      {/* Error Screen */}

      {error && !loading && !data && (
        <div className="relative flex flex-col items-center justify-center min-h-[60vh] gap-4 px-4">

          <AlertCircle className="w-12 h-12 text-red-400" />

          <p className="text-white/80 text-center">
            {error}
          </p>

          <button
            onClick={reload}
            className="px-5 py-3 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            Try Again
          </button>

        </div>
      )}

      {/* Main Dashboard */}

      {data && (
        <main className="relative z-20 px-4 sm:px-6 lg:px-8 pb-12">

          <div className="max-w-7xl mx-auto">

            {/* EXISTING 3D EARTH - UNCHANGED */}

            <section className="relative rounded-3xl overflow-hidden border border-white/10 mb-6 h-[420px] sm:h-[480px] lg:h-[600px]">

              <EarthScene
                latitude={data.location.latitude}
                longitude={data.location.longitude}
              />

              <div className="absolute top-4 left-4 z-10 pointer-events-none">

                <h2 className="text-white text-xl font-bold">
                  Earth Explorer
                </h2>

                <p className="text-white/60 text-xs">
                  Interactive 3D Globe
                </p>

              </div>

            </section>

            {/* Refresh Status */}

            {loading && (
              <div className="mb-4 text-sm text-cyan-300 flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                Updating weather information...
              </div>
            )}

            {error && !loading && (
              <div className="mb-4 rounded-xl border border-orange-400/30 bg-orange-500/10 p-3 text-sm text-orange-200">
                Weather update failed. Showing previously loaded data.
              </div>
            )}

            {/* NEW PREMIUM WEATHER DASHBOARD */}

            <PremiumDashboard
              data={data}
              reload={reload}
              loading={loading}
            />

            {/* Extended Forecast */}

            <div className="mt-6">
              <ForecastSystem data={data} />
            </div>

            {/* Weather Alerts */}

            <div id="weather-alerts" className="mt-6 scroll-mt-6">
              <RiskAlerts data={data} />
            </div>

            {/* Advanced Weather Charts */}

            <details className="mt-6 rounded-2xl border border-white/10 bg-slate-900/60">

              <summary className="cursor-pointer p-5 flex items-center justify-between font-semibold">

                Advanced Weather Charts

                <ChevronDown className="w-5 h-5 text-cyan-300" />

              </summary>

              <div className="p-3">
                <WeatherCharts data={data} />
              </div>

            </details>

            {/* Detailed Weather Parameters */}

            <div className="mt-6">
              <WeatherDetails data={data} />
            </div>

            {/* Footer */}

            <footer className="mt-10 text-center text-white/30 text-sm">

              <p>
                CosmoWeather · Powered by Open-Meteo
              </p>

              <p className="text-xs mt-2">
                Weather data refreshes automatically every 10 minutes
              </p>

            </footer>

          </div>

        </main>
      )}

    </div>
  );
}

// ============================================
// PREMIUM DASHBOARD
// ============================================

function PremiumDashboard({
  data,
  reload,
  loading,
}: {
  data: WeatherData;
  reload: () => void;
  loading: boolean;
}) {
  const { current, daily, hourly, airQuality } = data;

  const start = getForecastStart(data);

  const rainChance =
    hourly.precipitationProbability[start];

  const aqi = airQuality?.europeanAqi;

  const airStatus =
    typeof aqi === 'number' && Number.isFinite(aqi)
      ? aqiLevel(aqi)
      : null;

  const uvStatus =
    Number.isFinite(current.uvIndex)
      ? uvIndexLevel(current.uvIndex)
      : null;

  const alerts = detectAlerts(data);

  return (
    <div className="space-y-5">

      {/* Dashboard Header */}

      <div className="flex items-center justify-between gap-3">

        <div>

          <h2 className="text-xl sm:text-2xl font-bold">
            Weather Overview
          </h2>

          <p className="text-white/40 text-xs mt-1">
            Current conditions and local forecasts
          </p>

        </div>

        <button
          type="button"
          onClick={reload}
          disabled={loading}
          className="flex items-center gap-2 px-3 py-2 rounded-xl bg-cyan-500/10 border border-cyan-400/20 text-cyan-200 hover:bg-cyan-500/20 transition-all disabled:opacity-50"
        >

          <RefreshCw className={`w-4 h-4 ${
            loading ? 'animate-spin' : ''
          }`} />

          <span className="text-xs">Refresh</span>

        </button>

      </div>

      {/* Main Weather and Metric Cards */}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">

        {/* Main Temperature Card */}

        <div className="lg:col-span-3">

          <CurrentWeatherCard data={data} />

        </div>

        {/* Eight Weather Cards */}

        <div className="lg:col-span-9 grid grid-cols-2 lg:grid-cols-4 gap-3">

          <MetricCard
            icon={Thermometer}
            label="Temperature"
            value={numberText(current.temperature, '°C')}
            subtitle="Current temperature"
            color="#fb7185"
            detail={
              `Dew point: ${numberText(current.dewPoint2m, '°C', 1)}`
            }
          />

          <MetricCard
            icon={Thermometer}
            label="Feels Like"
            value={numberText(current.feelsLike, '°C')}
            subtitle="Apparent temperature"
            color="#fbbf24"
            detail="Temperature adjusted for weather conditions."
          />

          <MetricCard
            icon={Wind}
            label="Wind Speed"
            value={numberText(current.windSpeed, ' km/h')}
            subtitle={
              Number.isFinite(current.windDirection)
                ? windDirectionName(current.windDirection)
                : 'Direction unavailable'
            }
            color="#38bdf8"
            detail={
              `Wind gusts: ${numberText(current.windGusts, ' km/h')}`
            }
          />

          <MetricCard
            icon={CloudRain}
            label="Rain Chance"
            value={numberText(rainChance, '%')}
            subtitle="Next forecast hour"
            color="#60a5fa"
            detail={
              `Current rainfall: ${numberText(current.rain, ' mm', 1)}`
            }
          />

          <MetricCard
            icon={Droplets}
            label="Humidity"
            value={numberText(current.humidity, '%')}
            subtitle={
              Number.isFinite(current.humidity)
                ? humidityLabel(current.humidity)
                : 'Unavailable'
            }
            color="#22d3ee"
            detail={
              `Relative humidity: ${numberText(current.humidity, '%')}`
            }
          />

          <MetricCard
            icon={Leaf}
            label="Air Quality"
            value={numberText(aqi)}
            subtitle={airStatus?.label || 'Unavailable'}
            color={airStatus?.color || '#94a3b8'}
            detail="European Air Quality Index"
          />

          <MetricCard
            icon={Sun}
            label="UV Index"
            value={numberText(current.uvIndex, '', 1)}
            subtitle={uvStatus?.label || 'Unavailable'}
            color="#facc15"
            detail={
              `Today's maximum: ${numberText(daily.uvIndexMax[0], '', 1)}`
            }
          />

          <MetricCard
            icon={Sunrise}
            label="Sunrise / Sunset"
            value={
              <div className="space-y-2 text-sm">

                <div className="flex items-center gap-2">
                  <Sunrise className="w-4 h-4 text-amber-300" />
                  {localTime(daily.sunrise[0])}
                </div>

                <div className="flex items-center gap-2">
                  <Sunset className="w-4 h-4 text-orange-300" />
                  {localTime(daily.sunset[0])}
                </div>

              </div>
            }
            subtitle="Local solar times"
            color="#a78bfa"
            detail={
              `Daylight: ${numberText(daily.daylightDuration[0] / 3600, ' hrs', 1)}`
            }
          />

        </div>

      </div>

      {/* Additional Important Information */}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">

        <MetricCard
          icon={Cloud}
          label="Cloud Cover"
          value={numberText(current.cloudCover, '%')}
          subtitle={
            Number.isFinite(current.cloudCover)
              ? cloudLabel(current.cloudCover)
              : 'Unavailable'
          }
          color="#94a3b8"
          detail={
            `Low: ${numberText(current.cloudCoverLow, '%')} · Mid: ${numberText(current.cloudCoverMid, '%')} · High: ${numberText(current.cloudCoverHigh, '%')}`
          }
        />

        <a
          href="#weather-alerts"
          className="relative rounded-2xl border border-white/10 bg-gradient-to-br from-[#102539] to-[#06111f] p-4 hover:border-cyan-400/40 transition-all flex items-center gap-4"
        >

          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center"
            style={{
              background: alerts.length
                ? '#fb923c22'
                : '#34d39922',
            }}
          >

            <AlertTriangle
              className="w-6 h-6"
              style={{
                color: alerts.length
                  ? '#fb923c'
                  : '#34d399',
              }}
            />

          </div>

          <div>

            <p className="text-sm text-white/60">
              Weather Risk
            </p>

            <p className="text-2xl font-bold">
              {alerts.length} Alerts
            </p>

            <p className="text-xs text-white/40 mt-1">
              {alerts.length
                ? 'View detected weather risks'
                : 'No risks detected by the current rules'}
            </p>

          </div>

        </a>

      </div>

      {/* Charts and Forecast Row */}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">

        <div className="lg:col-span-5">
          <TemperatureTrend data={data} />
        </div>

        <div className="lg:col-span-4">
          <HourlyWeather data={data} />
        </div>

        <div className="lg:col-span-3">
          <AirQualityMeter data={data} />
        </div>

      </div>

    </div>
  );
}

// ============================================
// CURRENT WEATHER CARD
// ============================================

function CurrentWeatherCard({
  data,
}: {
  data: WeatherData;
}) {
  const { current, daily, location } = data;

  return (
    <div className="relative h-full min-h-[270px] overflow-hidden rounded-2xl border border-cyan-400/20 bg-gradient-to-br from-[#10385c] via-[#09223e] to-[#061323] p-5 shadow-lg">

      <div className="absolute -bottom-20 -right-10 w-64 h-64 rounded-full bg-blue-500/10 blur-3xl pointer-events-none" />

      <div className="relative">

        <div className="flex items-center gap-2 text-cyan-300 text-xs">

          <MapPin className="w-4 h-4" />

          Selected Location

        </div>

        <h2 className="text-xl font-bold mt-2 break-words">
          {location.name}
        </h2>

        <p className="text-xs text-white/60 mt-1">

          {[location.admin1, location.country]
            .filter(Boolean)
            .join(', ')}

        </p>

        <p className="text-xs text-white/50 mt-2">
          {localDate(current.time)} · {localTime(current.time)}
        </p>

        <div className="flex items-center justify-between mt-7 gap-3">

          <div className="text-5xl font-bold tracking-tight tabular-nums">
            {numberText(current.temperature, '°')}
          </div>

          {!current.isDay &&
          current.weatherIcon === 'cloud-sun' ? (

            <CloudMoon className="w-16 h-16 text-blue-200 animate-float-slow" />

          ) : (

            <WeatherIcon
              icon={current.weatherIcon}
              isDay={current.isDay}
              size={64}
            />

          )}

        </div>

        <p className="text-sm text-blue-100 mt-3">
          {current.weatherDescription}
        </p>

        <div className="flex flex-wrap gap-3 mt-5 text-sm">

          <div className="flex items-center gap-1 text-red-300">

            <ArrowUp className="w-4 h-4" />

            {numberText(daily.temperature2mMax[0], '°C')}

          </div>

          <div className="flex items-center gap-1 text-cyan-300">

            <ArrowDown className="w-4 h-4" />

            {numberText(daily.temperature2mMin[0], '°C')}

          </div>

        </div>

      </div>

    </div>
  );
}

// ============================================
// INTERACTIVE WEATHER METRIC CARD
// ============================================

function MetricCard({
  icon: Icon,
  label,
  value,
  subtitle,
  color,
  detail,
}: {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  subtitle: string;
  color: string;
  detail: string;
}) {
  return (
    <details
      className="group relative overflow-hidden rounded-2xl border min-w-0 transition-all duration-300 hover:-translate-y-0.5"
      style={{
        borderColor: `${color}38`,
        background: `linear-gradient(145deg, ${color}18, #081827 60%, ${color}10)`,
      }}
    >

      {/* Decorative Wave */}

      <svg
        viewBox="0 0 250 65"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 w-full h-12 pointer-events-none opacity-40"
      >

        <path
          d="M0 40 C60 5 120 65 180 30 C210 15 230 10 250 15 L250 65 L0 65 Z"
          fill={color}
          opacity="0.25"
        />

        <path
          d="M0 40 C60 5 120 65 180 30 C210 15 230 10 250 15"
          stroke={color}
          strokeWidth="1"
          fill="none"
        />

      </svg>

      <summary className="relative z-10 cursor-pointer list-none p-4 min-h-[125px]">

        <span className="flex items-center justify-between gap-2">

          <span
            className="w-10 h-10 shrink-0 rounded-xl flex items-center justify-center"
            style={{
              color,
              background: `${color}22`,
              boxShadow: `0 0 18px ${color}18`,
            }}
          >
            <Icon className="w-5 h-5" />
          </span>

          <ChevronDown className="w-4 h-4 text-white/30 transition-transform group-open:rotate-180" />

        </span>

        <span className="block text-xs text-white/60 mt-3">
          {label}
        </span>

        <span className="block text-xl sm:text-2xl font-bold mt-1 break-words tabular-nums">
          {value}
        </span>

        <span
          className="block text-[11px] mt-1"
          style={{ color }}
        >
          {subtitle}
        </span>

      </summary>

      <div className="relative z-10 px-4 pb-4 text-xs leading-relaxed text-white/70">
        {detail}
      </div>

    </details>
  );
}

// ============================================
// TEMPERATURE TREND GRAPH
// ============================================

function TemperatureTrend({
  data,
}: {
  data: WeatherData;
}) {
  const start = getForecastStart(data);

  const points = data.hourly.time
    .slice(start, start + 24)
    .map((time, index) => ({
      time,
      temp: data.hourly.temperature2m[start + index],
    }))
    .filter(point => Number.isFinite(point.temp));

  const [selectedIndex, setSelectedIndex] = useState(0);

  const activeIndex = Math.min(
    selectedIndex,
    Math.max(0, points.length - 1)
  );

  const width = 340;
  const height = 145;
  const left = 38;
  const right = 15;
  const top = 12;
  const bottom = 20;

  const values = points.map(point => point.temp);

  const min = points.length
    ? Math.floor(Math.min(...values)) - 2
    : 0;

  const max = points.length
    ? Math.ceil(Math.max(...values)) + 2
    : 1;

  const x = (i: number) =>
    left +
    (i / Math.max(1, points.length - 1)) *
      (width - left - right);

  const y = (value: number) =>
    top +
    ((max - value) / (max - min)) *
      (height - top - bottom);

  const line = points.map((point, index) =>
    `${index === 0 ? 'M' : 'L'} ${x(index)} ${y(point.temp)}`
  ).join(' ');

  const area = points.length
    ? `${line} L ${x(points.length - 1)} ${height - bottom} L ${left} ${height - bottom} Z`
    : '';

  return (
    <div className="h-full rounded-2xl border border-cyan-400/20 bg-gradient-to-br from-[#0d2843] to-[#071524] p-5">

      <div className="flex items-center gap-3">

        <TrendingUp className="w-6 h-6 text-cyan-300" />

        <div>

          <h3 className="font-semibold">
            Temperature Trend
          </h3>

          <p className="text-xs text-white/50">
            Next 24 Hours
          </p>

        </div>

      </div>

      {points.length ? (
        <>

          <div className="mt-4 text-right">

            <span className="text-lg font-bold text-cyan-200">
              {numberText(points[activeIndex].temp, '°C', 1)}
            </span>

            <span className="text-xs text-white/50 ml-2">
              {localTime(points[activeIndex].time)}
            </span>

          </div>

          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full mt-2"
            role="img"
            aria-label="Hourly temperature forecast chart"
          >

            <defs>
              <linearGradient
                id="temperature-area-gradient"
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {[0, 1, 2, 3, 4].map(i => {

              const value = min + ((max - min) * i) / 4;

              return (
                <g key={i}>

                  <line
                    x1={left}
                    x2={width - right}
                    y1={y(value)}
                    y2={y(value)}
                    stroke="#ffffff15"
                  />

                  <text
                    x={left - 6}
                    y={y(value) + 3}
                    textAnchor="end"
                    fontSize="9"
                    fill="#94a3b8"
                  >
                    {Math.round(value)}°
                  </text>

                </g>
              );
            })}

            <path
              d={area}
              fill="url(#temperature-area-gradient)"
            />

            <path
              d={line}
              fill="none"
              stroke="#38d9ff"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {points.map((point, index) => (
              <circle
                key={point.time}
                cx={x(index)}
                cy={y(point.temp)}
                r={index === activeIndex ? 4.5 : 2}
                fill={index === activeIndex ? '#ffffff' : '#67e8f9'}
                onMouseEnter={() => setSelectedIndex(index)}
                onClick={() => setSelectedIndex(index)}
              />
            ))}

            {points.map((point, index) =>
              index % 6 === 0 ? (
                <text
                  key={point.time}
                  x={x(index)}
                  y={height - 3}
                  textAnchor="middle"
                  fontSize="8"
                  fill="#94a3b8"
                >
                  {localTime(point.time)}
                </text>
              ) : null
            )}

          </svg>

          <input
            type="range"
            min={0}
            max={points.length - 1}
            value={activeIndex}
            onChange={event =>
              setSelectedIndex(Number(event.target.value))
            }
            aria-label="Explore hourly temperatures"
            className="w-full mt-2 accent-cyan-400 cursor-pointer"
          />

        </>
      ) : (

        <p className="text-white/50 text-sm mt-8">
          Temperature forecast unavailable.
        </p>

      )}

    </div>
  );
}

// ============================================
// HOURLY WEATHER FORECAST
// ============================================

function HourlyWeather({
  data,
}: {
  data: WeatherData;
}) {
  const start = getForecastStart(data);

  const hours = data.hourly.time
    .slice(start, start + 6)
    .map((time, index) => {

      const i = start + index;

      const dayIndex =
        data.daily.time.indexOf(time.slice(0, 10));

      const sunrise = data.daily.sunrise[dayIndex];
      const sunset = data.daily.sunset[dayIndex];

      const isDay = sunrise && sunset
        ? time >= sunrise && time < sunset
        : data.current.isDay;

      return {
        time,
        isDay,
        temp: data.hourly.temperature2m[i],
        rain: data.hourly.precipitationProbability[i],
        weather: getWeatherInfo(data.hourly.weatherCode[i]),
      };

    });

  return (
    <div className="h-full rounded-2xl border border-blue-400/20 bg-gradient-to-br from-[#102b49] to-[#071524] p-5">

      <div className="flex items-center gap-3">

        <Clock className="w-6 h-6 text-cyan-300" />

        <div>

          <h3 className="font-semibold">
            Hourly Forecast
          </h3>

          <p className="text-xs text-white/50">
            Next 6 Hours
          </p>

        </div>

      </div>

      <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-3 xl:grid-cols-6 gap-2 mt-6">

        {hours.map(hour => (

          <div
            key={hour.time}
            title={hour.weather.description}
            className="rounded-xl bg-white/[0.04] border border-white/10 hover:bg-blue-500/10 transition-all text-center px-1 py-4 min-w-0"
          >

            <p className="text-[10px] text-white/70">
              {localTime(hour.time)}
            </p>

            <div className="flex justify-center items-center h-12 my-2">

              {!hour.isDay &&
              hour.weather.icon === 'cloud-sun' ? (

                <CloudMoon className="w-7 h-7 text-blue-200" />

              ) : (

                <WeatherIcon
                  icon={hour.weather.icon}
                  isDay={hour.isDay}
                  size={28}
                />

              )}

            </div>

            <p className="text-sm font-bold">
              {numberText(hour.temp, '°')}
            </p>

            <p className="text-[10px] text-cyan-300 mt-2">
              {numberText(hour.rain, '%')}
            </p>

          </div>

        ))}

      </div>

      {!hours.length && (
        <p className="text-white/50 text-sm mt-4">
          Hourly forecast unavailable.
        </p>
      )}

      <p className="text-[11px] text-white/40 mt-4">
        Cyan percentages indicate rain probability.
      </p>

    </div>
  );
}

// ============================================
// PREMIUM AIR QUALITY GAUGE
// ============================================

function AirQualityMeter({
  data,
}: {
  data: WeatherData;
}) {
  const aqi = data.airQuality?.europeanAqi;

  const valid =
    typeof aqi === 'number' &&
    Number.isFinite(aqi) &&
    aqi >= 0;

  const status = valid
    ? aqiLevel(aqi)
    : { label: 'Unavailable', color: '#64748b' };

  const progress = valid
    ? Math.min(100, (aqi / 120) * 100)
    : 0;

  return (
    <div className="h-full rounded-2xl border border-emerald-400/20 bg-gradient-to-br from-[#0d3038] to-[#071524] p-5">

      <div className="flex items-center gap-3">

        <Leaf className="w-6 h-6 text-emerald-300" />

        <div>

          <h3 className="font-semibold">
            Air Quality
          </h3>

          <p className="text-xs text-white/50">
            European AQI
          </p>

        </div>

      </div>

      <div className="relative max-w-[210px] mx-auto mt-4">

        <svg
          viewBox="0 0 200 125"
          className="w-full"
          role="img"
          aria-label={`Air quality: ${numberText(aqi)}, ${status.label}`}
        >

          <path
            d="M18 108 A82 82 0 0 1 182 108"
            fill="none"
            stroke="#ffffff12"
            strokeWidth="12"
            strokeLinecap="round"
          />

          <path
            d="M18 108 A82 82 0 0 1 182 108"
            fill="none"
            stroke={status.color}
            strokeWidth="12"
            strokeLinecap="round"
            pathLength="100"
            strokeDasharray={`${progress} 100`}
            style={{
              transition: 'stroke-dasharray 0.8s ease',
            }}
          />

          <text
            x="100"
            y="90"
            textAnchor="middle"
            fontSize="38"
            fontWeight="bold"
            fill="white"
          >
            {numberText(aqi)}
          </text>

          <text
            x="100"
            y="111"
            textAnchor="middle"
            fontSize="12"
            fill={status.color}
          >
            {status.label}
          </text>

        </svg>

      </div>

      <div className="text-center text-xs text-white/60">
        {valid
          ? 'Estimated air quality for the selected location'
          : 'Air quality data is currently unavailable'}
      </div>

      <div className="grid grid-cols-2 gap-2 mt-4">

        <div className="rounded-xl bg-white/5 p-3 text-center">

          <p className="text-xs text-white/50">
            PM2.5
          </p>

          <p className="text-sm font-bold mt-1">
            {numberText(data.airQuality?.pm2_5, ' µg/m³', 1)}
          </p>

        </div>

        <div className="rounded-xl bg-white/5 p-3 text-center">

          <p className="text-xs text-white/50">
            PM10
          </p>

          <p className="text-sm font-bold mt-1">
            {numberText(data.airQuality?.pm10, ' µg/m³', 1)}
          </p>

        </div>

      </div>

    </div>
  );
}

// ============================================
// WELCOME SCREEN
// ============================================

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

  const popular: GeoLocation[] = [

    {
      id: 1,
      name: 'Mumbai',
      latitude: 19.076,
      longitude: 72.8778,
      country: 'India',
      country_code: 'IN',
      admin1: 'Maharashtra',
    },

    {
      id: 2,
      name: 'Delhi',
      latitude: 28.6139,
      longitude: 77.209,
      country: 'India',
      country_code: 'IN',
      admin1: 'Delhi',
    },

    {
      id: 3,
      name: 'Bangalore',
      latitude: 12.9716,
      longitude: 77.5946,
      country: 'India',
      country_code: 'IN',
      admin1: 'Karnataka',
    },

    {
      id: 4,
      name: 'Chennai',
      latitude: 13.0827,
      longitude: 80.2707,
      country: 'India',
      country_code: 'IN',
      admin1: 'Tamil Nadu',
    },

    {
      id: 5,
      name: 'Kolkata',
      latitude: 22.5726,
      longitude: 88.3639,
      country: 'India',
      country_code: 'IN',
      admin1: 'West Bengal',
    },

    {
      id: 6,
      name: 'Hyderabad',
      latitude: 17.385,
      longitude: 78.4867,
      country: 'India',
      country_code: 'IN',
      admin1: 'Telangana',
    },

    {
      id: 7,
      name: 'Pune',
      latitude: 18.5204,
      longitude: 73.8567,
      country: 'India',
      country_code: 'IN',
      admin1: 'Maharashtra',
    },

    {
      id: 8,
      name: 'Jaipur',
      latitude: 26.9124,
      longitude: 75.7873,
      country: 'India',
      country_code: 'IN',
      admin1: 'Rajasthan',
    },

  ];

  return (
    <div className="relative z-20 flex flex-col items-center justify-center min-h-[70vh] px-4 py-12">

      <div className="text-center max-w-2xl">

        <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-gradient-to-br from-cyan-400 to-blue-600 mb-6 shadow-2xl shadow-cyan-500/30 animate-glow-pulse">

          <CloudSun className="w-10 h-10" />

        </div>

        <h2 className="text-4xl sm:text-5xl font-bold mb-4">

          <span className="bg-gradient-to-r from-cyan-300 via-blue-400 to-teal-300 bg-clip-text text-transparent">

            Welcome to CosmoWeather

          </span>

        </h2>

        <p className="text-white/60 text-lg mb-8">

          Explore Earth, current weather conditions,
          detailed forecasts and intelligent weather insights.

        </p>

        <button
          onClick={onUseGeolocation}
          disabled={geoLoading}
          className="px-8 py-4 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 font-semibold text-lg shadow-xl shadow-cyan-500/30 hover:scale-105 transition-all disabled:opacity-50 flex items-center gap-3 mx-auto"
        >

          {geoLoading ? (

            <Loader2 className="w-5 h-5 animate-spin" />

          ) : (

            <MapPin className="w-5 h-5" />

          )}

          {geoLoading
            ? 'Detecting your location...'
            : 'Use My Current Location'}

        </button>

        {geoError && (

          <p className="mt-4 text-orange-300 text-sm">
            {geoError}
          </p>

        )}

        <div className="mt-10">

          <p className="text-white/40 text-sm mb-4">
            Or select a popular city:
          </p>

          <div className="flex flex-wrap gap-2 justify-center">

            {popular.map(city => (

              <button
                key={city.id}
                onClick={() => onLocationSelect(city)}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-cyan-500/20 border border-white/15 hover:border-cyan-400/40 text-white/80 text-sm transition-all"
              >
                {city.name}
              </button>

            ))}

          </div>

        </div>

      </div>

    </div>
  );
}
