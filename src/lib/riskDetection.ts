import type { WeatherData, WeatherAlert } from '@/types/weather';
import { getWeatherInfo } from '@/lib/weatherCodes';

export function detectAlerts(data: WeatherData): WeatherAlert[] {
  const alerts: WeatherAlert[] = [];
  const { current, hourly, daily, airQuality } = data;
  const now = new Date(current.time).getTime();

  // Find next 24h hourly data
  const hourlyIdx = hourly.time.findIndex((t) => new Date(t).getTime() >= now);
  const next24h = hourlyIdx >= 0 ? hourlyIdx : 0;

  // Heavy rain - check current + next hours
  const next6hRain = hourly.precipitation.slice(next24h, next24h + 6).reduce((a, b) => a + (b || 0), 0);
  const maxRainRate = Math.max(...hourly.rain.slice(next24h, next24h + 12).map((v) => v || 0));
  if (maxRainRate >= 5 || next6hRain >= 15) {
    alerts.push({
      id: 'heavy-rain',
      type: 'heavy-rain',
      severity: maxRainRate >= 10 ? 'extreme' : next6hRain >= 25 ? 'high' : 'moderate',
      title: 'Heavy Rain Alert',
      description: `${maxRainRate.toFixed(1)} mm/h expected. Total ${next6hRain.toFixed(1)} mm in next 6 hours. Risk of waterlogging in low-lying areas.`,
      time: 'Next 6-12 hours',
      icon: 'cloud-rain-heavy',
    });
  }

  // Thunderstorm - check CAPE and weather codes
  const maxCape = Math.max(...hourly.cape.slice(next24h, next24h + 24).map((v) => v || 0));
  const hasThunderstormCode = hourly.weatherCode.slice(next24h, next24h + 24).some((c) => c >= 95);
  if (hasThunderstormCode || maxCape >= 1000) {
    alerts.push({
      id: 'thunderstorm',
      type: 'thunderstorm',
      severity: maxCape >= 2000 ? 'extreme' : maxCape >= 1500 ? 'high' : 'moderate',
      title: 'Thunderstorm Warning',
      description: hasThunderstormCode
        ? 'Thunderstorms expected with lightning and possible hail. Stay indoors and avoid open areas.'
        : `Atmospheric instability detected (CAPE ${maxCape.toFixed(0)} J/kg). Thunderstorm development possible.`,
      time: 'Next 24 hours',
      icon: 'cloud-lightning',
    });
  }

  // Strong wind
  const maxWind = Math.max(...hourly.windSpeed10m.slice(next24h, next24h + 24).map((v) => v || 0));
  const maxGust = Math.max(...hourly.windGusts10m.slice(next24h, next24h + 24).map((v) => v || 0));
  if (maxWind >= 40 || maxGust >= 60) {
    alerts.push({
      id: 'strong-wind',
      type: 'strong-wind',
      severity: maxGust >= 90 ? 'extreme' : maxGust >= 70 ? 'high' : 'moderate',
      title: 'Strong Wind Advisory',
      description: `Winds up to ${maxWind.toFixed(0)} km/h with gusts of ${maxGust.toFixed(0)} km/h expected. Secure loose objects and avoid outdoor activities.`,
      time: 'Next 24 hours',
      icon: 'wind',
    });
  }

  // Heat conditions
  const maxTemp = Math.max(...hourly.temperature2m.slice(next24h, next24h + 24).map((v) => v || 0));
  const maxFeels = Math.max(...hourly.apparentTemperature.slice(next24h, next24h + 24).map((v) => v || 0));
  if (maxFeels >= 42 || maxTemp >= 40) {
    alerts.push({
      id: 'heat',
      type: 'heat',
      severity: maxFeels >= 47 ? 'extreme' : maxFeels >= 44 ? 'high' : 'moderate',
      title: 'Heat Wave Warning',
      description: `Temperatures up to ${maxTemp.toFixed(0)}°C (feels like ${maxFeels.toFixed(0)}°C). Stay hydrated, avoid direct sun exposure, and check on vulnerable people.`,
      time: 'Next 24 hours',
      icon: 'thermometer-sun',
    });
  }

  // Cold conditions
  const minTemp = Math.min(...hourly.temperature2m.slice(next24h, next24h + 24).map((v) => v || 0));
  const minFeels = Math.min(...hourly.apparentTemperature.slice(next24h, next24h + 24).map((v) => v || 0));
  if (minFeels <= 4 || minTemp <= 2) {
    alerts.push({
      id: 'cold',
      type: 'cold',
      severity: minFeels <= -5 ? 'extreme' : minFeels <= 0 ? 'high' : 'moderate',
      title: 'Cold Wave Advisory',
      description: `Temperatures dropping to ${minTemp.toFixed(0)}°C (feels like ${minFeels.toFixed(0)}°C). Wear warm layers and protect plants and pipes.`,
      time: 'Next 24 hours',
      icon: 'thermometer-snowflake',
    });
  }

  // Poor visibility
  const minVis = Math.min(...hourly.visibility.slice(next24h, next24h + 24).map((v) => v || 10000));
  if (minVis < 2000) {
    alerts.push({
      id: 'poor-visibility',
      type: 'poor-visibility',
      severity: minVis < 500 ? 'high' : 'moderate',
      title: 'Poor Visibility Alert',
      description: `Visibility may drop to ${minVis.toFixed(0)} m. Drive carefully, use fog lights, and maintain safe distance.`,
      time: 'Next 24 hours',
      icon: 'eye-off',
    });
  }

  // High UV
  const maxUv = Math.max(...hourly.uvIndex.slice(next24h, next24h + 24).map((v) => v || 0));
  if (maxUv >= 8) {
    alerts.push({
      id: 'high-uv',
      type: 'high-uv',
      severity: maxUv >= 11 ? 'extreme' : 'high',
      title: 'High UV Index Warning',
      description: `UV index reaching ${maxUv.toFixed(0)}. Use SPF 30+ sunscreen, wear protective clothing, and avoid midday sun.`,
      time: 'Daytime hours',
      icon: 'sun',
    });
  }

  // Poor air quality
  if (airQuality) {
    if (airQuality.europeanAqi >= 80) {
      alerts.push({
        id: 'poor-air',
        type: 'poor-air',
        severity: airQuality.europeanAqi >= 100 ? 'extreme' : 'high',
        title: 'Poor Air Quality Alert',
        description: `Air Quality Index: ${airQuality.europeanAqi.toFixed(0)} (PM2.5: ${airQuality.pm2_5.toFixed(0)} μg/m³). Sensitive groups should limit outdoor activity.`,
        time: 'Current',
        icon: 'wind',
      });
    }
  }

  // Flood risk - heavy rain over multiple days
  const totalRain3d = daily.precipitationSum.slice(0, 3).reduce((a, b) => a + (b || 0), 0);
  if (totalRain3d >= 60) {
    alerts.push({
      id: 'flood',
      type: 'flood',
      severity: totalRain3d >= 120 ? 'extreme' : 'high',
      title: 'Flood Risk Warning',
      description: `${totalRain3d.toFixed(0)} mm rainfall expected over 3 days. Risk of flooding in low-lying and coastal areas. Monitor local advisories.`,
      time: 'Next 3 days',
      icon: 'waves',
    });
  }

  // Fog
  const fogHours = hourly.weatherCode.slice(next24h, next24h + 24).filter((c) => c === 45 || c === 48).length;
  if (fogHours >= 2) {
    alerts.push({
      id: 'fog',
      type: 'fog',
      severity: 'moderate',
      title: 'Fog Advisory',
      description: 'Fog conditions expected. Reduce speed while driving and use low-beam headlights.',
      time: 'Next 24 hours',
      icon: 'cloud-fog',
    });
  }

  // Snow
  const maxSnow = Math.max(...hourly.snowfall.slice(next24h, next24h + 24).map((v) => v || 0));
  if (maxSnow >= 1) {
    alerts.push({
      id: 'snow',
      type: 'snow',
      severity: maxSnow >= 5 ? 'high' : 'moderate',
      title: 'Snowfall Alert',
      description: `Snowfall up to ${maxSnow.toFixed(1)} cm expected. Roads may be slippery. Drive with caution.`,
      time: 'Next 24 hours',
      icon: 'cloud-snow',
    });
  }

  return alerts;
}
