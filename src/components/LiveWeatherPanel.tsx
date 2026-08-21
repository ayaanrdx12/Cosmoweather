import { Droplets, Wind, Eye, Gauge, Sun, Sunrise, Sunset, Cloud, Compass, Thermometer, CloudRain, Zap } from 'lucide-react';
import type { WeatherData } from '@/types/weather';
import WeatherIcon from '@/components/WeatherIcon';
import { formatTime, formatDate, windDirectionName, uvIndexLevel, aqiLevel, visibilityLabel } from '@/lib/utils';

interface Props {
  data: WeatherData;
}

export default function LiveWeatherPanel({ data }: Props) {
  const { current, daily, airQuality } = data;
  const uv = uvIndexLevel(current.uvIndex);
  const aqi = airQuality ? aqiLevel(airQuality.europeanAqi) : null;
  const today = daily.time[0];
  const sunrise = daily.sunrise[0];
  const sunset = daily.sunset[0];

  return (
    <div className="rounded-3xl bg-slate-900/40 backdrop-blur-2xl border border-white/15 shadow-2xl overflow-hidden">
      {/* Header */}
      <div className="px-6 pt-6 pb-4 bg-gradient-to-br from-cyan-500/10 to-blue-600/10">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-white/60 text-sm mb-1">
              <span className="inline-block w-2 h-2 rounded-full bg-green-400 animate-pulse" />
              Live Weather
            </div>
            <div className="text-4xl font-bold text-white tabular-nums">
              {Math.round(current.temperature)}°
            </div>
            <div className="text-white/80 text-lg font-medium">{current.weatherDescription}</div>
            <div className="text-white/50 text-sm mt-1">
              Feels like {Math.round(current.feelsLike)}°C
            </div>
          </div>
          <div className="flex flex-col items-end gap-2">
            <WeatherIcon icon={current.weatherIcon} isDay={current.isDay} size={64} />
            <div className="text-white/60 text-xs text-right">
              {formatDate(current.time, data.timezone)}
              <br />
              {formatTime(current.time, data.timezone)}
            </div>
          </div>
        </div>
      </div>

      {/* Key metrics grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-px bg-white/5">
        <Metric icon={<Droplets className="w-5 h-5 text-cyan-300" />} label="Humidity" value={`${current.humidity}%`} />
        <Metric icon={<Wind className="w-5 h-5 text-cyan-300" />} label="Wind" value={`${Math.round(current.windSpeed)} km/h`} sub={windDirectionName(current.windDirection)} />
        <Metric icon={<Gauge className="w-5 h-5 text-cyan-300" />} label="Pressure" value={`${Math.round(current.pressure)} hPa`} />
        <Metric icon={<Eye className="w-5 h-5 text-cyan-300" />} label="Visibility" value={`${current.visibility >= 1000 ? (current.visibility / 1000).toFixed(0) + ' km' : current.visibility + ' m'}`} sub={visibilityLabel(current.visibility / 1000)} />
        <Metric icon={<Sun className="w-5 h-5 text-yellow-300" />} label="UV Index" value={current.uvIndex.toFixed(1)} sub={uv.label} subColor={uv.color} />
        <Metric icon={<Cloud className="w-5 h-5 text-slate-300" />} label="Cloud Cover" value={`${current.cloudCover}%`} />
        <Metric icon={<CloudRain className="w-5 h-5 text-blue-300" />} label="Precipitation" value={`${current.precipitation} mm`} />
        <Metric icon={<Thermometer className="w-5 h-5 text-orange-300" />} label="Dew Point" value={`${Math.round(current.dewPoint2m)}°C`} />
        <Metric icon={<Compass className="w-5 h-5 text-cyan-300" />} label="Wind Gusts" value={`${Math.round(current.windGusts)} km/h`} />
      </div>

      {/* Sunrise / Sunset bar */}
      <div className="px-6 py-4 bg-gradient-to-r from-orange-500/10 via-transparent to-indigo-500/10 border-t border-white/5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sunrise className="w-5 h-5 text-orange-300" />
            <div>
              <div className="text-white/50 text-xs">Sunrise</div>
              <div className="text-white font-medium text-sm">{formatTime(sunrise, data.timezone)}</div>
            </div>
          </div>
          <div className="flex-1 mx-4 h-1 rounded-full bg-gradient-to-r from-orange-400 via-yellow-300 to-indigo-400 opacity-60" />
          <div className="flex items-center gap-2">
            <div className="text-right">
              <div className="text-white/50 text-xs">Sunset</div>
              <div className="text-white font-medium text-sm">{formatTime(sunset, data.timezone)}</div>
            </div>
            <Sunset className="w-5 h-5 text-indigo-300" />
          </div>
        </div>
      </div>

      {/* Air quality */}
      {aqi && airQuality && (
        <div className="px-6 py-4 border-t border-white/5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: aqi.color + '20' }}>
                <Zap className="w-5 h-5" style={{ color: aqi.color }} />
              </div>
              <div>
                <div className="text-white/50 text-xs">Air Quality</div>
                <div className="text-white font-medium">{aqi.label}</div>
              </div>
            </div>
            <div className="text-right">
              <div className="text-2xl font-bold tabular-nums" style={{ color: aqi.color }}>
                {Math.round(airQuality.europeanAqi)}
              </div>
              <div className="text-white/40 text-xs">EU AQI</div>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-4 gap-2 text-center">
            <MiniMetric label="PM2.5" value={`${airQuality.pm2_5.toFixed(0)}`} unit="μg/m³" />
            <MiniMetric label="PM10" value={`${airQuality.pm10.toFixed(0)}`} unit="μg/m³" />
            <MiniMetric label="O₃" value={`${airQuality.ozone.toFixed(0)}`} unit="μg/m³" />
            <MiniMetric label="NO₂" value={`${airQuality.nitrogenDioxide.toFixed(0)}`} unit="μg/m³" />
          </div>
        </div>
      )}
    </div>
  );
}

function Metric({ icon, label, value, sub, subColor }: { icon: React.ReactNode; label: string; value: string; sub?: string; subColor?: string }) {
  return (
    <div className="px-4 py-3 bg-slate-900/30 hover:bg-slate-800/40 transition-colors">
      <div className="flex items-center gap-2 mb-1">
        {icon}
        <span className="text-white/50 text-xs">{label}</span>
      </div>
      <div className="text-white font-semibold text-lg tabular-nums">{value}</div>
      {sub && (
        <div className="text-xs mt-0.5" style={subColor ? { color: subColor } : { color: 'rgba(255,255,255,0.4)' }}>
          {sub}
        </div>
      )}
    </div>
  );
}

function MiniMetric({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div className="rounded-lg bg-white/5 px-2 py-1.5">
      <div className="text-white/40 text-[10px]">{label}</div>
      <div className="text-white font-medium text-sm tabular-nums">{value}</div>
      <div className="text-white/30 text-[9px]">{unit}</div>
    </div>
  );
}
