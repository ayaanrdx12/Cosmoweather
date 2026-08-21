import { useState } from 'react';
import { Clock, Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import type { WeatherData } from '@/types/weather';
import WeatherIcon from '@/components/WeatherIcon';
import { formatHour, formatShortDate, formatDayName } from '@/lib/utils';
import { getWeatherInfo } from '@/lib/weatherCodes';

interface Props {
  data: WeatherData;
}

export default function ForecastSystem({ data }: Props) {
  const [tab, setTab] = useState<'hourly' | 'daily'>('hourly');
  const [scrollIdx, setScrollIdx] = useState(0);
  const { hourly, daily, timezone } = data;

  const now = new Date(data.current.time).getTime();
  const startIdx = hourly.time.findIndex((t) => new Date(t).getTime() >= now);
  const hourlyStart = startIdx >= 0 ? startIdx : 0;

  const hoursToShow = 24;
  const visibleHours = Array.from({ length: hoursToShow }, (_, i) => hourlyStart + i).filter((i) => i < hourly.time.length);

  const daysToShow = 14;
  const visibleDays = daily.time.slice(0, daysToShow);

  return (
    <div className="rounded-3xl bg-slate-900/40 backdrop-blur-2xl border border-white/15 shadow-2xl overflow-hidden">
      <div className="px-6 py-4 flex items-center justify-between bg-gradient-to-r from-cyan-500/10 to-blue-600/10">
        <div className="flex items-center gap-3">
          {tab === 'hourly' ? <Clock className="w-5 h-5 text-cyan-300" /> : <Calendar className="w-5 h-5 text-cyan-300" />}
          <h3 className="text-white font-semibold">
            {tab === 'hourly' ? 'Hourly Forecast' : '14-Day Forecast'}
          </h3>
        </div>
        <div className="flex gap-1 p-1 rounded-xl bg-white/5">
          <button
            onClick={() => setTab('hourly')}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${tab === 'hourly' ? 'bg-cyan-500/30 text-cyan-200' : 'text-white/50 hover:text-white/80'}`}
          >
            Hourly
          </button>
          <button
            onClick={() => setTab('daily')}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${tab === 'daily' ? 'bg-cyan-500/30 text-cyan-200' : 'text-white/50 hover:text-white/80'}`}
          >
            Daily
          </button>
        </div>
      </div>

      {tab === 'hourly' ? (
        <div className="overflow-x-auto scrollbar-thin">
          <div className="flex gap-2 p-4 min-w-max">
            {visibleHours.map((i) => {
              const info = getWeatherInfo(hourly.weatherCode[i]);
              const isNow = i === hourlyStart;
              return (
                <div
                  key={i}
                  className={`flex-shrink-0 w-20 rounded-2xl p-3 text-center transition-all hover:scale-105 ${
                    isNow ? 'bg-cyan-500/20 border border-cyan-400/40' : 'bg-white/5'
                  }`}
                >
                  <div className="text-white/50 text-xs mb-1">{isNow ? 'Now' : formatHour(hourly.time[i], timezone)}</div>
                  <div className="flex justify-center my-1">
                    <WeatherIcon icon={info.icon} size={28} />
                  </div>
                  <div className="text-white font-semibold text-sm tabular-nums">{Math.round(hourly.temperature2m[i])}°</div>
                  <div className="text-cyan-300/70 text-[10px] mt-1 flex items-center justify-center gap-0.5">
                    {(hourly.precipitationProbability[i] || 0) > 0 && `${hourly.precipitationProbability[i]}%`}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="p-4 space-y-1.5">
          {visibleDays.map((day, i) => {
            const info = getWeatherInfo(daily.weatherCode[i]);
            const maxTemp = daily.temperature2mMax[i];
            const minTemp = daily.temperature2mMin[i];
            const globalMax = Math.max(...visibleDays.map((_, j) => daily.temperature2mMax[j]));
            const globalMin = Math.min(...visibleDays.map((_, j) => daily.temperature2mMin[j]));
            const range = globalMax - globalMin;
            const leftPct = ((minTemp - globalMin) / range) * 100;
            const widthPct = ((maxTemp - minTemp) / range) * 100;
            return (
              <div
                key={day}
                className="flex items-center gap-3 py-2 px-3 rounded-xl hover:bg-white/5 transition-colors"
              >
                <div className="w-16 text-white/70 text-sm font-medium">
                  {i === 0 ? 'Today' : formatDayName(day, timezone)}
                </div>
                <div className="w-16 text-white/40 text-xs">{formatShortDate(day, timezone)}</div>
                <div className="w-8 flex justify-center">
                  <WeatherIcon icon={info.icon} size={28} />
                </div>
                <div className="flex-1 text-white/50 text-xs truncate hidden sm:block">{info.description}</div>
                <div className="flex items-center gap-2 w-32">
                  <span className="text-white/50 text-sm tabular-nums w-8 text-right">{Math.round(minTemp)}°</span>
                  <div className="flex-1 h-1.5 rounded-full bg-white/10 relative">
                    <div
                      className="absolute h-full rounded-full bg-gradient-to-r from-cyan-400 to-orange-400"
                      style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                    />
                  </div>
                  <span className="text-white text-sm font-medium tabular-nums w-8">{Math.round(maxTemp)}°</span>
                </div>
                <div className="w-10 text-right">
                  {(daily.precipitationProbabilityMax[i] || 0) > 0 ? (
                    <span className="text-cyan-300/70 text-xs">{daily.precipitationProbabilityMax[i]}%</span>
                  ) : (
                    <span className="text-white/20 text-xs">-</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
