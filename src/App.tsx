
import {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';

import {
  CloudSun,
  CloudMoon,
  CloudRain,
  Cloud,
  Sun,
  Moon,
  Wind,
  Droplets,
  Thermometer,
  Eye,
  Gauge,
  Leaf,
  Sunrise,
  Sunset,
  Globe,
  Home,
  Radar,
  Orbit,
  Clock,
  MapPin,
  RefreshCw,
  Maximize,
  Minimize,
  Loader2,
  AlertTriangle,
  Sparkles,
  Settings,
  ChevronDown,
  TrendingUp,
  Calendar,
  Satellite,
  Umbrella,
  Sprout,
  ArrowUp,
  ArrowDown,
  type LucideIcon,
} from 'lucide-react';

import type {
  GeoLocation,
  FavoriteLocation,
  WeatherData,
} from '@/types/weather';

import { useGeolocation } from '@/hooks/useWeather';
import { useFavorites } from '@/hooks/useFavorites';
import { fetchWeather, reverseGeocode } from '@/lib/weatherApi';
import { getWeatherInfo } from '@/lib/weatherCodes';

import {
  aqiLevel,
  uvIndexLevel,
  windDirectionName,
  humidityLabel,
  cloudLabel,
} from '@/lib/utils';

import { detectAlerts } from '@/lib/riskDetection';

import EarthScene from '@/components/EarthScene';
import LocationSearch from '@/components/LocationSearch';
import WeatherIcon from '@/components/WeatherIcon';

import './Observatory.css';

// =============================================
// COSMOWEATHER CONFIGURATION
// =============================================

const DEFAULT_CITY: GeoLocation = {
  id: 1,
  name: 'Delhi',
  latitude: 28.6139,
  longitude: 77.209,
  country: 'India',
  country_code: 'IN',
  admin1: 'Delhi',
  timezone: 'Asia/Kolkata',
};

const UPDATE_INTERVAL = 10 * 60 * 1000;

type Theme = 'night' | 'sunny' | 'rainy' | 'cloudy' | 'storm';

type MapLayer =
  | 'temperature'
  | 'rain'
  | 'wind'
  | 'clouds'
  | 'aqi';

const NAVIGATION = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'earth', label: 'Earth', icon: Globe },
  { id: 'forecast', label: 'Forecast', icon: Calendar },
  { id: 'weather-map', label: 'Weather Map', icon: Radar },
  { id: 'space', label: 'Space', icon: Orbit },
  { id: 'settings', label: 'Settings', icon: Settings },
];

// =============================================
// SAFE WEATHER FORMATTING
// =============================================

function valid(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function numberText(
  value: unknown,
  unit = '',
  decimals = 0
) {
  return valid(value)
    ? `${value.toFixed(decimals)}${unit}`
    : '—';
}

function localHour(value?: string) {
  const match = value?.match(/T(\d{2}):(\d{2})/);

  if (!match) return '—';

  const hour = Number(match[1]);

  return `${hour % 12 || 12}:${match[2]} ${
    hour >= 12 ? 'PM' : 'AM'
  }`;
}

function dayName(value: string) {
  const date = new Date(value.slice(0, 10) + 'T00:00:00Z');

  if (!Number.isFinite(date.getTime())) return '—';

  return date.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

function forecastStart(data: WeatherData) {
  const index = data.hourly.time.findIndex(
    time => time >= data.current.time
  );

  return index >= 0 ? index : 0;
}

function getTheme(data: WeatherData | null): Theme {
  if (!data) return 'night';

  const code = data.current.weatherCode;

  if (code >= 95) return 'storm';

  if (
    (code >= 51 && code <= 67) ||
    (code >= 80 && code <= 82)
  ) {
    return 'rainy';
  }

  if (!data.current.isDay) return 'night';

  if (code <= 1) return 'sunny';

  return 'cloudy';
}

function getAqi(data: WeatherData) {
  const value = data.airQuality?.europeanAqi;

  // The existing API uses zero for some missing values.
  return valid(value) && value > 0 ? value : null;
}

// =============================================
// WEATHER DATA MANAGEMENT
// =============================================

function useObservatoryWeather(location: GeoLocation) {
  const [data, setData] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let disposed = false;
    let busy = false;

    async function load() {
      if (disposed || busy) return;

      busy = true;
      setLoading(true);
      setError('');

      try {
        const result = await fetchWeather(location);

        if (!disposed) setData(result);
      } catch (err) {
        if (!disposed) {
          setError(
            err instanceof Error
              ? err.message
              : 'Weather information unavailable.'
          );
        }
      } finally {
        busy = false;

        if (!disposed) setLoading(false);
      }
    }

    void load();

    const timer = window.setInterval(
      load,
      UPDATE_INTERVAL
    );

    return () => {
      disposed = true;
      window.clearInterval(timer);
    };
  }, [location, revision]);

  const currentData =
    data &&
    data.location.latitude === location.latitude &&
    data.location.longitude === location.longitude
      ? data
      : null;

  return {
    data: currentData,
    loading,
    error,
    reload: () => setRevision(value => value + 1),
  };
}

// =============================================
// LOCAL DIGITAL CLOCK
// =============================================

function LiveClock({
  timezone,
}: {
  timezone: string;
}) {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = window.setInterval(
      () => setNow(new Date()),
      1000
    );

    return () => window.clearInterval(timer);
  }, []);

  let time = '';
  let date = '';

  try {
    time = new Intl.DateTimeFormat('en-IN', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }).format(now);

    date = new Intl.DateTimeFormat('en-IN', {
      timeZone: timezone,
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(now);
  } catch {
    time = now.toISOString().slice(11, 19) + ' UTC';
    date = now.toISOString().slice(0, 10);
  }

  return (
    <div className="cw-clock">
      <Clock size={18} />

      <div>
        <strong>{time}</strong>
        <small>{date}</small>
      </div>
    </div>
  );
}

// =============================================
// REUSABLE UI COMPONENTS
// =============================================

function SectionHeading({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
}) {
  return (
    <div className="cw-section-heading">
      <div className="cw-section-icon">
        <Icon size={23} />
      </div>

      <div>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
    </div>
  );
}

function MetricCard({
  icon: Icon,
  label,
  value,
  subtitle,
  color = '#67e8f9',
  detail,
}: {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  subtitle: string;
  color?: string;
  detail?: string;
}) {
  return (
    <details
      className="cw-metric cw-glass"
      style={{
        borderColor: color + '35',
        background: `linear-gradient(145deg, ${color}17, rgba(7,18,33,.94))`,
      }}
    >
      <summary>
        <div className="cw-metric-top">
          <span
            className="cw-metric-icon"
            style={{
              color,
              background: color + '20',
            }}
          >
            <Icon size={22} />
          </span>

          <ChevronDown
            size={15}
            className="cw-chevron"
          />
        </div>

        <p className="cw-muted">{label}</p>

        <div className="cw-metric-value">
          {value}
        </div>

        <small style={{ color }}>
          {subtitle}
        </small>
      </summary>

      {detail && (
        <div className="cw-metric-detail">
          {detail}
        </div>
      )}
    </details>
  );
}

