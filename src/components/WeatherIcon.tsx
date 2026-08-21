import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, Moon, Sun, CloudDrizzle as CloudRainHeavy } from 'lucide-react';

interface Props {
  icon: string;
  isDay?: boolean;
  size?: number;
  className?: string;
}

export default function WeatherIcon({ icon, isDay = true, size = 48, className = '' }: Props) {
  const props = { size, className, strokeWidth: 1.5 };

  switch (icon) {
    case 'sun':
      return isDay ? (
        <div className="animate-spin-slow">
          <Sun {...props} className={`${className} text-yellow-300 drop-shadow-[0_0_10px_rgba(250,204,21,0.6)]`} />
        </div>
      ) : (
        <Moon {...props} className={`${className} text-slate-200 drop-shadow-[0_0_8px_rgba(203,213,225,0.4)]`} />
      );
    case 'cloud-sun':
      return <CloudSun {...props} className={`${className} text-amber-200`} />;
    case 'cloud':
      return <Cloud {...props} className={`${className} text-slate-300 animate-float-slow`} />;
    case 'fog':
      return <CloudFog {...props} className={`${className} text-slate-300`} />;
    case 'cloud-drizzle':
      return <CloudDrizzle {...props} className={`${className} text-cyan-200`} />;
    case 'cloud-rain':
      return <CloudRain {...props} className={`${className} text-cyan-200`} />;
    case 'cloud-rain-heavy':
      return <CloudRainHeavy {...props} className={`${className} text-cyan-100`} />;
    case 'cloud-snow':
      return <CloudSnow {...props} className={`${className} text-sky-100`} />;
    case 'cloud-lightning':
      return <CloudLightning {...props} className={`${className} text-yellow-300`} />;
    default:
      return <Cloud {...props} className={`${className} text-slate-300`} />;
  }
}
