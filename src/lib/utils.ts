export function formatTime(iso: string, timezone?: string): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: timezone,
  }).format(date);
}

export function formatHour(iso: string, timezone?: string): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    hour12: true,
    timeZone: timezone,
  }).format(date);
}

export function formatDate(iso: string, timezone?: string): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: timezone,
  }).format(date);
}

export function formatShortDate(iso: string, timezone?: string): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: timezone,
  }).format(date);
}

export function formatDayName(iso: string, timezone?: string): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    timeZone: timezone,
  }).format(date);
}

export function windDirectionName(deg: number): string {
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const idx = Math.round(deg / 22.5) % 16;
  return dirs[idx];
}

export function uvIndexLevel(uv: number): { label: string; color: string } {
  if (uv < 3) return { label: 'Low', color: '#4ade80' };
  if (uv < 6) return { label: 'Moderate', color: '#facc15' };
  if (uv < 8) return { label: 'High', color: '#fb923c' };
  if (uv < 11) return { label: 'Very High', color: '#ef4444' };
  return { label: 'Extreme', color: '#a855f7' };
}

export function aqiLevel(aqi: number): { label: string; color: string } {
  if (aqi <= 20) return { label: 'Good', color: '#4ade80' };
  if (aqi <= 40) return { label: 'Fair', color: '#a3e635' };
  if (aqi <= 60) return { label: 'Moderate', color: '#facc15' };
  if (aqi <= 80) return { label: 'Poor', color: '#fb923c' };
  if (aqi <= 100) return { label: 'Very Poor', color: '#ef4444' };
  return { label: 'Extremely Poor', color: '#a855f7' };
}

export function visibilityLabel(km: number): string {
  if (km >= 10) return 'Excellent';
  if (km >= 4) return 'Good';
  if (km >= 2) return 'Moderate';
  if (km >= 1) return 'Poor';
  return 'Very Poor';
}

export function humidityLabel(h: number): string {
  if (h >= 80) return 'Very Humid';
  if (h >= 60) return 'Humid';
  if (h >= 40) return 'Comfortable';
  if (h >= 20) return 'Dry';
  return 'Very Dry';
}

export function pressureLabel(hpa: number): string {
  if (hpa >= 1020) return 'High';
  if (hpa >= 1010) return 'Normal';
  if (hpa >= 1000) return 'Low';
  return 'Very Low';
}

export function cloudLabel(pct: number): string {
  if (pct >= 80) return 'Overcast';
  if (pct >= 50) return 'Mostly Cloudy';
  if (pct >= 25) return 'Partly Cloudy';
  return 'Clear';
}

export function dewPointLabel(c: number): string {
  if (c >= 24) return 'Very Uncomfortable';
  if (c >= 21) return 'Oppressive';
  if (c >= 18) return 'Uncomfortable';
  if (c >= 16) return 'OK';
  if (c >= 10) return 'Comfortable';
  if (c >= 0) return 'Dry';
  return 'Very Dry';
}

export function moonPhase(date: Date): { phase: number; name: string; emoji: string } {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  let r = year % 100;
  r %= 19;
  if (r < 0) r += 19;
  r = ((r * 11) + day + Math.floor(month / 4)) % 30;
  let phase = (r / 29.53);

  const phases = [
    { name: 'New Moon', emoji: '🌑' },
    { name: 'Waxing Crescent', emoji: '🌒' },
    { name: 'First Quarter', emoji: '🌓' },
    { name: 'Waxing Gibbous', emoji: '🌔' },
    { name: 'Full Moon', emoji: '🌕' },
    { name: 'Waning Gibbous', emoji: '🌖' },
    { name: 'Last Quarter', emoji: '🌗' },
    { name: 'Waning Crescent', emoji: '🌘' },
  ];
  const idx = Math.floor(phase * 8) % 8;
  return { phase, name: phases[idx].name, emoji: phases[idx].emoji };
}

export function getLocalTime(offsetSeconds: number): Date {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  return new Date(utc + offsetSeconds * 1000);
}

export function isDaytime(sunrise: string, sunset: string, currentTime: string): boolean {
  const now = new Date(currentTime).getTime();
  const sr = new Date(sunrise).getTime();
  const ss = new Date(sunset).getTime();
  return now >= sr && now <= ss;
}

export function classForSeverity(severity: string): string {
  switch (severity) {
    case 'extreme': return 'border-red-500/60 bg-red-500/10 text-red-300';
    case 'high': return 'border-orange-500/60 bg-orange-500/10 text-orange-300';
    case 'moderate': return 'border-yellow-500/60 bg-yellow-500/10 text-yellow-300';
    default: return 'border-blue-500/60 bg-blue-500/10 text-blue-300';
  }
}