function CurrentIcon({
  icon,
  isDay,
  size = 40,
}: {
  icon: string;
  isDay: boolean;
  size?: number;
}) {
  if (!isDay && icon === 'cloud-sun') {
    return (
      <CloudMoon
        size={size}
        className="text-blue-200"
      />
    );
  }

  return (
    <WeatherIcon
      icon={icon}
      isDay={isDay}
      size={size}
    />
  );
}

// =============================================
// PREMIUM CURRENT WEATHER
// =============================================

function WeatherOverview({
  data,
}: {
  data: WeatherData;
}) {
  const { current, daily, hourly, location } = data;

  const start = forecastStart(data);

  const aqi = getAqi(data);

  const airStatus =
    aqi !== null ? aqiLevel(aqi) : null;

  const uvStatus = valid(current.uvIndex)
    ? uvIndexLevel(current.uvIndex)
    : null;

  return (
    <section className="cw-section">

      <SectionHeading
        icon={CloudSun}
        title="Weather Overview"
        description="Current conditions for your selected location"
      />

      <div className="cw-overview-grid">

        <div className="cw-current-card cw-glass">

          <div className="cw-current-orb" />

          <div className="cw-current-content">

            <div className="cw-eyebrow">
              <MapPin size={14} />
              CURRENT LOCATION
            </div>

            <h2>{location.name}</h2>

            <p className="cw-muted">
              {[location.admin1, location.country]
                .filter(Boolean)
                .join(', ')}
            </p>

            <div className="cw-current-main">
              <div className="cw-big-temperature">
                {numberText(current.temperature, '°')}
              </div>

              <CurrentIcon
                icon={current.weatherIcon}
                isDay={current.isDay}
                size={76}
              />
            </div>

            <p className="cw-current-description">
              {current.weatherDescription}
            </p>

            <p className="cw-muted">
              Feels like {numberText(current.feelsLike, '°C')}
            </p>

            <div className="cw-temperature-range">
              <span className="text-orange-300">
                <ArrowUp size={16} />
                {numberText(daily.temperature2mMax[0], '°')}
              </span>

              <span className="text-cyan-300">
                <ArrowDown size={16} />
                {numberText(daily.temperature2mMin[0], '°')}
              </span>
            </div>

            <div className="cw-update-time">
              Model time: {localHour(current.time)}
            </div>

          </div>

        </div>

        <div className="cw-metric-grid">

          <MetricCard
            icon={Thermometer}
            label="Temperature"
            value={numberText(current.temperature, '°C')}
            subtitle="Current temperature"
            color="#fb923c"
            detail={`Dew point: ${numberText(current.dewPoint2m, '°C', 1)}`}
          />

          <MetricCard
            icon={Thermometer}
            label="Feels Like"
            value={numberText(current.feelsLike, '°C')}
            subtitle="Apparent temperature"
            color="#fbbf24"
            detail="Temperature adjusted for wind and humidity."
          />

          <MetricCard
            icon={Wind}
            label="Wind"
            value={numberText(current.windSpeed, ' km/h')}
            subtitle={
              valid(current.windDirection)
                ? windDirectionName(current.windDirection)
                : 'Direction unavailable'
            }
            color="#67e8f9"
            detail={`Gusts: ${numberText(current.windGusts, ' km/h')}`}
          />

          <MetricCard
            icon={CloudRain}
            label="Rain Probability"
            value={numberText(hourly.precipitationProbability[start], '%')}
            subtitle="Next forecast hour"
            color="#60a5fa"
            detail={`Precipitation: ${numberText(current.precipitation, ' mm', 1)}`}
          />

          <MetricCard
            icon={Droplets}
            label="Humidity"
            value={numberText(current.humidity, '%')}
            subtitle={
              valid(current.humidity)
                ? humidityLabel(current.humidity)
                : 'Unavailable'
            }
            color="#22d3ee"
          />

          <MetricCard
            icon={Leaf}
            label="Air Quality"
            value={numberText(aqi)}
            subtitle={airStatus?.label || 'Unavailable'}
            color={airStatus?.color || '#94a3b8'}
            detail="European Air Quality Index, based on model estimates."
          />

          <MetricCard
            icon={Sun}
            label="UV Index"
            value={numberText(current.uvIndex, '', 1)}
            subtitle={uvStatus?.label || 'Unavailable'}
            color={uvStatus?.color || '#facc15'}
            detail={`Maximum today: ${numberText(daily.uvIndexMax[0], '', 1)}`}
          />

          <MetricCard
            icon={Cloud}
            label="Cloud Cover"
            value={numberText(current.cloudCover, '%')}
            subtitle={
              valid(current.cloudCover)
                ? cloudLabel(current.cloudCover)
                : 'Unavailable'
            }
            color="#cbd5e1"
            detail={`Low: ${numberText(current.cloudCoverLow, '%')} · High: ${numberText(current.cloudCoverHigh, '%')}`}
          />

          <MetricCard
            icon={Eye}
            label="Visibility"
            value={numberText(
              valid(current.visibility)
                ? current.visibility / 1000
                : null,
              ' km',
              1
            )}
            subtitle="Horizontal visibility"
            color="#a78bfa"
          />

          <MetricCard
            icon={Gauge}
            label="Air Pressure"
            value={numberText(current.pressureMsl, ' hPa')}
            subtitle="Mean sea-level pressure"
            color="#818cf8"
            detail={`Surface pressure: ${numberText(current.surfacePressure, ' hPa')}`}
          />

          <MetricCard
            icon={Sunrise}
            label="Sunrise"
            value={localHour(daily.sunrise[0])}
            subtitle="Local time"
            color="#fbbf24"
          />

          <MetricCard
            icon={Sunset}
            label="Sunset"
            value={localHour(daily.sunset[0])}
            subtitle="Local time"
            color="#fb7185"
          />

        </div>

      </div>

    </section>
  );
}

// =============================================
// COSMO INTELLIGENCE
// =============================================

