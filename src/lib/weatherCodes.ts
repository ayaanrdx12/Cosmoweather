export interface WeatherInfo {
  description: string;
  icon: string;
}

export function getWeatherInfo(code: number): WeatherInfo {
  const map: Record<number, WeatherInfo> = {
    0: { description: 'Clear sky', icon: 'sun' },
    1: { description: 'Mainly clear', icon: 'sun' },
    2: { description: 'Partly cloudy', icon: 'cloud-sun' },
    3: { description: 'Overcast', icon: 'cloud' },
    45: { description: 'Fog', icon: 'fog' },
    48: { description: 'Depositing rime fog', icon: 'fog' },
    51: { description: 'Light drizzle', icon: 'cloud-drizzle' },
    53: { description: 'Moderate drizzle', icon: 'cloud-drizzle' },
    55: { description: 'Dense drizzle', icon: 'cloud-drizzle' },
    56: { description: 'Light freezing drizzle', icon: 'cloud-drizzle' },
    57: { description: 'Dense freezing drizzle', icon: 'cloud-drizzle' },
    61: { description: 'Slight rain', icon: 'cloud-rain' },
    63: { description: 'Moderate rain', icon: 'cloud-rain' },
    65: { description: 'Heavy rain', icon: 'cloud-rain-heavy' },
    66: { description: 'Light freezing rain', icon: 'cloud-rain' },
    67: { description: 'Heavy freezing rain', icon: 'cloud-rain-heavy' },
    71: { description: 'Slight snow', icon: 'cloud-snow' },
    73: { description: 'Moderate snow', icon: 'cloud-snow' },
    75: { description: 'Heavy snow', icon: 'cloud-snow' },
    77: { description: 'Snow grains', icon: 'cloud-snow' },
    80: { description: 'Slight rain showers', icon: 'cloud-rain' },
    81: { description: 'Moderate rain showers', icon: 'cloud-rain' },
    82: { description: 'Violent rain showers', icon: 'cloud-rain-heavy' },
    85: { description: 'Slight snow showers', icon: 'cloud-snow' },
    86: { description: 'Heavy snow showers', icon: 'cloud-snow' },
    95: { description: 'Thunderstorm', icon: 'cloud-lightning' },
    96: { description: 'Thunderstorm with slight hail', icon: 'cloud-lightning' },
    99: { description: 'Thunderstorm with heavy hail', icon: 'cloud-lightning' },
  };
  return map[code] ?? { description: 'Unknown', icon: 'cloud' };
}

export function getWeatherAnimation(code: number): string {
  if (code === 0 || code === 1) return 'sunny';
  if (code === 2) return 'partly-cloudy';
  if (code === 3) return 'cloudy';
  if (code === 45 || code === 48) return 'fog';
  if (code >= 51 && code <= 67) return 'rain';
  if (code >= 71 && code <= 77) return 'snow';
  if (code >= 80 && code <= 82) return 'rain';
  if (code >= 85 && code <= 86) return 'snow';
  if (code >= 95) return 'thunderstorm';
  return 'sunny';
}
