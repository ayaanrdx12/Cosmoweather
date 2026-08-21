import { useMemo } from 'react';
import type { WeatherData } from '@/types/weather';
import { getWeatherAnimation } from '@/lib/weatherCodes';

interface Props {
  data: WeatherData;
}

export default function WeatherScene({ data }: Props) {
  const scene = getWeatherAnimation(data.current.weatherCode);
  const isDay = data.current.isDay;

  const skyColors = useMemo(() => {
    if (!isDay) {
      return { top: '#0a0e27', mid: '#1a1a3e', bottom: '#2d1b4e' };
    }
    switch (scene) {
      case 'rain':
      case 'thunderstorm':
        return { top: '#3b4a5a', mid: '#5a6a7a', bottom: '#7a8a9a' };
      case 'fog':
        return { top: '#a0a8b0', mid: '#b8c0c8', bottom: '#d0d8e0' };
      case 'cloudy':
        return { top: '#6b8cae', mid: '#8aa6c8', bottom: '#b0c8e0' };
      case 'snow':
        return { top: '#a8b8c8', mid: '#c0d0e0', bottom: '#e0e8f0' };
      default:
        return { top: '#1e90ff', mid: '#5ab4e8', bottom: '#a0d8f0' };
    }
  }, [scene, isDay]);

  const showRain = scene === 'rain' || scene === 'thunderstorm';
  const showSnow = scene === 'snow';
  const showFog = scene === 'fog';
  const showThunder = scene === 'thunderstorm';
  const showClouds = scene !== 'sunny' || !isDay;

  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* Sky gradient */}
      <div
        className="absolute inset-0 transition-all duration-1000"
        style={{
          background: `linear-gradient(to bottom, ${skyColors.top} 0%, ${skyColors.mid} 50%, ${skyColors.bottom} 100%)`,
        }}
      />

      {/* Stars at night */}
      {!isDay && <Stars />}

      {/* Sun / Moon */}
      {isDay ? <Sun /> : <Moon />}

      {/* Clouds */}
      {showClouds && <Clouds isDay={isDay} heavy={scene === 'cloudy' || scene === 'rain' || scene === 'thunderstorm'} />}

      {/* Rain */}
      {showRain && <Rain heavy={scene === 'thunderstorm'} />}

      {/* Snow */}
      {showSnow && <Snow />}

      {/* Fog overlay */}
      {showFog && <div className="absolute inset-0 bg-white/30 backdrop-blur-sm animate-fog" />}

      {/* Lightning */}
      {showThunder && <Lightning />}

      {/* Ground */}
      <Ground isDay={isDay} />
    </div>
  );
}

function Stars() {
  const stars = useMemo(
    () =>
      Array.from({ length: 60 }, (_, i) => ({
        id: i,
        x: Math.random() * 100,
        y: Math.random() * 55,
        size: Math.random() * 2 + 0.5,
        delay: Math.random() * 3,
      })),
    []
  );
  return (
    <div className="absolute inset-0">
      {stars.map((s) => (
        <div
          key={s.id}
          className="absolute rounded-full bg-white animate-twinkle"
          style={{
            left: `${s.x}%`,
            top: `${s.y}%`,
            width: `${s.size}px`,
            height: `${s.size}px`,
            animationDelay: `${s.delay}s`,
          }}
        />
      ))}
    </div>
  );
}

function Sun() {
  return (
    <div className="absolute top-[8%] right-[15%] animate-float-slow">
      <div className="relative">
        <div className="absolute inset-0 rounded-full bg-yellow-300 blur-2xl opacity-60 scale-150 animate-pulse-slow" />
        <div className="w-20 h-20 rounded-full bg-gradient-to-br from-yellow-200 to-yellow-400 shadow-[0_0_60px_rgba(250,204,21,0.8)]" />
        <div className="absolute inset-0 rounded-full bg-yellow-100/50 animate-pulse-slow" />
      </div>
    </div>
  );
}

function Moon() {
  return (
    <div className="absolute top-[8%] right-[15%] animate-float-slow">
      <div className="relative">
        <div className="absolute inset-0 rounded-full bg-blue-200 blur-2xl opacity-30 scale-150" />
        <div className="w-16 h-16 rounded-full bg-gradient-to-br from-slate-100 to-slate-300 shadow-[0_0_40px_rgba(203,213,225,0.5)]" />
        <div className="absolute top-3 left-4 w-3 h-3 rounded-full bg-slate-400/40" />
        <div className="absolute top-7 left-9 w-2 h-2 rounded-full bg-slate-400/30" />
        <div className="absolute top-9 left-3 w-2.5 h-2.5 rounded-full bg-slate-400/20" />
      </div>
    </div>
  );
}