function SmartInsights({
  data,
}: {
  data: WeatherData;
}) {
  const start = forecastStart(data);

  const nextRain = data.hourly.precipitationProbability
    .slice(start, start + 6)
    .filter(valid);

  const maxRain = nextRain.length
    ? Math.max(...nextRain)
    : null;

  const aqi = getAqi(data);

  const temperature = data.current.feelsLike;

  const alerts = useMemo(
    () => detectAlerts(data),
    [data]
  );

  return (
    <section className="cw-section">

      <SectionHeading
        icon={Sparkles}
        title="Cosmo Intelligence"
        description="Useful insights derived from weather data"
      />

      <div className="cw-insights-grid">

        <div className="cw-glass cw-insight">

          <Umbrella
            size={27}
            className="text-blue-300"
          />

          <div>
            <h3>Rain Outlook</h3>

            <p>
              {maxRain === null
                ? 'Rain forecast is unavailable.'
                : maxRain >= 60
                  ? 'Rain is possible in the next six hours. Consider carrying an umbrella.'
                  : maxRain >= 30
                    ? 'Some chance of rain. Check the forecast before leaving.'
                    : 'The model indicates a relatively low chance of rain.'}
            </p>
          </div>

        </div>

        <div className="cw-glass cw-insight">

          <Thermometer
            size={27}
            className="text-orange-300"
          />

          <div>
            <h3>Outdoor Conditions</h3>

            <p>
              {!valid(temperature)
                ? 'Temperature information is unavailable.'
                : temperature >= 38
                  ? 'Very warm conditions. Limit exposure to intense heat.'
                  : temperature <= 10
                    ? 'Cool conditions. Warm clothing may be useful.'
                    : 'Check temperature, UV and air quality before planning outdoor activities.'}
            </p>
          </div>

        </div>

        <div className="cw-glass cw-insight">

          <Leaf
            size={27}
            className="text-emerald-300"
          />

          <div>
            <h3>Air Quality Insight</h3>

            <p>
              {aqi === null
                ? 'Air quality information is unavailable.'
                : aqi >= 60
                  ? 'Air quality may be unfavorable. Check local advisories.'
                  : `The model reports ${aqiLevel(aqi).label.toLowerCase()} air quality.`}
            </p>
          </div>

        </div>

        <div className="cw-glass cw-insight">

          <Sprout
            size={27}
            className="text-green-300"
          />

          <div>
            <h3>Agriculture Outlook</h3>

            <p>
              {maxRain === null
                ? 'Check rainfall and soil conditions before irrigation.'
                : maxRain >= 60
                  ? 'Rain is possible. Review irrigation needs using actual soil moisture.'
                  : 'Review soil moisture and the upcoming forecast before watering crops.'}
            </p>
          </div>

        </div>

      </div>

      <div className="cw-glass cw-alert-panel">

        <div className="cw-alert-title">
          <AlertTriangle size={22} />
          <h3>Weather Risk Monitor</h3>

          <span>{alerts.length} detected</span>
        </div>

        {alerts.length ? (
          <div className="cw-alert-list">

            {alerts.map(alert => (
              <div className="cw-alert-item" key={alert.id}>

                <div className="cw-alert-level">
                  {alert.severity}
                </div>

                <strong>{alert.title}</strong>

                <p>{alert.description}</p>

                <small>{alert.time}</small>

              </div>
            ))}

          </div>
        ) : (
          <p className="cw-muted">
            No risks detected by the current automated rules.
          </p>
        )}

        <small className="cw-disclaimer">
          Rule-based model insights, not official emergency warnings.
          Follow local meteorological authorities.
        </small>

      </div>

    </section>
  );
}

// =============================================
// INTERACTIVE FORECAST
// =============================================

type ChartMode = 'temperature' | 'rain' | 'wind' | 'humidity';

function ForecastDashboard({
  data,
}: {
  data: WeatherData;
}) {
  const [chartMode, setChartMode] =
    useState<ChartMode>('temperature');

  const [selected, setSelected] = useState(0);

  const start = forecastStart(data);

  const config = {
    temperature: {
      label: 'Temperature',
      unit: '°C',
      values: data.hourly.temperature2m,
      color: '#38bdf8',
    },
    rain: {
      label: 'Rain probability',
      unit: '%',
      values: data.hourly.precipitationProbability,
      color: '#818cf8',
    },
    wind: {
      label: 'Wind speed',
      unit: ' km/h',
      values: data.hourly.windSpeed10m,
      color: '#5eead4',
    },
    humidity: {
      label: 'Humidity',
      unit: '%',
      values: data.hourly.humidity,
      color: '#22d3ee',
    },
  }[chartMode];

  const points = data.hourly.time
    .slice(start, start + 24)
    .map((time, index) => ({
      time,
      value: config.values[start + index],
      index,
    }))
    .filter(point => valid(point.value));

  const activeIndex = Math.min(
    selected,
    Math.max(0, points.length - 1)
  );

  const values = points.map(point => point.value);

  const min = values.length
    ? Math.floor(Math.min(...values)) - 2
    : 0;

  const max = values.length
    ? Math.ceil(Math.max(...values)) + 2
    : 1;

  const x = (index: number) =>
    44 + index / 23 * 530;

  const y = (value: number) =>
    18 + (max - value) / (max - min) * 166;

  const line = points.map((point, index) => (
    `${index === 0 ? 'M' : 'L'} ${x(point.index)} ${y(point.value)}`
  )).join(' ');

  const area = points.length
    ? `${line} L ${x(points[points.length - 1].index)} 184 L ${x(points[0].index)} 184 Z`
    : '';

  const hourly = data.hourly.time.slice(start, start + 24);

  return (
    <section id="forecast" className="cw-section">

      <SectionHeading
        icon={TrendingUp}
        title="Forecast Centre"
        description="Explore the next 24 hours and extended outlook"
      />

      <div className="cw-forecast-layout">

        <div className="cw-glass cw-panel">

          <h3>Weather Trends</h3>

          <div className="cw-tabs">

            {(['temperature', 'rain', 'wind', 'humidity'] as ChartMode[]).map(mode => (

              <button
                key={mode}
                type="button"
                className={chartMode === mode ? 'active' : ''}
                onClick={() => {
                  setChartMode(mode);
                  setSelected(0);
                }}
              >
                {mode}
              </button>

            ))}

          </div>

          {points.length > 0 ? (
            <>

              <div className="cw-chart-reading">
                <strong style={{ color: config.color }}>
                  {numberText(points[activeIndex].value, config.unit, 1)}
                </strong>

                <span>
                  {localHour(points[activeIndex].time)}
                </span>
              </div>

              <svg
                viewBox="0 0 600 220"
                className="cw-chart"
                aria-label={config.label + ' forecast'}
                role="img"
              >

                <defs>
                  <linearGradient
                    id="cw-chart-fill"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="0%"
                      stopColor={config.color}
                      stopOpacity=".40"
                    />
                    <stop
                      offset="100%"
                      stopColor={config.color}
                      stopOpacity="0"
                    />
                  </linearGradient>
                </defs>

                {[0, 1, 2, 3, 4].map(i => {
                  const value = min + (max - min) * i / 4;

                  return (
                    <g key={i}>
                      <line
                        x1="44"
                        x2="574"
                        y1={y(value)}
                        y2={y(value)}
                        stroke="rgba(255,255,255,.09)"
                      />

                      <text
                        x="36"
                        y={y(value) + 4}
                        fill="#94a3b8"
                        fontSize="10"
                        textAnchor="end"
                      >
                        {Math.round(value)}
                      </text>
                    </g>
                  );
                })}

                <path
                  d={area}
                  fill="url(#cw-chart-fill)"
                />

                <path
                  d={line}
                  fill="none"
                  stroke={config.color}
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {points.map((point, index) => (
                  <circle
                    key={point.time}
                    cx={x(point.index)}
                    cy={y(point.value)}
                    r={activeIndex === index ? 6 : 3}
                    fill={activeIndex === index ? '#fff' : config.color}
                    onMouseEnter={() => setSelected(index)}
                    onClick={() => setSelected(index)}
                    style={{ cursor: 'pointer' }}
                  />
                ))}

                {hourly.map((time, index) =>
                  index % 6 === 0 ? (
                    <text
                      key={time}
                      x={x(index)}
                      y="207"
                      textAnchor="middle"
                      fill="#94a3b8"
                      fontSize="10"
                    >
                      {localHour(time)}
                    </text>
                  ) : null
                )}

              </svg>

              <input
                type="range"
                min={0}
                max={points.length - 1}
                value={activeIndex}
                aria-label="Explore forecast time"
                onChange={event =>
                  setSelected(Number(event.target.value))
                }
                className="cw-range"
              />

            </>
          ) : (
            <p className="cw-muted">Forecast unavailable.</p>
          )}

        </div>

        <AirQualityGauge data={data} />

      </div>

      <div className="cw-glass cw-panel cw-hourly-panel">

        <h3>Hourly Forecast</h3>

        <div className="cw-hourly-scroll">

          {hourly.map((time, index) => {
            const i = start + index;

            const info = getWeatherInfo(
              data.hourly.weatherCode[i]
            );

            const day = data.daily.time.indexOf(
              time.slice(0, 10)
            );

            const sunrise = data.daily.sunrise[day];
            const sunset = data.daily.sunset[day];

            const isDay = sunrise && sunset
              ? time >= sunrise && time < sunset
              : data.current.isDay;

            return (
              <div className="cw-hour-card" key={time}>

                <small>{localHour(time)}</small>

                <CurrentIcon
                  icon={info.icon}
                  isDay={isDay}
                  size={34}
                />

                <strong>
                  {numberText(data.hourly.temperature2m[i], '°')}
                </strong>

                <span className="text-cyan-300">
                  {numberText(data.hourly.precipitationProbability[i], '%')}
                </span>

              </div>
            );
          })}

        </div>

        <p className="cw-muted text-xs">
          Swipe to explore all 24 hours. Blue percentages show rain probability.
        </p>

      </div>

      <div className="cw-glass cw-panel">

        <h3>14-Day Forecast</h3>

        <div className="cw-daily-list">

          {data.daily.time.slice(0, 14).map((day, index) => {

            const info = getWeatherInfo(
              data.daily.weatherCode[index]
            );

            return (
              <div key={day} className="cw-day-row">

                <strong>
                  {index === 0 ? 'Today' : dayName(day)}
                </strong>

                <CurrentIcon
                  icon={info.icon}
                  isDay={true}
                  size={28}
                />

                <span className="cw-day-description">
                  {info.description}
                </span>

                <span className="text-cyan-300">
                  {numberText(data.daily.precipitationProbabilityMax[index], '%')}
                </span>

                <span className="text-blue-200">
                  {numberText(data.daily.temperature2mMin[index], '°')}
                </span>

                <div className="cw-day-temperature-bar" />

                <span className="text-orange-200">
                  {numberText(data.daily.temperature2mMax[index], '°')}
                </span>

              </div>
            );
          })}

        </div>

      </div>

    </section>
  );
}

