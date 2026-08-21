import type {
  GeoLocation,
  WeatherData,
  CurrentWeather,
  HourlyForecast,
  DailyForecast,
  AirQuality,
} from '@/types/weather';
import { getWeatherInfo } from '@/lib/weatherCodes';

const GEO_BASE = 'https://geocoding-api.open-meteo.com/v1';
const FORECAST_BASE = 'https://api.open-meteo.com/v1';
const AIR_BASE = 'https://air-quality-api.open-meteo.com/v1';

export async function searchLocations(query: string): Promise<GeoLocation[]> {
  if (!query.trim()) return [];
  const url = `${GEO_BASE}/search?name=${encodeURIComponent(query)}&count=10&language=en&format=json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to search locations');
  const data = await res.json();
  return (data.results || []).map((r: any) => ({
    id: r.id,
    name: r.name,
    latitude: r.latitude,
    longitude: r.longitude,
    country: r.country,
    country_code: r.country_code,
    admin1: r.admin1,
    admin2: r.admin2,
    timezone: r.timezone,
    population: r.population,
  }));
}

export async function reverseGeocode(lat: number, lon: number): Promise<GeoLocation> {
  try {
    const url = `${GEO_BASE}/search?name=&count=1&language=en&format=json&latitude=${lat}&longitude=${lon}`;
    const res = await fetch(url);
    if (res.ok) {
      const data = await res.json();
      if (data.results && data.results.length > 0) {
        const r = data.results[0];
        return {
          id: r.id,
          name: r.name,
          latitude: lat,
          longitude: lon,
          country: r.country || '',
          country_code: r.country_code || '',
          admin1: r.admin1,
          admin2: r.admin2,
          timezone: r.timezone,
        };
      }
    }
  } catch {
    // fall through to default
  }
  return {
    id: Date.now(),
    name: 'My Location',
    latitude: lat,
    longitude: lon,
    country: 'India',
    country_code: 'IN',
    admin1: '',
  };
}

const CURRENT_PARAMS = [
  'temperature_2m',
  'relative_humidity_2m',
  'apparent_temperature',
  'is_day',
  'weather_code',
  'cloud_cover',
  'pressure_msl',
  'surface_pressure',
  'wind_speed_10m',
  'wind_speed_80m',
  'wind_speed_120m',
  'wind_speed_180m',
  'wind_direction_10m',
  'wind_direction_80m',
  'wind_direction_120m',
  'wind_direction_180m',
  'wind_gusts_10m',
  'precipitation',
  'rain',
  'showers',
  'snowfall',
  'visibility',
  'uv_index',
  'uv_index_clear_sky',
  'cloud_cover_low',
  'cloud_cover_mid',
  'cloud_cover_high',
  'temperature_80m',
  'temperature_120m',
  'temperature_180m',
  'dew_point_2m',
  'evapotranspiration',
  'cloud_base',
  'precipitation_probability',
  'sunshine_duration',
].join(',');

const HOURLY_PARAMS = [
  'temperature_2m',
  'apparent_temperature',
  'precipitation_probability',
  'precipitation',
  'rain',
  'weather_code',
  'wind_speed_10m',
  'wind_direction_10m',
  'relative_humidity_2m',
  'uv_index',
  'visibility',
  'cloud_cover',
  'pressure_msl',
  'temperature_80m',
  'wind_speed_80m',
  'wind_gusts_10m',
  'dew_point_2m',
  'snowfall',
  'showers',
  'evapotranspiration',
  'soil_temperature_0cm',
  'soil_temperature_6cm',
  'soil_moisture_0_to_1cm',
  'sunshine_duration',
  'cape',
  'lifted_index',
].join(',');

const DAILY_PARAMS = [
  'weather_code',
  'temperature_2m_max',
  'temperature_2m_min',
  'apparent_temperature_max',
  'apparent_temperature_min',
  'sunrise',
  'sunset',
  'daylight_duration',
  'uv_index_max',
  'precipitation_sum',
  'rain_sum',
  'showers_sum',
  'snowfall_sum',
  'precipitation_hours',
  'precipitation_probability_max',
  'wind_speed_10m_max',
  'wind_gusts_10m_max',
  'wind_direction_10m_dominant',
  'et0_fao_evapotranspiration',
].join(',');

const AIR_PARAMS = [
  'pm10',
  'pm2_5',
  'carbon_monoxide',
  'nitrogen_dioxide',
  'sulphur_dioxide',
  'ozone',
  'ammonia',
  'dust',
  'european_aqi',
  'us_aqi',
  'european_aqi_pm2_5',
  'european_aqi_pm10',
  'european_aqi_no2',
  'european_aqi_o3',
  'european_aqi_so2',
].join(',');

export async function fetchWeather(location: GeoLocation): Promise<WeatherData> {
  const forecastUrl = `${FORECAST_BASE}/forecast?latitude=${location.latitude}&longitude=${location.longitude}` +
    `&current=${CURRENT_PARAMS}` +
    `&hourly=${HOURLY_PARAMS}` +
    `&daily=${DAILY_PARAMS}` +
    `&timezone=auto&forecast_days=14&forecast_hours=168`;

  const airUrl = `${AIR_BASE}/air-quality?latitude=${location.latitude}&longitude=${location.longitude}` +
    `&current=${AIR_PARAMS}&timezone=auto`;

  const [forecastRes, airRes] = await Promise.all([
    fetch(forecastUrl),
    fetch(airUrl).catch(() => null),
  ]);

  if (!forecastRes.ok) throw new Error('Failed to fetch weather data');
  const forecast = await forecastRes.json();

  let airQuality: AirQuality | null = null;
  if (airRes && airRes.ok) {
    const airData = await airRes.json();
    const c = airData.current;
    if (c) {
      airQuality = {
        time: c.time,
        pm10: c.pm10 ?? 0,
        pm2_5: c.pm2_5 ?? 0,
        carbonMonoxide: c.carbon_monoxide ?? 0,
        nitrogenDioxide: c.nitrogen_dioxide ?? 0,
        sulphurDioxide: c.sulphur_dioxide ?? 0,
        ozone: c.ozone ?? 0,
        ammonia: c.ammonia ?? 0,
        dust: c.dust ?? 0,
        europeanAqi: c.european_aqi ?? 0,
        usAqi: c.us_aqi ?? 0,
        europeanAqiPm2_5: c.european_aqi_pm2_5 ?? 0,
        europeanAqiPm10: c.european_aqi_pm10 ?? 0,
        europeanAqiNo2: c.european_aqi_no2 ?? 0,
        europeanAqiO3: c.european_aqi_o3 ?? 0,
        europeanAqiSo2: c.european_aqi_so2 ?? 0,
      };
    }
  }

  const currentData = forecast.current;
  const weatherInfo = getWeatherInfo(currentData.weather_code);

  const current: CurrentWeather = {
    time: currentData.time,
    interval: currentData.interval,
    temperature: currentData.temperature_2m,
    feelsLike: currentData.apparent_temperature,
    humidity: currentData.relative_humidity_2m,
    apparentTemperature: currentData.apparent_temperature,
    isDay: currentData.is_day === 1,
    weatherCode: currentData.weather_code,
    cloudCover: currentData.cloud_cover,
    pressure: currentData.surface_pressure,
    windSpeed: currentData.wind_speed_10m,
    windDirection: currentData.wind_direction_10m,
    windGusts: currentData.wind_gusts_10m,
    precipitation: currentData.precipitation,
    rain: currentData.rain,
    showers: currentData.showers,
    snowfall: currentData.snowfall,
    visibility: currentData.visibility,
    uvIndex: currentData.uv_index,
    uvIndexClearSky: currentData.uv_index_clear_sky,
    windDirection10m: currentData.wind_direction_10m,
    cloudCoverLow: currentData.cloud_cover_low,
    cloudCoverMid: currentData.cloud_cover_mid,
    cloudCoverHigh: currentData.cloud_cover_high,
    temperature80m: currentData.temperature_80m,
    temperature120m: currentData.temperature_120m,
    temperature180m: currentData.temperature_180m,
    dewPoint2m: currentData.dew_point_2m,
    evapotranspiration: currentData.evapotranspiration,
    vapourPressure: 0,
    surfacePressure: currentData.surface_pressure,
    cloudBase: currentData.cloud_base,
    cloudCeiling: 0,
    windSpeed10m: currentData.wind_speed_10m,
    windSpeed80m: currentData.wind_speed_80m,
    windSpeed120m: currentData.wind_speed_120m,
    windSpeed180m: currentData.wind_speed_180m,
    windDirection80m: currentData.wind_direction_80m,
    windDirection120m: currentData.wind_direction_120m,
    windDirection180m: currentData.wind_direction_180m,
    gusts10m: currentData.wind_gusts_10m,
    precipitationProbability: currentData.precipitation_probability ?? 0,
    pressureMsl: currentData.pressure_msl,
    sunshineDuration: currentData.sunshine_duration ?? 0,
    weatherDescription: weatherInfo.description,
    weatherIcon: weatherInfo.icon,
  };

  const hourly: HourlyForecast = {
    time: forecast.hourly.time,
    temperature2m: forecast.hourly.temperature_2m,
    apparentTemperature: forecast.hourly.apparent_temperature,
    precipitationProbability: forecast.hourly.precipitation_probability,
    precipitation: forecast.hourly.precipitation,
    rain: forecast.hourly.rain,
    weatherCode: forecast.hourly.weather_code,
    windSpeed10m: forecast.hourly.wind_speed_10m,
    windDirection10m: forecast.hourly.wind_direction_10m,
    humidity: forecast.hourly.relative_humidity_2m,
    uvIndex: forecast.hourly.uv_index,
    visibility: forecast.hourly.visibility,
    cloudCover: forecast.hourly.cloud_cover,
    pressureMsl: forecast.hourly.pressure_msl,
    temperature80m: forecast.hourly.temperature_80m,
    windSpeed80m: forecast.hourly.wind_speed_80m,
    windGusts10m: forecast.hourly.wind_gusts_10m,
    dewPoint2m: forecast.hourly.dew_point_2m,
    snowfall: forecast.hourly.snowfall,
    showers: forecast.hourly.showers,
    vapourPressure: [],
    evapotranspiration: forecast.hourly.evapotranspiration,
    soilTemperature0cm: forecast.hourly.soil_temperature_0cm,
    soilTemperature6cm: forecast.hourly.soil_temperature_6cm,
    soilMoisture0To1cm: forecast.hourly.soil_moisture_0_to_1cm,
    sunshineDuration: forecast.hourly.sunshine_duration,
    cape: forecast.hourly.cape,
    liftedIndex: forecast.hourly.lifted_index,
    freezeLevelHeight: [],
  };

  const daily: DailyForecast = {
    time: forecast.daily.time,
    weatherCode: forecast.daily.weather_code,
    temperature2mMax: forecast.daily.temperature_2m_max,
    temperature2mMin: forecast.daily.temperature_2m_min,
    apparentTemperatureMax: forecast.daily.apparent_temperature_max,
    apparentTemperatureMin: forecast.daily.apparent_temperature_min,
    sunrise: forecast.daily.sunrise,
    sunset: forecast.daily.sunset,
    daylightDuration: forecast.daily.daylight_duration,
    uvIndexMax: forecast.daily.uv_index_max,
    precipitationSum: forecast.daily.precipitation_sum,
    rainSum: forecast.daily.rain_sum,
    showersSum: forecast.daily.showers_sum,
    snowfallSum: forecast.daily.snowfall_sum,
    precipitationHours: forecast.daily.precipitation_hours,
    precipitationProbabilityMax: forecast.daily.precipitation_probability_max,
    windSpeed10mMax: forecast.daily.wind_speed_10m_max,
    windGusts10mMax: forecast.daily.wind_gusts_10m_max,
    windDirection10mDominant: forecast.daily.wind_direction_10m_dominant,
    et0FaoEvapotranspiration: forecast.daily.et0_fao_evapotranspiration,
    sunriseISO: forecast.daily.sunrise,
    sunsetISO: forecast.daily.sunset,
  };

  return {
    current,
    hourly,
    daily,
    airQuality,
    location,
    timezone: forecast.timezone,
    utcOffsetSeconds: forecast.utc_offset_seconds,
  };
}

export async function fetchWeatherByCoords(lat: number, lon: number): Promise<WeatherData> {
  const location = await reverseGeocode(lat, lon);
  return fetchWeather(location);
}
