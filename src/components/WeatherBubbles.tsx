import { useState, useRef, useEffect, useCallback, type ReactNode } from 'react';
import {
  Thermometer, CloudRain, Wind, Droplets, Sun, Waves, Cloud,
  Sunrise, Sunset, AlertTriangle, MapPin, X, Minimize2, Maximize2,
  type LucideIcon,
} from 'lucide-react';
import type { WeatherData } from '@/types/weather';
import {
  formatTime, windDirectionName, uvIndexLevel, aqiLevel, visibilityLabel,
  humidityLabel, cloudLabel, getLocalTime,
} from '@/lib/utils';
import { detectAlerts } from '@/lib/riskDetection';

interface BubbleConfig {
  id: string;
  icon: LucideIcon;
  label: string;
  color: string;
  glow: string;
  getValue: (d: WeatherData) => string;
  getSub?: (d: WeatherData) => string;
  effect?: 'rain' | 'wind' | 'uv' | 'none';
  detail: (d: WeatherData) => ReactNode;
}

interface BubbleState {
  pos: { x: number; y: number };
  expanded: boolean;
  minimized: boolean;
  dragging: boolean;
}

interface Props {
  data: WeatherData;
}

const BUBBLE_SIZE = 72;

export default function WeatherBubbles({ data }: Props) {
  const [isMobile, setIsMobile] = useState(false);
  const [containerSize, setContainerSize] = useState({ w: 1200, h: 800 });
  const containerRef = useRef<HTMLDivElement>(null);
  const [closedBubbles, setClosedBubbles] = useState<Set<string>>(new Set());
  const [bubbleStates, setBubbleStates] = useState<Record<string, BubbleState>>({});

  // Detect mobile and container size
  useEffect(() => {
    const check = () => {
      setIsMobile(window.innerWidth < 768);
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        setContainerSize({ w: rect.width, h: rect.height });
      }
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const alerts = detectAlerts(data);
  const hasAlerts = alerts.length > 0;

  const configs: BubbleConfig[] = [
    {
      id: 'temperature',
      icon: Thermometer,
      label: 'Temperature',
      color: 'from-orange-400/30 to-red-500/20',
      glow: 'rgba(251,146,60,0.4)',
      getValue: (d) => `${Math.round(d.current.temperature)}°`,
      getSub: (d) => `Feels ${Math.round(d.current.feelsLike)}°`,
      detail: (d) => (
        <div className="space-y-3">
          <DetailRow label="Temperature" value={`${d.current.temperature.toFixed(1)}°C`} />
          <DetailRow label="Feels Like" value={`${d.current.feelsLike.toFixed(1)}°C`} />
          <DetailRow label="Dew Point" value={`${d.current.dewPoint2m.toFixed(1)}°C`} />
          <DetailRow label="Today High" value={`${d.daily.temperature2mMax[0].toFixed(1)}°C`} />
          <DetailRow label="Today Low" value={`${d.daily.temperature2mMin[0].toFixed(1)}°C`} />
          <MiniChart
            values={d.hourly.temperature2m.slice(0, 24)}
            color="#fb923c"
            label="24h Temperature Trend"
          />
        </div>
      ),
    },
    {
      id: 'rainfall',
      icon: CloudRain,
      label: 'Rainfall',
      color: 'from-blue-400/30 to-cyan-500/20',
      glow: 'rgba(56,189,248,0.4)',
      getValue: (d) => `${d.current.precipitation.toFixed(1)} mm`,
      getSub: (d) => `${d.current.precipitationProbability}% chance`,
      effect: 'rain',
      detail: (d) => (
        <div className="space-y-3">
          <DetailRow label="Current Precipitation" value={`${d.current.precipitation.toFixed(1)} mm`} />
          <DetailRow label="Rain" value={`${d.current.rain.toFixed(1)} mm`} />
          <DetailRow label="Showers" value={`${d.current.showers.toFixed(1)} mm`} />
          <DetailRow label="Snowfall" value={`${d.current.snowfall.toFixed(1)} mm`} />
          <DetailRow label="Probability" value={`${d.current.precipitationProbability}%`} />
          <DetailRow label="Today Total" value={`${d.daily.precipitationSum[0].toFixed(1)} mm`} />
          <MiniChart
            values={d.hourly.precipitation.slice(0, 24)}
            color="#38bdf8"
            label="24h Rain Forecast"
          />
        </div>
      ),
    },
    {
      id: 'wind',
      icon: Wind,
      label: 'Wind',
      color: 'from-teal-400/30 to-cyan-500/20',
      glow: 'rgba(45,212,191,0.4)',
      getValue: (d) => `${Math.round(d.current.windSpeed)} km/h`,
      getSub: (d) => windDirectionName(d.current.windDirection),
      effect: 'wind',
      detail: (d) => (
        <div className="space-y-3">
          <DetailRow label="Wind Speed" value={`${d.current.windSpeed.toFixed(1)} km/h`} />
          <DetailRow label="Direction" value={`${windDirectionName(d.current.windDirection)} (${d.current.windDirection}°)`} />
          <DetailRow label="Gusts" value={`${d.current.windGusts.toFixed(1)} km/h`} />
          <DetailRow label="Wind at 80m" value={`${d.current.windSpeed80m.toFixed(1)} km/h`} />
          <DetailRow label="Wind at 120m" value={`${d.current.windSpeed120m.toFixed(1)} km/h`} />
          <DetailRow label="Today Max Gust" value={`${d.daily.windGusts10mMax[0].toFixed(1)} km/h`} />
          <MiniChart
            values={d.hourly.windSpeed10m.slice(0, 24)}
            color="#2dd4bf"
            label="24h Wind Speed"
          />
        </div>
      ),
    },
    {
      id: 'humidity',
      icon: Droplets,
      label: 'Humidity',
      color: 'from-sky-400/30 to-blue-500/20',
      glow: 'rgba(125,211,252,0.4)',
      getValue: (d) => `${d.current.humidity}%`,
      getSub: (d) => humidityLabel(d.current.humidity),
      detail: (d) => (
        <div className="space-y-3">
          <DetailRow label="Relative Humidity" value={`${d.current.humidity}%`} />
          <DetailRow label="Dew Point" value={`${d.current.dewPoint2m.toFixed(1)}°C`} />
          <DetailRow label="Evapotranspiration" value={`${d.current.evapotranspiration.toFixed(2)} mm`} />
          <DetailRow label="Cloud Cover" value={`${d.current.cloudCover}%`} />
          <div className="mt-2">
            <div className="flex items-center justify-between text-xs text-white/50 mb-1">
              <span>0%</span>
              <span>100%</span>
            </div>
            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-400 to-blue-500 transition-all duration-500"
                style={{ width: `${d.current.humidity}%` }}
              />
            </div>
          </div>
        </div>
      ),
    },
    {
      id: 'uv',
      icon: Sun,
      label: 'UV Index',
      color: 'from-yellow-400/30 to-orange-500/20',
      glow: 'rgba(250,204,21,0.4)',
      getValue: (d) => `${d.current.uvIndex.toFixed(1)}`,
      getSub: (d) => uvIndexLevel(d.current.uvIndex).label,
      effect: 'uv',
      detail: (d) => {
        const uv = uvIndexLevel(d.current.uvIndex);
        return (
          <div className="space-y-3">
            <DetailRow label="UV Index" value={d.current.uvIndex.toFixed(1)} />
            <DetailRow label="Level" value={uv.label} />
            <DetailRow label="UV Clear Sky" value={d.current.uvIndexClearSky.toFixed(1)} />
            <DetailRow label="Today Max UV" value={d.daily.uvIndexMax[0].toFixed(1)} />
            <div className="mt-2">
              <div className="flex items-center justify-between text-xs text-white/50 mb-1">
                <span>Low</span>
                <span style={{ color: uv.color }}>{uv.label}</span>
                <span>Extreme</span>
              </div>
              <div className="h-2 rounded-full bg-gradient-to-r from-green-400 via-yellow-400 via-orange-400 to-red-500 overflow-hidden relative">
                <div
                  className="absolute top-0 bottom-0 w-1 bg-white rounded-full shadow-lg"
                  style={{ left: `${Math.min((d.current.uvIndex / 11) * 100, 100)}%` }}
                />
              </div>
            </div>
          </div>
        );
      },
    },
    {
      id: 'airquality',
      icon: Waves,
      label: 'Air Quality',
      color: 'from-emerald-400/30 to-green-500/20',
      glow: 'rgba(52,211,153,0.4)',
      getValue: (d) => d.airQuality ? `${Math.round(d.airQuality.europeanAqi)}` : 'N/A',
      getSub: (d) => d.airQuality ? aqiLevel(d.airQuality.europeanAqi).label : 'No data',
      detail: (d) => d.airQuality ? (
        <div className="space-y-3">
          <DetailRow label="EU AQI" value={`${d.airQuality.europeanAqi.toFixed(0)}`} />
          <DetailRow label="US AQI" value={`${d.airQuality.usAqi.toFixed(0)}`} />
          <DetailRow label="PM2.5" value={`${d.airQuality.pm2_5.toFixed(1)} μg/m³`} />
          <DetailRow label="PM10" value={`${d.airQuality.pm10.toFixed(1)} μg/m³`} />
          <DetailRow label="Ozone" value={`${d.airQuality.ozone.toFixed(1)} μg/m³`} />
          <DetailRow label="NO₂" value={`${d.airQuality.nitrogenDioxide.toFixed(1)} μg/m³`} />
          <DetailRow label="CO" value={`${d.airQuality.carbonMonoxide.toFixed(1)} μg/m³`} />
          <DetailRow label="SO₂" value={`${d.airQuality.sulphurDioxide.toFixed(1)} μg/m³`} />
          <DetailRow label="Dust" value={`${d.airQuality.dust.toFixed(1)} μg/m³`} />
        </div>
      ) : <p className="text-white/50 text-sm">Air quality data not available for this location.</p>,
    },
    {
      id: 'clouds',
      icon: Cloud,
      label: 'Clouds',
      color: 'from-slate-400/30 to-gray-500/20',
      glow: 'rgba(148,163,184,0.4)',
      getValue: (d) => `${d.current.cloudCover}%`,
      getSub: (d) => cloudLabel(d.current.cloudCover),
      detail: (d) => (
        <div className="space-y-3">
          <DetailRow label="Cloud Cover" value={`${d.current.cloudCover}%`} />
          <DetailRow label="Low Clouds" value={`${d.current.cloudCoverLow}%`} />
          <DetailRow label="Mid Clouds" value={`${d.current.cloudCoverMid}%`} />
          <DetailRow label="High Clouds" value={`${d.current.cloudCoverHigh}%`} />
          <DetailRow label="Cloud Base" value={d.current.cloudBase ? `${d.current.cloudBase.toFixed(0)} m` : 'N/A'} />
          <div className="mt-2">
            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-slate-300 to-slate-500 transition-all duration-500"
                style={{ width: `${d.current.cloudCover}%` }}
              />
            </div>
          </div>
        </div>
      ),
    },
    {
      id: 'sun',
      icon: Sunrise,
      label: 'Sun',
      color: 'from-amber-400/30 to-orange-500/20',
      glow: 'rgba(251,191,36,0.4)',
      getValue: (d) => formatTime(d.daily.sunrise[0], d.timezone),
      getSub: (d) => `Sets ${formatTime(d.daily.sunset[0], d.timezone)}`,
      detail: (d) => (
        <div className="space-y-3">
          <DetailRow label="Sunrise" value={formatTime(d.daily.sunrise[0], d.timezone)} icon={Sunrise} />
          <DetailRow label="Sunset" value={formatTime(d.daily.sunset[0], d.timezone)} icon={Sunset} />
          <DetailRow label="Daylight" value={`${(d.daily.daylightDuration[0] / 3600).toFixed(1)} hours`} />
          <DetailRow label="Sunshine" value={`${(d.current.sunshineDuration / 60).toFixed(0)} min`} />
          <DetailRow label="UV Max" value={d.daily.uvIndexMax[0].toFixed(1)} />
          <div className="mt-3 flex items-center justify-center gap-3 py-2">
            <Sunrise className="w-5 h-5 text-orange-300" />
            <div className="flex-1 h-1 rounded-full bg-gradient-to-r from-orange-400 via-yellow-300 to-indigo-400" />
            <Sunset className="w-5 h-5 text-indigo-300" />
          </div>
        </div>
      ),
    },
    {
      id: 'risk',
      icon: AlertTriangle,
      label: 'Weather Risk',
      color: hasAlerts ? 'from-red-400/30 to-orange-500/20' : 'from-green-400/30 to-emerald-500/20',
      glow: hasAlerts ? 'rgba(248,113,113,0.4)' : 'rgba(74,222,128,0.4)',
      getValue: () => `${alerts.length}`,
      getSub: () => hasAlerts ? `${alerts.length} alert${alerts.length > 1 ? 's' : ''}` : 'All clear',
      detail: () => (
        <div className="space-y-2">
          {alerts.length === 0 ? (
            <div className="text-center py-4">
              <p className="text-green-300 font-medium">No Active Alerts</p>
              <p className="text-white/40 text-sm mt-1">Weather conditions are safe for this area.</p>
            </div>
          ) : (
            alerts.map((a) => (
              <div key={a.id} className={`rounded-xl border p-3 ${
                a.severity === 'extreme' ? 'border-red-500/50 bg-red-500/10' :
                a.severity === 'high' ? 'border-orange-500/50 bg-orange-500/10' :
                a.severity === 'moderate' ? 'border-yellow-500/50 bg-yellow-500/10' :
                'border-blue-500/50 bg-blue-500/10'
              }`}>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs uppercase tracking-wide font-bold opacity-80">{a.severity}</span>
                </div>
                <p className="text-white font-medium text-sm">{a.title}</p>
                <p className="text-white/60 text-xs mt-1">{a.description}</p>
                <p className="text-white/40 text-xs mt-1">{a.time}</p>
              </div>
            ))
          )}
        </div>
      ),
    },
    {
      id: 'location',
      icon: MapPin,
      label: 'Location',
      color: 'from-cyan-400/30 to-blue-500/20',
      glow: 'rgba(34,211,238,0.4)',
      getValue: (d) => d.location.name,
      getSub: (d) => {
        const lt = getLocalTime(d.utcOffsetSeconds);
        return lt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
      },
      detail: (d) => (
        <div className="space-y-3">
          <DetailRow label="Location" value={d.location.name} />
          {d.location.admin1 && <DetailRow label="State" value={d.location.admin1} />}
          {d.location.country && <DetailRow label="Country" value={d.location.country} />}
          <DetailRow label="Latitude" value={d.location.latitude.toFixed(4)} />
          <DetailRow label="Longitude" value={d.location.longitude.toFixed(4)} />
          <DetailRow label="Timezone" value={d.timezone} />
          <DetailRow label="Local Time" value={getLocalTime(d.utcOffsetSeconds).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })} />
          <DetailRow label="UTC Offset" value={`${d.utcOffsetSeconds / 3600}h`} />
        </div>
      ),
    },
  ];

  // Initialize bubble positions
  useEffect(() => {
    setBubbleStates((prev) => {
      const next: Record<string, BubbleState> = {};
      const activeConfigs = configs.filter((c) => !closedBubbles.has(c.id));
      const cols = isMobile ? 3 : 5;
      const rows = Math.ceil(activeConfigs.length / cols);
      const gapX = isMobile ? 8 : 16;
      const gapY = isMobile ? 8 : 16;
      const startX = isMobile ? 8 : 24;
      const startY = 8;

      activeConfigs.forEach((cfg, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = startX + col * (BUBBLE_SIZE + gapX);
        const y = startY + row * (BUBBLE_SIZE + gapY);

        if (prev[cfg.id]) {
          next[cfg.id] = prev[cfg.id];
        } else {
          next[cfg.id] = {
            pos: { x, y },
            expanded: false,
            minimized: false,
            dragging: false,
          };
        }
      });
      return next;
    });
  }, [isMobile, closedBubbles]);

  // Dragging
  const dragRef = useRef<{ id: string; offsetX: number; offsetY: number } | null>(null);

  const handlePointerDown = useCallback((e: React.PointerEvent, id: string) => {
    e.stopPropagation();
    const bubble = bubbleStates[id];
    if (!bubble || bubble.expanded) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragRef.current = {
      id,
      offsetX: e.clientX - rect.left - bubble.pos.x,
      offsetY: e.clientY - rect.top - bubble.pos.y,
    };
    setBubbleStates((prev) => ({
      ...prev,
      [id]: { ...prev[id], dragging: true },
    }));
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }, [bubbleStates]);

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!dragRef.current) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left - dragRef.current.offsetX;
    const y = e.clientY - rect.top - dragRef.current.offsetY;
    const clampedX = Math.max(0, Math.min(x, rect.width - BUBBLE_SIZE));
    const clampedY = Math.max(0, Math.min(y, rect.height - BUBBLE_SIZE));
    setBubbleStates((prev) => ({
      ...prev,
      [dragRef.current!.id]: { ...prev[dragRef.current!.id], pos: { x: clampedX, y: clampedY } },
    }));
  }, []);

  const handlePointerUp = useCallback((e: React.PointerEvent) => {
    if (!dragRef.current) return;
    const id = dragRef.current.id;
    dragRef.current = null;
    setBubbleStates((prev) => ({
      ...prev,
      [id]: { ...prev[id], dragging: false },
    }));
    try { (e.target as HTMLElement).releasePointerCapture(e.pointerId); } catch { /* noop */ }
  }, []);

  const toggleExpand = useCallback((id: string) => {
    setBubbleStates((prev) => ({
      ...prev,
      [id]: { ...prev[id], expanded: !prev[id].expanded, minimized: false },
    }));
  }, []);

  const toggleMinimize = useCallback((id: string) => {
    setBubbleStates((prev) => ({
      ...prev,
      [id]: { ...prev[id], minimized: !prev[id].minimized, expanded: false },
    }));
  }, []);

  const closeBubble = useCallback((id: string) => {
    setClosedBubbles((prev) => new Set(prev).add(id));
  }, []);

  const restoreAll = useCallback(() => {
    setClosedBubbles(new Set());
  }, []);

  const activeConfigs = configs.filter((c) => !closedBubbles.has(c.id));

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 z-20 overflow-hidden"
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      {activeConfigs.map((cfg, i) => {
        const state = bubbleStates[cfg.id];
        if (!state) return null;
        const Icon = cfg.icon;
        const floatClass = i % 2 === 0 ? 'animate-bubble-float' : 'animate-bubble-float-alt';

        if (state.expanded) {
          return (
            <ExpandedCard
              key={cfg.id}
              config={cfg}
              data={data}
              pos={state.pos}
              onClose={() => toggleExpand(cfg.id)}
              onMinimize={() => toggleMinimize(cfg.id)}
              containerSize={containerSize}
            />
          );
        }

        return (
          <div
            key={cfg.id}
            className={`absolute select-none ${state.dragging ? 'cursor-grabbing z-30' : 'cursor-grab z-20'} ${!state.dragging ? floatClass : ''}`}
            style={{
              left: state.pos.x,
              top: state.pos.y,
              width: BUBBLE_SIZE,
              touchAction: 'none',
              animationDelay: `${i * 0.3}s`,
            }}
            onPointerDown={(e) => handlePointerDown(e, cfg.id)}
            onPointerUp={handlePointerUp}
            onClick={(e) => {
              if (!state.dragging) {
                e.stopPropagation();
                toggleExpand(cfg.id);
              }
            }}
          >
            <div
              className={`relative rounded-full bg-gradient-to-br ${cfg.color} backdrop-blur-xl border border-white/20 animate-bubble-glow overflow-hidden`}
              style={{ '--bubble-glow': cfg.glow } as React.CSSProperties}
            >
              {/* Shimmer overlay */}
              <div className="absolute inset-0 rounded-full animate-bubble-shimmer pointer-events-none" />

              {/* Weather effect overlay */}
              {cfg.effect === 'rain' && data.current.precipitation > 0 && (
                <div className="absolute inset-0 rounded-full overflow-hidden pointer-events-none">
                  {Array.from({ length: 6 }).map((_, j) => (
                    <div
                      key={j}
                      className="absolute w-0.5 h-3 bg-blue-200/60 rounded-full animate-bubble-raindrop"
                      style={{ left: `${15 + j * 14}%`, animationDelay: `${j * 0.2}s` }}
                    />
                  ))}
                </div>
              )}
              {cfg.effect === 'wind' && data.current.windSpeed > 20 && (
                <div className="absolute inset-0 rounded-full overflow-hidden pointer-events-none animate-bubble-sway">
                  {Array.from({ length: 3 }).map((_, j) => (
                    <div
                      key={j}
                      className="absolute h-0.5 w-8 bg-teal-200/30 rounded-full"
                      style={{ top: `${30 + j * 20}%`, left: '10%' }}
                    />
                  ))}
                </div>
              )}
              {cfg.effect === 'uv' && data.current.uvIndex > 5 && (
                <div className="absolute inset-0 rounded-full overflow-hidden pointer-events-none">
                  <div className="absolute inset-0 bg-yellow-300/10 animate-pulse-slow" />
                </div>
              )}

              {/* Content */}
              <div className="relative flex flex-col items-center justify-center p-2 h-full">
                <Icon className="w-4 h-4 text-white/80 mb-0.5" strokeWidth={1.5} />
                <div className="text-white font-bold text-xs tabular-nums leading-tight text-center px-0.5 truncate max-w-full">
                  {cfg.getValue(data)}
                </div>
                {cfg.getSub && !state.minimized && (
                  <div className="text-white/50 text-[8px] leading-tight mt-0.5 truncate max-w-full text-center px-0.5">
                    {cfg.getSub(data)}
                  </div>
                )}
              </div>

              {/* Close button on hover */}
              <button
                onClick={(e) => { e.stopPropagation(); closeBubble(cfg.id); }}
                className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-500/80 text-white flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity z-10"
                onPointerDown={(e) => e.stopPropagation()}
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          </div>
        );
      })}

      {/* Restore button when bubbles are closed */}
      {closedBubbles.size > 0 && (
        <button
          onClick={restoreAll}
          className="absolute bottom-2 right-2 px-3 py-1.5 rounded-xl bg-white/10 backdrop-blur-md border border-white/20 text-white/70 text-xs hover:bg-white/20 transition-all z-30"
        >
          Restore {closedBubbles.size} bubble{closedBubbles.size > 1 ? 's' : ''}
        </button>
      )}
    </div>
  );
}