// =============================================
// PREMIUM AQI GAUGE
// =============================================

function AirQualityGauge({
  data,
}: {
  data: WeatherData;
}) {
  const aqi = getAqi(data);

  const status = aqi === null
    ? { label: 'Unavailable', color: '#64748b' }
    : aqiLevel(aqi);

  const percentage = aqi === null
    ? 0
    : Math.min(100, aqi / 120 * 100);

  return (
    <div className="cw-glass cw-panel cw-aqi-panel">

      <div className="cw-inline-heading">
        <Leaf size={22} className="text-emerald-300" />
        <h3>Air Quality Index</h3>
      </div>

      <p className="cw-muted">European AQI</p>

      <svg viewBox="0 0 220 145" className="cw-aqi-gauge">

        <path
          d="M20 120 A90 90 0 0 1 200 120"
          fill="none"
          stroke="rgba(255,255,255,.08)"
          strokeWidth="13"
          strokeLinecap="round"
        />

        <path
          d="M20 120 A90 90 0 0 1 200 120"
          fill="none"
          stroke={status.color}
          strokeWidth="13"
          strokeLinecap="round"
          pathLength="100"
          strokeDasharray={`${percentage} 100`}
          className="cw-gauge-progress"
        />

        <text
          x="110"
          y="103"
          fill="white"
          textAnchor="middle"
          fontSize="43"
          fontWeight="bold"
        >
          {numberText(aqi)}
        </text>

        <text
          x="110"
          y="123"
          fill={status.color}
          textAnchor="middle"
          fontSize="13"
        >
          {status.label}
        </text>

      </svg>

      <div className="cw-pollution-grid">

        <div>
          <small>PM2.5</small>
          <strong>
            {numberText(data.airQuality?.pm2_5 || null, '', 1)}
          </strong>
          <small>µg/m³</small>
        </div>

        <div>
          <small>PM10</small>
          <strong>
            {numberText(data.airQuality?.pm10 || null, '', 1)}
          </strong>
          <small>µg/m³</small>
        </div>

      </div>

      <small className="cw-disclaimer">
        Estimated air quality · Open-Meteo / CAMS
      </small>

    </div>
  );
}

// =============================================
// REGIONAL WEATHER MAP
// =============================================

const MAP_ZOOM = 6;
const TILE_SIZE = 256;
const MAP_SIZE = 768;
const SAMPLE_COUNT = 5;

const WORLD_SIZE = TILE_SIZE * Math.pow(2, MAP_ZOOM);

function worldPoint(lat: number, lon: number) {
  const safeLat = Math.max(-85, Math.min(85, lat));

  const sin = Math.sin(safeLat * Math.PI / 180);

  return {
    x: (lon + 180) / 360 * WORLD_SIZE,

    y: (
      0.5 - Math.log((1 + sin) / (1 - sin)) /
      (4 * Math.PI)
    ) * WORLD_SIZE,
  };
}

function coordinates(x: number, y: number) {
  const lon = x / WORLD_SIZE * 360 - 180;

  const lat = Math.atan(
    Math.sinh(Math.PI * (1 - 2 * y / WORLD_SIZE))
  ) * 180 / Math.PI;

  return {
    lat: Math.max(-85, Math.min(85, lat)),
    lon: ((lon + 180) % 360 + 360) % 360 - 180,
  };
}

