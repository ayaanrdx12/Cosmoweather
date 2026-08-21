import { AlertTriangle, CloudRain, CloudLightning, Wind, ThermometerSun, ThermometerSnowflake, EyeOff, Sun, Zap, Waves, CloudFog, CloudSnow, ShieldCheck } from 'lucide-react';
import type { WeatherData, WeatherAlert } from '@/types/weather';
import { detectAlerts } from '@/lib/riskDetection';
import { classForSeverity } from '@/lib/utils';

interface Props {
  data: WeatherData;
}

const iconMap: Record<string, React.ReactNode> = {
  'heavy-rain': <CloudRain className="w-6 h-6" />,
  'thunderstorm': <CloudLightning className="w-6 h-6" />,
  'strong-wind': <Wind className="w-6 h-6" />,
  'heat': <ThermometerSun className="w-6 h-6" />,
  'cold': <ThermometerSnowflake className="w-6 h-6" />,
  'poor-visibility': <EyeOff className="w-6 h-6" />,
  'high-uv': <Sun className="w-6 h-6" />,
  'poor-air': <Zap className="w-6 h-6" />,
  'flood': <Waves className="w-6 h-6" />,
  'fog': <CloudFog className="w-6 h-6" />,
  'snow': <CloudSnow className="w-6 h-6" />,
};

const severityOrder = { extreme: 0, high: 1, moderate: 2, low: 3 };

export default function RiskAlerts({ data }: Props) {
  const alerts = detectAlerts(data).sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

  return (
    <div className="rounded-3xl bg-slate-900/40 backdrop-blur-2xl border border-white/15 shadow-2xl overflow-hidden">
      <div className="px-6 py-4 flex items-center gap-3 bg-gradient-to-r from-red-500/10 to-orange-500/10">
        <AlertTriangle className="w-5 h-5 text-orange-300" />
        <div>
          <h3 className="text-white font-semibold">Upcoming Risks & Alerts</h3>
          <p className="text-white/50 text-xs">
            {alerts.length > 0 ? `${alerts.length} active alert${alerts.length > 1 ? 's' : ''} for this area` : 'No active weather risks detected'}
          </p>
        </div>
      </div>

      {alerts.length === 0 ? (
        <div className="px-6 py-10 text-center">
          <ShieldCheck className="w-12 h-12 text-green-400/60 mx-auto mb-3" />
          <p className="text-white/60 font-medium">All Clear</p>
          <p className="text-white/40 text-sm mt-1">No severe weather expected in the coming days</p>
        </div>
      ) : (
        <div className="p-4 space-y-2.5">
          {alerts.map((alert) => (
            <AlertCard key={alert.id} alert={alert} />
          ))}
        </div>
      )}
    </div>
  );
}

function AlertCard({ alert }: { alert: WeatherAlert }) {
  const severityClass = classForSeverity(alert.severity);
  return (
    <div className={`rounded-2xl border p-4 ${severityClass} animate-fade-in`}>
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0 mt-0.5">
          {iconMap[alert.type] || <AlertTriangle className="w-6 h-6" />}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="font-semibold">{alert.title}</h4>
            <span className={`text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full font-bold ${severityClass}`}>
              {alert.severity}
            </span>
          </div>
          <p className="text-sm opacity-80 mt-1">{alert.description}</p>
          <div className="text-xs opacity-60 mt-1.5 flex items-center gap-1">
            <Clock /> {alert.time}
          </div>
        </div>
      </div>
    </div>
  );
}

function Clock() {
  return (
    <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12,6 12,12 16,14" />
    </svg>
  );
}
