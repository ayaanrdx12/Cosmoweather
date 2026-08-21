export interface GeoLocation {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  country: string;
  country_code: string;
  admin1?: string;
  admin2?: string;
  timezone?: string;
  population?: number;
}

export interface CurrentWeather {
  time: string;
  interval: number;
  temperature: number;
  feelsLike: number;
  humidity: number;
  apparentTemperature: number;
  isDay: boolean;
  weatherCode: number;
  cloudCover: number;
  pressure: number;
  windSpeed: number;
  windDirection: number;
  windGusts: number;
  precipitation: number;
  rain: number;
  showers: number;
  snowfall: number;
  visibility: number;
  uvIndex: number;
  uvIndexClearSky: number;
  windDirection10m: number;
  cloudCoverLow: number;
  cloudCoverMid: number;
  cloudCoverHigh: number;
  temperature80m: number;
  temperature120m: number;
  temperature180m: number;
  dewPoint2m: number;
  evapotranspiration: number;
  vapourPressure: number;
  surfacePressure: number;
  cloudBase: number;
  cloudCeiling: number;
  windSpeed10m: number;
  windSpeed80m: number;
  windSpeed120m: number;
  windSpeed180m: number;
  windDirection80m: number;
  windDirection120m: number;
  windDirection180m: number;
  gusts10m: number;
  precipitationProbability: number;
  pressureMsl: number;
  sunshineDuration: number;
  weatherDescription: string;
  weatherIcon: string;
}

export interface HourlyForecast {
  time: string[];
  temperature2m: number[];
  apparentTemperature: number[];
  precipitationProbability: number[];
  precipitation: number[];
  rain: number[];
  weatherCode: number[];
  windSpeed10m: number[];
  windDirection10m: number[];
  humidity: number[];
  uvIndex: number[];
  visibility: number[];
  cloudCover: number[];
  pressureMsl: number[];
  temperature80m: number[];
  windSpeed80m: number[];
  windGusts10m: number[];
  dewPoint2m: number[];
  snowfall: number[];
  showers: number[];
  vapourPressure: number[];
  evapotranspiration: number[];
  soilTemperature0cm: number[];
  soilTemperature6cm: number[];
  soilMoisture0To1cm: number[];
  sunshineDuration: number[];
  cape: number[];
  liftedIndex: number[];
  freezeLevelHeight: number[];
}

export interface DailyForecast {
  time: string[];
  weatherCode: number[];
  temperature2mMax: number[];
  temperature2mMin: number[];
  apparentTemperatureMax: number[];
  apparentTemperatureMin: number[];
  sunrise: string[];
  sunset: string[];
  daylightDuration: number[];
  uvIndexMax: number[];
  precipitationSum: number[];
  rainSum: number[];
  showersSum: number[];
  snowfallSum: number[];
  precipitationHours: number[];
  precipitationProbabilityMax: number[];
  windSpeed10mMax: number[];
  windGusts10mMax: number[];
  windDirection10mDominant: number[];
  et0FaoEvapotranspiration: number[];
  sunriseISO: string[];
  sunsetISO: string[];
}

export interface AirQuality {
  time: string;
  pm10: number;
  pm2_5: number;
  carbonMonoxide: number;
  nitrogenDioxide: number;
  sulphurDioxide: number;
  ozone: number;
  ammonia: number;
  dust: number;
  europeanAqi: number;
  usAqi: number;
  europeanAqiPm2_5: number;
  europeanAqiPm10: number;
  europeanAqiNo2: number;
  europeanAqiO3: number;
  europeanAqiSo2: number;
}

export interface WeatherData {
  current: CurrentWeather;
  hourly: HourlyForecast;
  daily: DailyForecast;
  airQuality: AirQuality | null;
  location: GeoLocation;
  timezone: string;
  utcOffsetSeconds: number;
}

export interface WeatherAlert {
  id: string;
  type: AlertType;
  severity: 'low' | 'moderate' | 'high' | 'extreme';
  title: string;
  description: string;
  time: string;
  icon: string;
}

export type AlertType =
  | 'heavy-rain'
  | 'thunderstorm'
  | 'strong-wind'
  | 'heat'
  | 'cold'
  | 'poor-visibility'
  | 'high-uv'
  | 'poor-air'
  | 'flood'
  | 'snow'
  | 'fog';

export interface FavoriteLocation {
  id: string;
  name: string;
  admin1?: string;
  latitude: number;
  longitude: number;
  addedAt: number;
}