function ExpandedCard({
  config,
  data,
  pos,
  onClose,
  onMinimize,
  containerSize,
}: {
  config: BubbleConfig;
  data: WeatherData;
  pos: { x: number; y: number };
  onClose: () => void;
  onMinimize: () => void;
  containerSize: { w: number; h: number };
}) {
  const Icon = config.icon;
  const cardWidth = 300;
  const cardHeight = 420;

  // Clamp position so card stays in container
  const clampedX = Math.max(4, Math.min(pos.x, containerSize.w - cardWidth - 4));
  const clampedY = Math.max(4, Math.min(pos.y, containerSize.h - cardHeight - 4));

  return (
    <div
      className="absolute z-40 animate-bubble-expand"
      style={{ left: clampedX, top: clampedY, width: cardWidth }}
    >
      <div className="rounded-3xl bg-slate-900/70 backdrop-blur-2xl border border-white/20 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className={`px-5 py-3 bg-gradient-to-r ${config.color} flex items-center justify-between border-b border-white/10`}>
          <div className="flex items-center gap-2">
            <Icon className="w-5 h-5 text-white/90" strokeWidth={1.5} />
            <h4 className="text-white font-semibold text-sm">{config.label}</h4>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={onMinimize}
              className="p-1.5 rounded-lg hover:bg-white/10 text-white/60 hover:text-white transition-all"
              title="Minimize"
            >
              <Minimize2 className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 text-white/60 hover:text-white transition-all"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-5 max-h-[350px] overflow-y-auto scrollbar-thin">
          {config.detail(data)}
        </div>
      </div>
    </div>
  );
}

function DetailRow({ label, value, icon: Icon }: { label: string; value: string; icon?: LucideIcon }) {
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-white/5 last:border-0">
      <span className="text-white/50 text-sm flex items-center gap-1.5">
        {Icon && <Icon className="w-3.5 h-3.5" />}
        {label}
      </span>
      <span className="text-white font-medium text-sm tabular-nums">{value}</span>
    </div>
  );
}

function MiniChart({ values, color, label }: { values: number[]; color: string; label: string }) {
  if (!values || values.length === 0) return null;
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const range = max - min || 1;
  const height = 60;
  const width = 260;
  const step = width / (values.length - 1);

  const linePath = values.map((v, i) => {
    const x = i * step;
    const y = height - ((v - min) / range) * height;
    return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join(' ');

  const areaPath = `${linePath} L ${width} ${height} L 0 ${height} Z`;

  return (
    <div className="mt-2">
      <p className="text-white/40 text-xs mb-1">{label}</p>
      <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
        <path d={areaPath} fill={color} opacity="0.15" />
        <path d={linePath} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
    </div>
  );
}