function createWeatherGrid(lat: number, lon: number) {
  const center = worldPoint(lat, lon);

  const originX =
    Math.floor(center.x / TILE_SIZE) * TILE_SIZE - TILE_SIZE;

  const originY = Math.max(
    0,
    Math.min(
      WORLD_SIZE - MAP_SIZE,
      Math.floor(center.y / TILE_SIZE) * TILE_SIZE - TILE_SIZE
    )
  );

  const tiles: {
    x: number;
    y: number;
    px: number;
    py: number;
  }[] = [];

  const count = Math.pow(2, MAP_ZOOM);

  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const x = originX / TILE_SIZE + col;

      tiles.push({
        x: ((x % count) + count) % count,
        y: originY / TILE_SIZE + row,
        px: col * TILE_SIZE,
        py: row * TILE_SIZE,
      });
    }
  }

  const samples = Array.from(
    { length: SAMPLE_COUNT * SAMPLE_COUNT },
    (_, index) => {
      const col = index % SAMPLE_COUNT;
      const row = Math.floor(index / SAMPLE_COUNT);

      const px = (col + .5) * MAP_SIZE / SAMPLE_COUNT;
      const py = (row + .5) * MAP_SIZE / SAMPLE_COUNT;

      return {
        px,
        py,
        ...coordinates(originX + px, originY + py),
      };
    }
  );

  return {
    tiles,
    samples,
    markerX: center.x - originX,
    markerY: center.y - originY,
    key: `${originX}:${originY}`,
  };
}

const MAP_LAYERS = {
  temperature: {
    label: 'Temperature',
    key: 'temperature_2m',
    unit: '°',
  },
  rain: {
    label: 'Precipitation',
    key: 'precipitation',
    unit: ' mm',
  },
  wind: {
    label: 'Wind',
    key: 'wind_speed_10m',
    unit: ' km/h',
  },
  clouds: {
    label: 'Cloud Cover',
    key: 'cloud_cover',
    unit: '%',
  },
  aqi: {
    label: 'Air Quality',
    key: 'european_aqi',
    unit: '',
  },
};

type RegionalReading = Record<string, unknown>;

const regionalCache = new Map<
  string,
  { time: number; readings: RegionalReading[] }
>();

function mapColor(layer: MapLayer, value: number) {
  switch (layer) {
    case 'temperature':
      return value < 5 ? '#3b82f6'
        : value < 18 ? '#22d3ee'
        : value < 27 ? '#84cc16'
        : value < 35 ? '#f59e0b'
        : '#ef4444';

    case 'rain':
      return value <= 0 ? '#64748b'
        : value < 1 ? '#60a5fa'
        : value < 5 ? '#2563eb'
        : '#a855f7';

    case 'wind':
      return value < 10 ? '#38bdf8'
        : value < 25 ? '#22c55e'
        : value < 45 ? '#eab308'
        : '#ef4444';

    case 'clouds':
      return value < 25 ? '#38bdf8'
        : value < 60 ? '#94a3b8'
        : '#cbd5e1';

    case 'aqi':
      return aqiLevel(value).color;
  }
}

