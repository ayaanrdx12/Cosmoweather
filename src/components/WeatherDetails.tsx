import { useState } from 'react';
import { ChevronDown, Thermometer, CloudRain, Wind, Droplets, Cloud, Eye, Gauge, Sun, Moon, Zap, Leaf, Activity, Layers, Snowflake, Waves } from 'lucide-react';
import type { WeatherData } from '@/types/weather';
import { windDirectionName, uvIndexLevel, aqiLevel, visibilityLabel, humidityLabel, pressureLabel, cloudLabel, dewPointLabel, moonPhase } from '@/lib/utils';

interface Props {
  data: WeatherData;
}

interface DetailItem {
  label: string;
  value: string;
  sub?: string;
}

interface Category {
  name: string;
  icon: React.ReactNode;
  color: string;
  items: DetailItem[];
}

export default function WeatherDetails({ data }: Props) {
  const [expanded, setExpanded] = useState(false);
  const { current, daily, hourly, airQuality, timezone } = data;

  const categories: Category[] = [
    {
      name: 'Temperature',
      icon: <Thermometer className="w-5 h-5" />,
      color: 'text-orange-300',
      items: [
        { label: 'Temperature', value: `${current.temperature.toFixed(1)}°C` },
        { label: 'Feels Like', value: `${current.feelsLike.toFixed(1)}°C` },
        { label: 'Dew Point', value: `${current.dewPoint2m.toFixed(1)}°C`, sub: dewPointLabel(current.dewPoint2m) },
        { label: 'Temp at 80m', value: `${current.temperature80m.toFixed(1)}°C` },
        { label: 'Temp at 120m', value: `${current.temperature120m.toFixed(1)}°C` },
        { label: 'Temp at 180m', value: `${current.temperature180m.toFixed(1)}°C` },
        { label: 'Today Max', value: `${daily.temperature2mMax[0].toFixed(1)}°C` },
        { label: 'Today Min', value: `${daily.temperature2mMin[0].toFixed(1)}°C` },
        { label: 'Apparent Max', value: `${daily.apparentTemperatureMax[0].toFixed(1)}°C` },
        { label: 'Apparent Min', value: `${daily.apparentTemperatureMin[0].toFixed(1)}°C` },
      ],
    },
    {
      name: 'Rain & Precipitation',
      icon: <CloudRain className="w-5 h-5" />,
      color: 'text-blue-300',
      items: [
        { label: 'Precipitation', value: `${current.precipitation.toFixed(1)} mm` },
        { label: 'Rain', value: `${current.rain.toFixed(1)} mm` },
        { label: 'Showers', value: `${current.showers.toFixed(1)} mm` },
        { label: 'Snowfall', value: `${current.snowfall.toFixed(1)} mm` },
        { label: 'Precip. Probability', value: `${current.precipitationProbability}%` },
        { label: 'Today Rain Sum', value: `${daily.rainSum[0].toFixed(1)} mm` },
        { label: 'Today Precip. Sum', value: `${daily.precipitationSum[0].toFixed(1)} mm` },
        { label: 'Today Showers', value: `${daily.showersSum[0].toFixed(1)} mm` },
        { label: 'Today Snowfall', value: `${daily.snowfallSum[0].toFixed(1)} mm` },
        { label: 'Precip. Hours', value: `${daily.precipitationHours[0].toFixed(0)} h` },
        { label: 'Max Precip. Prob.', value: `${daily.precipitationProbabilityMax[0]}%` },
      ],
    },
    {
      name: 'Wind',
      icon: <Wind className="w-5 h-5" />,
      color: 'text-cyan-300',
      items: [
        { label: 'Wind Speed (10m)', value: `${current.windSpeed.toFixed(1)} km/h` },
        { label: 'Wind Direction', value: windDirectionName(current.windDirection), sub: `${current.windDirection}°` },
        { label: 'Wind Gusts', value: `${current.windGusts.toFixed(1)} km/h` },
        { label: 'Wind Speed (80m)', value: `${current.windSpeed80m.toFixed(1)} km/h` },
        { label: 'Wind Dir (80m)', value: `${current.windDirection80m}°` },
        { label: 'Wind Speed (120m)', value: `${current.windSpeed120m.toFixed(1)} km/h` },
        { label: 'Wind Dir (120m)', value: `${current.windDirection120m}°` },
        { label: 'Wind Speed (180m)', value: `${current.windSpeed180m.toFixed(1)} km/h` },
        { label: 'Wind Dir (180m)', value: `${current.windDirection180m}°` },
        { label: 'Today Max Wind', value: `${daily.windSpeed10mMax[0].toFixed(1)} km/h` },
        { label: 'Today Max Gusts', value: `${daily.windGusts10mMax[0].toFixed(1)} km/h` },
        { label: 'Dominant Wind Dir', value: windDirectionName(daily.windDirection10mDominant[0]) },
      ],
    },
    {
      name: 'Humidity & Moisture',
      icon: <Droplets className="w-5 h-5" />,
      color: 'text-sky-300',
      items: [
        { label: 'Relative Humidity', value: `${current.humidity}%`, sub: humidityLabel(current.humidity) },
        { label: 'Vapour Pressure', value: 'N/A' },
        { label: 'Evapotranspiration', value: `${current.evapotranspiration.toFixed(2)} mm` },
        { label: 'ET0 FAO Evapotransp.', value: `${daily.et0FaoEvapotranspiration[0].toFixed(2)} mm` },
        { label: 'Soil Temp (0cm)', value: `${hourly.soilTemperature0cm[0]?.toFixed(1) || 'N/A'}°C` },
        { label: 'Soil Temp (6cm)', value: `${hourly.soilTemperature6cm[0]?.toFixed(1) || 'N/A'}°C` },
        { label: 'Soil Moisture (0-1cm)', value: `${hourly.soilMoisture0To1cm[0]?.toFixed(2) || 'N/A'} m³/m³` },
      ],
    },
    {
      name: 'Clouds',
      icon: <Cloud className="w-5 h-5" />,
      color: 'text-slate-300',
      items: [
        { label: 'Cloud Cover', value: `${current.cloudCover}%`, sub: cloudLabel(current.cloudCover) },
        { label: 'Low Clouds', value: `${current.cloudCoverLow}%` },
        { label: 'Mid Clouds', value: `${current.cloudCoverMid}%` },
        { label: 'High Clouds', value: `${current.cloudCoverHigh}%` },
        { label: 'Cloud Base', value: current.cloudBase ? `${current.cloudBase.toFixed(0)} m` : 'N/A' },
        { label: 'Cloud Ceiling', value: 'N/A' },
      ],
    },
    {
      name: 'Visibility',
      icon: <Eye className="w-5 h-5" />,
      color: 'text-blue-200',
      items: [
        { label: 'Visibility', value: current.visibility >= 1000 ? `${(current.visibility / 1000).toFixed(1)} km` : `${current.visibility} m`, sub: visibilityLabel(current.visibility / 1000) },
      ],
    },
    {
      name: 'Pressure',
      icon: <Gauge className="w-5 h-5" />,
      color: 'text-indigo-300',
      items: [
        { label: 'Surface Pressure', value: `${current.surfacePressure.toFixed(1)} hPa`, sub: pressureLabel(current.surfacePressure) },
        { label: 'Pressure MSL', value: `${current.pressureMsl.toFixed(1)} hPa` },
      ],
    },
    {
      name: 'Sun & UV',
      icon: <Sun className="w-5 h-5" />,
      color: 'text-yellow-300',
      items: [
        { label: 'UV Index', value: current.uvIndex.toFixed(1), sub: uvIndexLevel(current.uvIndex).label },
        { label: 'UV Clear Sky', value: current.uvIndexClearSky.toFixed(1) },
        { label: 'UV Index Max', value: daily.uvIndexMax[0].toFixed(1) },
        { label: 'Sunshine Duration', value: `${(current.sunshineDuration / 60).toFixed(0)} min` },
        { label: 'Daylight Duration', value: `${(daily.daylightDuration[0] / 3600).toFixed(1)} h` },
      ],
    },
    {
      name: 'Moon',
      icon: <Moon className="w-5 h-5" />,
      color: 'text-slate-200',
      items: [
        { label: 'Moon Phase', value: moonPhase(new Date(current.time)).name, sub: moonPhase(new Date(current.time)).emoji },
      ],
    },
    {
      name: 'Air Quality',
      icon: <Zap className="w-5 h-5" />,
      color: 'text-emerald-300',
      items: airQuality ? [
        { label: 'EU AQI', value: airQuality.europeanAqi.toFixed(0), sub: aqiLevel(airQuality.europeanAqi).label },
        { label: 'US AQI', value: airQuality.usAqi.toFixed(0) },
        { label: 'PM2.5', value: `${airQuality.pm2_5.toFixed(1)} μg/m³` },
        { label: 'PM10', value: `${airQuality.pm10.toFixed(1)} μg/m³` },
        { label: 'Carbon Monoxide', value: `${airQuality.carbonMonoxide.toFixed(1)} μg/m³` },
        { label: 'Nitrogen Dioxide', value: `${airQuality.nitrogenDioxide.toFixed(1)} μg/m³` },
        { label: 'Sulphur Dioxide', value: `${airQuality.sulphurDioxide.toFixed(1)} μg/m³` },
        { label: 'Ozone', value: `${airQuality.ozone.toFixed(1)} μg/m³` },
        { label: 'Ammonia', value: `${airQuality.ammonia.toFixed(1)} μg/m³` },
        { label: 'Dust', value: `${airQuality.dust.toFixed(1)} μg/m³` },
        { label: 'AQI PM2.5', value: airQuality.europeanAqiPm2_5.toFixed(0) },
        { label: 'AQI PM10', value: airQuality.europeanAqiPm10.toFixed(0) },
        { label: 'AQI NO₂', value: airQuality.europeanAqiNo2.toFixed(0) },
        { label: 'AQI O₃', value: airQuality.europeanAqiO3.toFixed(0) },
        { label: 'AQI SO₂', value: airQuality.europeanAqiSo2.toFixed(0) },
      ] : [{ label: 'Air Quality', value: 'Not available' }],
    },
    {
      name: 'Atmospheric',
      icon: <Activity className="w-5 h-5" />,
      color: 'text-purple-300',
      items: [
        { label: 'CAPE', value: `${hourly.cape[0]?.toFixed(0) || 'N/A'} J/kg`, sub: 'Convective Available Potential Energy' },
        { label: 'Lifted Index', value: hourly.liftedIndex[0]?.toFixed(1) || 'N/A' },
        { label: 'Freeze Level Height', value: 'N/A' },
      ],
    },
    {
      name: 'Climate & Environment',
      icon: <Leaf className="w-5 h-5" />,
      color: 'text-green-300',
      items: [
        { label: 'Timezone', value: timezone },
        { label: 'UTC Offset', value: `${data.utcOffsetSeconds / 3600}h` },
        { label: 'Latitude', value: data.location.latitude.toFixed(4) },
        { label: 'Longitude', value: data.location.longitude.toFixed(4) },
      ],
    },
  ];

  // Count total items
  const totalParams = categories.reduce((sum, c) => sum + c.items.length, 0);

  return (
    <div className="rounded-3xl bg-slate-900/40 backdrop-blur-2xl border border-white/15 shadow-2xl overflow-hidden">
      <div className="px-6 py-4 flex items-center justify-between bg-gradient-to-r from-blue-500/10 to-cyan-500/10">
        <div className="flex items-center gap-3">
          <Layers className="w-5 h-5 text-cyan-300" />
          <div>
            <h3 className="text-white font-semibold">Weather Details</h3>
            <p className="text-white/50 text-xs">{totalParams}+ climate parameters available</p>
          </div>
        </div>
        <button
          onClick={() => setExpanded(!expanded)}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 text-sm font-medium transition-all"
        >
          {expanded ? 'View Less' : 'View More'}
          <ChevronDown className={`w-4 h-4 transition-transform duration-300 ${expanded ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {/* Top 10 - always visible */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-px bg-white/5">
        {categories[0].items.slice(0, 3).map((item) => (
          <DetailCard key={item.label} item={item} icon={<Thermometer className="w-4 h-4 text-orange-300" />} />
        ))}
        {categories[1].items.slice(0, 2).map((item) => (
          <DetailCard key={item.label} item={item} icon={<CloudRain className="w-4 h-4 text-blue-300" />} />
        ))}
        {categories[2].items.slice(0, 2).map((item) => (
          <DetailCard key={item.label} item={item} icon={<Wind className="w-4 h-4 text-cyan-300" />} />
        ))}
        {categories[3].items.slice(0, 1).map((item) => (
          <DetailCard key={item.label} item={item} icon={<Droplets className="w-4 h-4 text-sky-300" />} />
        ))}
        {categories[6].items.slice(0, 1).map((item) => (
          <DetailCard key={item.label} item={item} icon={<Gauge className="w-4 h-4 text-indigo-300" />} />
        ))}
        {categories[7].items.slice(0, 1).map((item) => (
          <DetailCard key={item.label} item={item} icon={<Sun className="w-4 h-4 text-yellow-300" />} />
        ))}
      </div>

      {/* Expanded view - all categories */}
      {expanded && (
        <div className="p-4 space-y-4 animate-fade-in">
          {categories.map((cat) => (
            <div key={cat.name} className="rounded-2xl bg-white/5 overflow-hidden">
              <div className="px-4 py-2.5 flex items-center gap-2 border-b border-white/5">
                <span className={cat.color}>{cat.icon}</span>
                <h4 className="text-white/80 text-sm font-medium">{cat.name}</h4>
                <span className="text-white/30 text-xs ml-auto">{cat.items.length} params</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-px bg-white/5">
                {cat.items.map((item) => (
                  <div key={item.label} className="px-3 py-2.5 bg-slate-900/30">
                    <div className="text-white/40 text-xs">{item.label}</div>
                    <div className="text-white font-medium text-sm tabular-nums">{item.value}</div>
                    {item.sub && <div className="text-white/30 text-[10px] mt-0.5">{item.sub}</div>}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function DetailCard({ item, icon }: { item: DetailItem; icon: React.ReactNode }) {
  return (
    <div className="px-4 py-3 bg-slate-900/30 hover:bg-slate-800/40 transition-colors">
      <div className="flex items-center gap-1.5 mb-1">
        {icon}
        <span className="text-white/50 text-xs">{item.label}</span>
      </div>
      <div className="text-white font-semibold text-base tabular-nums">{item.value}</div>
      {item.sub && <div className="text-white/30 text-[10px] mt-0.5">{item.sub}</div>}
    </div>
  );
}
