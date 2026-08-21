import { useState, useMemo } from 'react';
import { TrendingUp, CloudRain, Wind, LineChart } from 'lucide-react';
import type { WeatherData } from '@/types/weather';

interface Props {
  data: WeatherData;
}

type ChartType = 'temperature' | 'rain' | 'wind';

export default WeatherCharts;

function WeatherCharts({ data }: Props) {
  const [chartType, setChartType] = useState<ChartType>('temperature');
  const { hourly, timezone } = data;

  const now = new Date(data.current.time).getTime();
  const startIdx = hourly.time.findIndex((t) => new Date(t).getTime() >= now);
  const hourlyStart = startIdx >= 0 ? startIdx : 0;

  const chartData = useMemo(() => {
    const points = 24;
    const indices = Array.from({ length: points }, (_, i) => hourlyStart + i).filter((i) => i < hourly.time.length);

    if (chartType === 'temperature') {
      return indices.map((i) => ({
        label: new Date(hourly.time[i]).toLocaleTimeString('en-IN', { hour: '2-digit', hour12: true, timeZone: timezone }),
        value: hourly.temperature2m[i],
        secondary: hourly.apparentTemperature[i],
      }));
    }
    if (chartType === 'rain') {
      return indices.map((i) => ({
        label: new Date(hourly.time[i]).toLocaleTimeString('en-IN', { hour: '2-digit', hour12: true, timeZone: timezone }),
        value: hourly.precipitation[i] || 0,
        secondary: hourly.precipitationProbability[i] || 0,
      }));
    }
    return indices.map((i) => ({
      label: new Date(hourly.time[i]).toLocaleTimeString('en-IN', { hour: '2-digit', hour12: true, timeZone: timezone }),
      value: hourly.windSpeed10m[i],
      secondary: hourly.windGusts10m[i],
    }));
  }, [chartType, hourly, hourlyStart, timezone]);

  const config = {
    temperature: { title: 'Temperature Trend', icon: <TrendingUp className="w-5 h-5" />, color: '#fb923c', secondaryColor: '#fbbf24', label: 'Temp', secondaryLabel: 'Feels Like', unit: '°C' },
    rain: { title: 'Rainfall & Precipitation', icon: <CloudRain className="w-5 h-5" />, color: '#38bdf8', secondaryColor: '#818cf8', label: 'Rain (mm)', secondaryLabel: 'Probability %', unit: 'mm' },
    wind: { title: 'Wind Speed & Gusts', icon: <Wind className="w-5 h-5" />, color: '#22d3ee', secondaryColor: '#67e8f9', label: 'Wind', secondaryLabel: 'Gusts', unit: 'km/h' },
  }[chartType];

  const maxVal = Math.max(...chartData.map((d) => d.value), 1);
  const maxSec = Math.max(...chartData.map((d) => d.secondary), 1);
  const chartHeight = 160;

  return (
    <div className="rounded-3xl bg-slate-900/40 backdrop-blur-2xl border border-white/15 shadow-2xl overflow-hidden">
      <div className="px-6 py-4 flex items-center justify-between bg-gradient-to-r from-blue-500/10 to-cyan-500/10">
        <div className="flex items-center gap-3">
          <LineChart className="w-5 h-5 text-cyan-300" />
          <h3 className="text-white font-semibold">{config.title}</h3>
        </div>
        <div className="flex gap-1 p-1 rounded-xl bg-white/5">
          {(['temperature', 'rain', 'wind'] as ChartType[]).map((t) => {
            const icons = {
              temperature: <TrendingUp className="w-4 h-4" />,
              rain: <CloudRain className="w-4 h-4" />,
              wind: <Wind className="w-4 h-4" />,
            };
            return (
              <button
                key={t}
                onClick={() => setChartType(t)}
                className={`p-2 rounded-lg transition-all ${chartType === t ? 'bg-cyan-500/30 text-cyan-200' : 'text-white/50 hover:text-white/80'}`}
                title={config.title}
              >
                {icons[t]}
              </button>
            );
          })}
        </div>
      </div>

      <div className="p-6">
        {/* Legend */}
        <div className="flex items-center gap-4 mb-4 text-sm">
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: config.color }} />
            <span className="text-white/70">{config.label}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: config.secondaryColor }} />
            <span className="text-white/70">{config.secondaryLabel}</span>
          </div>
        </div>

        {/* SVG Chart */}
        <div className="relative">
          <svg width="100%" height={chartHeight + 40} viewBox={`0 0 800 ${chartHeight + 40}`} preserveAspectRatio="none" className="overflow-visible">
            {/* Grid lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((pct) => (
              <line
                key={pct}
                x1="0"
                y1={chartHeight * pct}
                x2="800"
                y2={chartHeight * pct}
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="1"
              />
            ))}

            {/* Area fill for primary */}
            <path
              d={buildAreaPath(chartData.map((d) => d.value), maxVal, chartHeight, 800)}
              fill={config.color}
              opacity="0.15"
            />

            {/* Primary line */}
            <path
              d={buildLinePath(chartData.map((d) => d.value), maxVal, chartHeight, 800)}
              fill="none"
              stroke={config.color}
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />

            {/* Secondary line (dashed) */}
            <path
              d={buildLinePath(chartData.map((d) => d.secondary), maxSec, chartHeight, 800)}
              fill="none"
              stroke={config.secondaryColor}
              strokeWidth="1.5"
              strokeDasharray="4 4"
              strokeLinejoin="round"
              strokeLinecap="round"
              opacity="0.7"
            />

            {/* Data points */}
            {chartData.map((d, i) => {
              const x = (i / (chartData.length - 1)) * 800;
              const y = chartHeight - (d.value / maxVal) * chartHeight;
              return (
                <g key={i}>
                  <circle cx={x} cy={y} r="3" fill={config.color} className="hover:r-5 transition-all" />
                  <text x={x} y={y - 8} textAnchor="middle" fill="rgba(255,255,255,0.6)" fontSize="10" className="hidden sm:block">
                    {chartType === 'rain' ? d.value.toFixed(1) : Math.round(d.value)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* X-axis labels */}
        <div className="flex justify-between mt-2 px-1">
          {chartData.filter((_, i) => i % 3 === 0).map((d, i) => (
            <span key={i} className="text-white/40 text-[10px]">{d.label}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

function buildLinePath(values: number[], max: number, height: number, width: number): string {
  if (values.length === 0) return '';
  const step = width / (values.length - 1);
  return values
    .map((v, i) => {
      const x = i * step;
      const y = height - (v / max) * height;
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
}

function buildAreaPath(values: number[], max: number, height: number, width: number): string {
  if (values.length === 0) return '';
  const step = width / (values.length - 1);
  const line = values
    .map((v, i) => {
      const x = i * step;
      const y = height - (v / max) * height;
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
  return `${line} L ${width} ${height} L 0 ${height} Z`;
}