function RegionalWeatherMap({
  location,
}: {
  location: GeoLocation;
}) {
  const [enabled, setEnabled] = useState(false);
  const [layer, setLayer] = useState<MapLayer>('temperature');
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [result, setResult] = useState<{
    key: string;
    readings: RegionalReading[];
  } | null>(null);

  const grid = useMemo(
    () => createWeatherGrid(location.latitude, location.longitude),
    [location.latitude, location.longitude]
  );

  const isAir = layer === 'aqi';

  const cacheKey = grid.key + (isAir ? ':air' : ':weather');

  useEffect(() => {
    if (!enabled) return;

    const cached = regionalCache.get(cacheKey);

    if (
      cached &&
      Date.now() - cached.time < UPDATE_INTERVAL
    ) {
      setResult({
        key: cacheKey,
        readings: cached.readings,
      });

      setLoading(false);
      setError('');

      return;
    }

    let disposed = false;

    const controller = new AbortController();

    setLoading(true);
    setError('');

    async function loadRegion() {
      try {
        const params = new URLSearchParams({
          latitude: grid.samples.map(p => p.lat.toFixed(4)).join(','),
          longitude: grid.samples.map(p => p.lon.toFixed(4)).join(','),
          timezone: 'UTC',

          current: isAir
            ? 'european_aqi'
            : 'temperature_2m,precipitation,wind_speed_10m,wind_direction_10m,cloud_cover',
        });

        const endpoint = isAir
          ? 'https://air-quality-api.open-meteo.com/v1/air-quality'
          : 'https://api.open-meteo.com/v1/forecast';

        const response = await fetch(
          `${endpoint}?${params}`,
          { signal: controller.signal }
        );

        if (!response.ok) {
          throw new Error(
            `Weather service returned HTTP ${response.status}`
          );
        }

        const json = await response.json();

        if (
          !Array.isArray(json) ||
          json.length !== grid.samples.length
        ) {
          throw new Error('Regional data is incomplete.');
        }

        const readings: RegionalReading[] = json.map(
          item => item.current || {}
        );

        if (!disposed) {
          regionalCache.set(cacheKey, {
            time: Date.now(),
            readings,
          });

          setResult({
            key: cacheKey,
            readings,
          });
        }
      } catch (err) {
        if (!disposed) {
          setError(
            err instanceof Error
              ? err.message
              : 'Regional weather unavailable.'
          );
        }
      } finally {
        if (!disposed) setLoading(false);
      }
    }

    const timeout = window.setTimeout(
      () => controller.abort(),
      20000
    );

    void loadRegion().finally(() =>
      window.clearTimeout(timeout)
    );

    return () => {
      disposed = true;
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, [enabled, grid, isAir, cacheKey, revision]);

  const readings = result?.key === cacheKey
    ? result.readings
    : [];

  const config = MAP_LAYERS[layer];

  return (
    <section id="weather-map" className="cw-section">

      <SectionHeading
        icon={Radar}
        title="Regional Weather Map"
        description="Explore nearby weather conditions on an interactive data map"
      />

      <div className="cw-glass cw-panel">

        {!enabled ? (
          <div className="cw-map-intro">

            <Radar size={55} />

            <h3>Explore Your Region</h3>

            <p>
              Visualize temperature, rain, wind, clouds
              and air quality across nearby locations.
            </p>

            <button
              className="cw-primary-button"
              onClick={() => setEnabled(true)}
            >
              <Globe size={18} />
              Open Weather Map
            </button>

          </div>
        ) : (
          <>

            <div className="cw-map-controls">

              <div className="cw-tabs">
                {(Object.keys(MAP_LAYERS) as MapLayer[]).map(key => (

                  <button
                    key={key}
                    type="button"
                    className={key === layer ? 'active' : ''}
                    onClick={() => setLayer(key)}
                  >
                    {MAP_LAYERS[key].label}
                  </button>

                ))}
              </div>

              <button
                className="cw-small-button"
                disabled={loading}
                onClick={() => {
                  regionalCache.delete(cacheKey);
                  setRevision(value => value + 1);
                }}
              >
                <RefreshCw size={16} />
                Refresh Map
              </button>

            </div>

            <div className="cw-map-frame">

              <svg
                viewBox={`0 0 ${MAP_SIZE} ${MAP_SIZE}`}
                className="cw-map-svg"
                role="img"
                aria-label={`${config.label} regional weather map`}
              >

                <rect
                  width={MAP_SIZE}
                  height={MAP_SIZE}
                  fill="#0b1e31"
                />

                {grid.tiles.map(tile => (
                  <image
                    key={`${tile.x}:${tile.y}`}
                    href={`https://tile.openstreetmap.org/${MAP_ZOOM}/${tile.x}/${tile.y}.png`}
                    x={tile.px}
                    y={tile.py}
                    width={TILE_SIZE}
                    height={TILE_SIZE}
                    opacity=".65"
                  />
                ))}

                {grid.samples.map((point, index) => {
                  const reading = readings[index];

                  const value = reading?.[config.key];

                  if (!valid(value)) return null;

                  const color = mapColor(layer, value);

                  return (
                    <g key={index}>

                      <rect
                        x={point.px - MAP_SIZE / SAMPLE_COUNT / 2}
                        y={point.py - MAP_SIZE / SAMPLE_COUNT / 2}
                        width={MAP_SIZE / SAMPLE_COUNT}
                        height={MAP_SIZE / SAMPLE_COUNT}
                        fill={color}
                        opacity=".23"
                        stroke="rgba(255,255,255,.2)"
                      />

                      <circle
                        cx={point.px}
                        cy={point.py}
                        r="31"
                        fill="#061323"
                        stroke={color}
                        strokeWidth="2"
                        opacity=".93"
                      />

                      <text
                        x={point.px}
                        y={point.py + 5}
                        fill="white"
                        fontSize="13"
                        fontWeight="bold"
                        textAnchor="middle"
                      >
                        {numberText(value, config.unit, layer === 'rain' ? 1 : 0)}
                      </text>

                      {layer === 'wind' &&
                        valid(reading.wind_direction_10m) && (
                          <g transform={`translate(${point.px},${point.py - 43}) rotate(${reading.wind_direction_10m + 180})`}>
                            <path
                              d="M0 -12 L7 5 L0 1 L-7 5 Z"
                              fill="#fff"
                              stroke="#071322"
                              strokeWidth="1"
                            />
                          </g>
                        )}

                      <title>
                        {point.lat.toFixed(2)}, {point.lon.toFixed(2)}
                        {' · '}
                        {numberText(value, config.unit, 1)}
                      </title>

                    </g>
                  );
                })}

                <circle
                  cx={grid.markerX}
                  cy={grid.markerY}
                  r="10"
                  fill="#fff"
                  stroke="#0891b2"
                  strokeWidth="4"
                />

              </svg>

              {loading && (
                <div className="cw-map-loading">
                  <Loader2 className="animate-spin" size={30} />
                  Loading regional weather...
                </div>
              )}

              <div className="cw-map-attribution">
                <a
                  href="https://www.openstreetmap.org/copyright"
                  target="_blank"
                  rel="noreferrer"
                >
                  © OpenStreetMap contributors
                </a>
              </div>

            </div>

            {error && (
              <p className="cw-error">{error}</p>
            )}

            <div className="cw-map-footer">

              <div>
                <strong>{location.name} Region</strong>

                <p className="cw-muted">
                  Model readings at 25 sampled locations.
                  White marker indicates the selected location.
                </p>
              </div>

              <button
                className="cw-small-button"
                onClick={() => setEnabled(false)}
              >
                Close Map
              </button>

            </div>

            <small className="cw-disclaimer">
              Open-Meteo model data. Not live weather radar.
              Precipitation values refer to the model's current reporting interval.
              The color grid is a visualization of sampled points,
              not street-level measurements.
            </small>

          </>
        )}

      </div>

    </section>
  );
}

// =============================================
// ASTRONOMY DASHBOARD
// =============================================

function getApproxMoonPhase() {
  const reference = Date.UTC(2000, 0, 6, 18, 14);

  const cycle = 29.53059;

  const elapsed = (Date.now() - reference) / 86400000;

  const age = ((elapsed % cycle) + cycle) % cycle;

  const phase = age / cycle;

  const illumination =
    (1 - Math.cos(phase * Math.PI * 2)) / 2;

  const names = [
    'New Moon',
    'Waxing Crescent',
    'First Quarter',
    'Waxing Gibbous',
    'Full Moon',
    'Waning Gibbous',
    'Last Quarter',
    'Waning Crescent',
  ];

  const index = Math.round(phase * 8) % 8;

  return {
    name: names[index],
    phase,
    illumination,
    age,
  };
}

function AstronomyDashboard({
  data,
}: {
  data: WeatherData;
}) {
  const moon = getApproxMoonPhase();

  const daylight = valid(data.daily.daylightDuration[0])
    ? data.daily.daylightDuration[0]
    : null;

  const hours = daylight === null
    ? '—'
    : `${Math.floor(daylight / 3600)}h ${Math.floor(daylight % 3600 / 60)}m`;

  const phaseIcons = [
    '🌑', '🌒', '🌓', '🌔',
    '🌕', '🌖', '🌗', '🌘',
  ];

  const phaseIndex = Math.round(moon.phase * 8) % 8;

  return (
    <section id="space" className="cw-section">

      <SectionHeading
        icon={Orbit}
        title="Cosmo Space Observatory"
        description="Explore astronomy beyond the weather"
      />

      <div className="cw-astronomy-grid">

        <div className="cw-glass cw-space-card">

          <div className="cw-eyebrow">
            <Moon size={16} />
            LUNAR OBSERVATION
          </div>

          <div className="cw-moon">
            {phaseIcons[phaseIndex]}
          </div>

          <h3>{moon.name}</h3>

          <p>
            {Math.round(moon.illumination * 100)}%
            estimated illumination
          </p>

          <div className="cw-space-detail">
            Lunar age: {moon.age.toFixed(1)} days
          </div>

          <small className="cw-disclaimer">
            Approximate astronomical calculation
          </small>

        </div>

        <div className="cw-glass cw-space-card">

          <div className="cw-eyebrow">
            <Sun size={16} />
            SOLAR OBSERVATION
          </div>

          <div className="cw-solar-icon">
            <Sun size={76} />
          </div>

          <h3>{hours}</h3>

          <p>Today's daylight duration</p>

          <div className="cw-solar-times">

            <span>
              <Sunrise size={19} />
              {localHour(data.daily.sunrise[0])}
            </span>

            <span>
              <Sunset size={19} />
              {localHour(data.daily.sunset[0])}
            </span>

          </div>

        </div>

        <div className="cw-glass cw-space-card">

          <div className="cw-eyebrow">
            <Satellite size={16} />
            ORBITAL EXPLORER
          </div>

          <div className="cw-satellite-icon">
            <Satellite size={76} />
          </div>

          <h3>International Space Station</h3>

          <p>Approximately 93 minutes per orbit</p>

          <div className="cw-space-detail">
            Explore spacecraft in the Earth viewer.
          </div>

          <a
            className="cw-small-button"
            href="https://spotthestation.nasa.gov/"
            target="_blank"
            rel="noreferrer"
          >
            Official ISS Information
          </a>

          <small className="cw-disclaimer">
            Earth viewer may use simulated orbital fallback.
          </small>

        </div>

      </div>

    </section>
  );
}

// =============================================
// DETAILED WEATHER PARAMETERS
// =============================================

function AdvancedDetails({
  data,
}: {
  data: WeatherData;
}) {
  const { current, daily, hourly, airQuality } = data;

  const start = forecastStart(data);

  const items: [string, string][] = [
    ['Surface pressure', numberText(current.surfacePressure, ' hPa', 1)],
    ['Sea-level pressure', numberText(current.pressureMsl, ' hPa', 1)],
    ['Dew point', numberText(current.dewPoint2m, '°C', 1)],
    ['Low cloud cover', numberText(current.cloudCoverLow, '%')],
    ['Middle cloud cover', numberText(current.cloudCoverMid, '%')],
    ['High cloud cover', numberText(current.cloudCoverHigh, '%')],
    ['Cloud base', numberText(current.cloudBase, ' m')],
    ['Wind at 80 m', numberText(current.windSpeed80m, ' km/h')],
    ['Wind at 120 m', numberText(current.windSpeed120m, ' km/h')],
    ['Wind at 180 m', numberText(current.windSpeed180m, ' km/h')],
    ['Temperature at 80 m', numberText(current.temperature80m, '°C')],
    ['Temperature at 120 m', numberText(current.temperature120m, '°C')],
    ['Temperature at 180 m', numberText(current.temperature180m, '°C')],
    ['Rainfall today', numberText(daily.rainSum[0], ' mm', 1)],
    ['Precipitation today', numberText(daily.precipitationSum[0], ' mm', 1)],
    ['Snowfall today', numberText(daily.snowfallSum[0], ' cm', 1)],
    ['Soil temperature', numberText(hourly.soilTemperature0cm[start], '°C', 1)],
    ['Soil moisture', numberText(hourly.soilMoisture0To1cm[start], ' m³/m³', 2)],
    ['Evapotranspiration', numberText(current.evapotranspiration, ' mm', 2)],
    ['Maximum UV', numberText(daily.uvIndexMax[0], '', 1)],
    ['CAPE', numberText(hourly.cape[start], ' J/kg')],
    ['Ozone', numberText(airQuality?.ozone || null, ' µg/m³', 1)],
    ['Nitrogen dioxide', numberText(airQuality?.nitrogenDioxide || null, ' µg/m³', 1)],
    ['Sulphur dioxide', numberText(airQuality?.sulphurDioxide || null, ' µg/m³', 1)],
    ['Carbon monoxide', numberText(airQuality?.carbonMonoxide || null, ' µg/m³', 1)],
    ['Dust', numberText(airQuality?.dust || null, ' µg/m³', 1)],
    ['US AQI', numberText(airQuality?.usAqi || null)],
    ['Timezone', data.timezone],
  ];

  return (
    <details className="cw-glass cw-advanced">

      <summary>
        <div className="cw-inline-heading">

          <Gauge size={23} />

          <div>
            <h3>Advanced Weather Parameters</h3>
            <p className="cw-muted">
              Atmospheric, agricultural and environmental data
            </p>
          </div>

        </div>

        <ChevronDown size={20} className="cw-chevron" />

      </summary>

      <div className="cw-advanced-grid">

        {items.map(([label, value]) => (

          <div key={label}>
            <small>{label}</small>
            <strong>{value}</strong>
          </div>

        ))}

      </div>

    </details>
  );
}

// =============================================
// EXISTING EARTH - FULLSCREEN SUPPORT
// =============================================

function EarthExplorer({
  location,
}: {
  location: GeoLocation;
}) {
  const earthRef = useRef<HTMLDivElement>(null);

  const [expanded, setExpanded] = useState(false);

  const [nativeFullscreen, setNativeFullscreen] =
    useState(false);

  useEffect(() => {
    function changed() {
      setNativeFullscreen(
        document.fullscreenElement === earthRef.current
      );
    }

    document.addEventListener('fullscreenchange', changed);

    return () =>
      document.removeEventListener('fullscreenchange', changed);
  }, []);

  useEffect(() => {
    if (!expanded) return;

    const previous = document.body.style.overflow;

    document.body.style.overflow = 'hidden';

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExpanded(false);
    };

    window.addEventListener('keydown', handleEscape);

    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', handleEscape);
    };
  }, [expanded]);

  async function toggleFullscreen() {
    if (expanded) {
      setExpanded(false);
      return;
    }

    if (document.fullscreenElement === earthRef.current) {
      await document.exitFullscreen();
      return;
    }

    try {
      if (!earthRef.current?.requestFullscreen) {
        throw new Error('Fullscreen unavailable');
      }

      await earthRef.current.requestFullscreen();
    } catch {
      setExpanded(true);
    }
  }

  return (
    <section id="earth" className="cw-section cw-earth-section">

      <div className="cw-earth-heading">

        <SectionHeading
          icon={Globe}
          title="Earth Explorer"
          description="Interactive planet and satellite visualization"
        />

        <button
          className="cw-small-button"
          onClick={toggleFullscreen}
        >

          {expanded || nativeFullscreen
            ? <Minimize size={17} />
            : <Maximize size={17} />}

          {expanded || nativeFullscreen
            ? 'Exit Fullscreen'
            : 'Fullscreen'}

        </button>

      </div>

      <div
        ref={earthRef}
        className={`cw-earth-frame ${expanded ? 'expanded' : ''}`}
      >

        <EarthScene
          latitude={location.latitude}
          longitude={location.longitude}
        />

        {(expanded || nativeFullscreen) && (

          <button
            className="cw-fullscreen-exit"
            onClick={toggleFullscreen}
          >
            <Minimize size={18} />
            Exit Fullscreen
          </button>

        )}

      </div>

    </section>
  );
}