function Clouds({ isDay, heavy }: { isDay: boolean; heavy: boolean }) {
  const clouds = useMemo(
    () =>
      Array.from({ length: heavy ? 5 : 3 }, (_, i) => ({
        id: i,
        top: 10 + i * 8 + Math.random() * 5,
        size: 0.7 + Math.random() * 0.6,
        duration: 30 + Math.random() * 20,
        delay: -Math.random() * 30,
        opacity: heavy ? 0.85 : 0.6,
      })),
    [heavy]
  );
  const color = isDay ? '#ffffff' : '#4a5568';
  return (
    <div className="absolute inset-0">
      {clouds.map((c) => (
        <div
          key={c.id}
          className="absolute animate-cloud"
          style={{
            top: `${c.top}%`,
            left: '-200px',
            animationDuration: `${c.duration}s`,
            animationDelay: `${c.delay}s`,
            opacity: c.opacity,
            transform: `scale(${c.size})`,
          }}
        >
          <svg width="200" height="80" viewBox="0 0 200 80" fill="none">
            <ellipse cx="60" cy="50" rx="50" ry="28" fill={color} />
            <ellipse cx="110" cy="42" rx="45" ry="25" fill={color} />
            <ellipse cx="150" cy="52" rx="38" ry="22" fill={color} />
            <ellipse cx="85" cy="55" rx="40" ry="20" fill={color} />
          </svg>
        </div>
      ))}
    </div>
  );
}

function Rain({ heavy }: { heavy: boolean }) {
  const drops = useMemo(
    () =>
      Array.from({ length: heavy ? 100 : 60 }, (_, i) => ({
        id: i,
        x: Math.random() * 100,
        delay: Math.random() * 2,
        duration: 0.4 + Math.random() * 0.3,
      })),
    [heavy]
  );
  return (
    <div className="absolute inset-0 overflow-hidden">
      {drops.map((d) => (
        <div
          key={d.id}
          className="absolute w-0.5 h-4 bg-blue-200/70 animate-rain rounded-full"
          style={{
            left: `${d.x}%`,
            top: '-10px',
            animationDelay: `${d.delay}s`,
            animationDuration: `${d.duration}s`,
          }}
        />
      ))}
    </div>
  );
}

function Snow() {
  const flakes = useMemo(
    () =>
      Array.from({ length: 50 }, (_, i) => ({
        id: i,
        x: Math.random() * 100,
        delay: Math.random() * 5,
        duration: 3 + Math.random() * 3,
        size: 2 + Math.random() * 4,
      })),
    []
  );
  return (
    <div className="absolute inset-0 overflow-hidden">
      {flakes.map((f) => (
        <div
          key={f.id}
          className="absolute rounded-full bg-white animate-snow"
          style={{
            left: `${f.x}%`,
            top: '-10px',
            width: `${f.size}px`,
            height: `${f.size}px`,
            animationDelay: `${f.delay}s`,
            animationDuration: `${f.duration}s`,
          }}
        />
      ))}
    </div>
  );
}

function Lightning() {
  return (
    <div className="absolute inset-0 pointer-events-none">
      <div className="absolute inset-0 bg-white animate-lightning" />
    </div>
  );
}

function Ground({ isDay }: { isDay: boolean }) {
  const grassColor = isDay ? '#4ade80' : '#1a3a2a';
  const grassDark = isDay ? '#22c55e' : '#0f2a1f';
  return (
    <div className="absolute bottom-0 left-0 right-0 h-[35%]">
      <div className="absolute bottom-0 left-0 right-0 h-full bg-gradient-to-b from-transparent to-black/30" />
      <svg className="absolute bottom-0 w-full h-full" viewBox="0 0 1200 300" preserveAspectRatio="none">
        <path d="M0,80 Q300,60 600,80 T1200,80 L1200,300 L0,300 Z" fill={grassColor} />
        <path d="M0,120 Q300,100 600,120 T1200,120 L1200,300 L0,300 Z" fill={grassDark} opacity="0.6" />
        {/* Grass blades */}
        {Array.from({ length: 40 }, (_, i) => {
          const x = (i / 40) * 1200 + Math.random() * 30;
          const h = 10 + Math.random() * 15;
          return (
            <path
              key={i}
              d={`M${x},80 Q${x + 3},${80 - h / 2} ${x + 5},${80 - h}`}
              stroke={isDay ? '#16a34a' : '#0f2a1f'}
              strokeWidth="1.5"
              fill="none"
            />
          );
        })}
      </svg>
    </div>
  );
}