// =============================================
// MAIN APPLICATION
// =============================================

export default function App() {
  const [location, setLocation] =
    useState<GeoLocation>(DEFAULT_CITY);

  const [activeNav, setActiveNav] = useState('home');

  const [dynamicTheme, setDynamicTheme] = useState(true);

  const [reduceMotion, setReduceMotion] = useState(false);

  const [locationError, setLocationError] = useState('');

  const selectionRef = useRef(0);

  const { data, loading, error, reload } =
    useObservatoryWeather(location);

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

  const theme = dynamicTheme
    ? getTheme(data)
    : 'night';

  const handleLocationSelect = useCallback(
    (loc: GeoLocation) => {
      selectionRef.current++;
      setLocation(loc);
      setLocationError('');
    },
    []
  );

  useEffect(() => {
    if (!coords) return;

    let disposed = false;

    const requestId = ++selectionRef.current;

    reverseGeocode(coords.lat, coords.lon)
      .then(loc => {
        if (
          !disposed &&
          requestId === selectionRef.current
        ) {
          setLocation(loc);
          setLocationError('');
        }
      })
      .catch(() => {
        if (!disposed) {
          setLocationError('Unable to resolve current location.');
        }
      });

    return () => {
      disposed = true;
    };
  }, [coords]);

  const handleToggleFavorite = useCallback(() => {
    const id = `${location.latitude},${location.longitude}`;

    if (isFavorite(location.latitude, location.longitude)) {
      removeFavorite(id);
    } else {
      const favorite: FavoriteLocation = {
        id,
        name: location.name,
        admin1: location.admin1,
        latitude: location.latitude,
        longitude: location.longitude,
        addedAt: Date.now(),
      };

      addFavorite(favorite);
    }
  }, [location, isFavorite, addFavorite, removeFavorite]);

  function navigate(id: string) {
    setActiveNav(id);

    document.getElementById(id)?.scrollIntoView({
      behavior: reduceMotion ? 'auto' : 'smooth',
      block: 'start',
    });
  }

  return (
    <div
      id="home"
      className={`cw-shell cw-theme-${theme} ${reduceMotion ? 'cw-reduce-motion' : ''}`}
    >

      {/* Dynamic ambient background */}

      <div className="cw-ambient" aria-hidden="true">
        <div className="cw-glow cw-glow-one" />
        <div className="cw-glow cw-glow-two" />
        <div className="cw-glow cw-glow-three" />

        {(theme === 'rainy' || theme === 'storm') && (
          <div className="cw-rain-effect" />
        )}
      </div>

      {/* Premium application header */}

      <header className="cw-header">

        <div className="cw-header-content">

          <div className="cw-brand">

            <div className="cw-brand-logo">
              <Orbit size={29} />
            </div>

            <div>
              <h1>CosmoWeather</h1>
              <p>WEATHER & SPACE OBSERVATORY</p>
            </div>

          </div>

          <LiveClock
            timezone={
              data?.timezone ||
              location.timezone ||
              'Asia/Kolkata'
            }
          />

          <div className="cw-search">

            <LocationSearch
              onLocationSelect={handleLocationSelect}
              onUseGeolocation={requestGeo}
              geoLoading={geoLoading}
              currentLocation={location}
              favorites={favorites}
              isFavorite={
                isFavorite(location.latitude, location.longitude)
              }
              onToggleFavorite={handleToggleFavorite}
            />

          </div>

        </div>

        {(geoError || locationError) && (
          <div className="cw-location-error">
            {geoError || locationError}
          </div>
        )}

      </header>

      {/* Professional navigation */}

      <nav className="cw-navigation">

        <div className="cw-navigation-content">

          {NAVIGATION.map(item => (

            <button
              key={item.id}
              type="button"
              className={
                activeNav === item.id ? 'active' : ''
              }
              onClick={() => navigate(item.id)}
            >

              <item.icon size={19} />

              <span>{item.label}</span>

            </button>

          ))}

        </div>

      </nav>

      {/* Main content */}

      <main className="cw-main">

        <div className="cw-welcome-bar">

          <div>

            <div className="cw-eyebrow">
              <span className="cw-status-dot" />
              WEATHER OBSERVATORY
            </div>

            <h2>
              {location.name}
              <span> / </span>
              {location.country || 'Weather'}
            </h2>

            <p>
              Explore your world, from the atmosphere to outer space.
            </p>

          </div>

          <button
            type="button"
            className="cw-small-button"
            disabled={loading}
            onClick={reload}
          >

            <RefreshCw
              size={17}
              className={loading ? 'animate-spin' : ''}
            />

            {loading ? 'Updating' : 'Refresh'}

          </button>

        </div>

        {/* Existing 3D Earth remains intact */}

        <EarthExplorer location={location} />

        {/* Weather loading and errors */}

        {loading && !data && (

          <div className="cw-glass cw-loading-panel">

            <div className="cw-loading-orbit">
              <Globe size={45} />
            </div>

            <h3>Scanning the atmosphere</h3>

            <p>Fetching current weather information...</p>

          </div>

        )}

        {error && (

          <div className="cw-glass cw-error-panel">

            <AlertTriangle size={24} />

            <div>
              <strong>Weather update unavailable</strong>
              <p>{error}</p>
            </div>

            <button
              className="cw-small-button"
              onClick={reload}
            >
              Retry
            </button>

          </div>

        )}

        {/* Complete weather dashboard */}

        {data && (

          <>

            <WeatherOverview data={data} />

            <SmartInsights data={data} />

            <ForecastDashboard data={data} />

            <RegionalWeatherMap location={location} />

            <AstronomyDashboard data={data} />

            <section className="cw-section">
              <AdvancedDetails data={data} />
            </section>

          </>

        )}

        {!data && (
          <>
            <section id="forecast" className="cw-section">
              <div className="cw-glass cw-panel">
                Forecast will appear when weather data is available.
              </div>
            </section>

            <RegionalWeatherMap location={location} />

            <section id="space" className="cw-section">
              <div className="cw-glass cw-panel">
                Astronomy dashboard awaits local weather data.
              </div>
            </section>
          </>
        )}

        {/* User settings */}

        <section id="settings" className="cw-section">

          <SectionHeading
            icon={Settings}
            title="Observatory Settings"
            description="Customize your viewing experience"
          />

          <div className="cw-glass cw-panel">

            <div className="cw-setting-row">

              <div>
                <strong>Dynamic Weather Theme</strong>
                <p>Change the interface colors with local weather.</p>
              </div>

              <button
                type="button"
                role="switch"
                aria-label="Dynamic weather theme"
                aria-checked={dynamicTheme}
                className={`cw-switch ${dynamicTheme ? 'on' : ''}`}
                onClick={() =>
                  setDynamicTheme(value => !value)
                }
              >
                <span />
              </button>

            </div>

            <div className="cw-setting-row">

              <div>
                <strong>Reduce Interface Motion</strong>
                <p>Disable most decorative dashboard animations.</p>
              </div>

              <button
                type="button"
                role="switch"
                aria-label="Reduce interface motion"
                aria-checked={reduceMotion}
                className={`cw-switch ${reduceMotion ? 'on' : ''}`}
                onClick={() =>
                  setReduceMotion(value => !value)
                }
              >
                <span />
              </button>

            </div>

          </div>

        </section>

        {/* Footer */}

        <footer className="cw-footer">

          <div className="cw-footer-brand">
            <Orbit size={28} />
            CosmoWeather
          </div>

          <p>
            Explore the Earth. Understand the atmosphere.
          </p>

          <p>
            Weather data by{' '}
            <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
              Open-Meteo
            </a>
            {' · '}
            Maps by{' '}
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
              OpenStreetMap
            </a>
          </p>

          <small>
            Model data refreshes every 10 minutes while the website is open.
          </small>

        </footer>

      </main>

    </div>
  );
}
