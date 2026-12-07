
/* eslint-disable @typescript-eslint/no-explicit-any */

import { useEffect, useRef, useState } from 'react';

interface EarthSceneProps {
  latitude: number;
  longitude: number;
}

type SkyMode = 'cinematic' | 'real';

// ============================================
// COSMOWEATHER CONFIGURATION
// ============================================

const CLOUD_ROOT =
  'https://clouds.matteason.co.uk/images';

const CLOUD_INTERVAL = 30 * 60 * 1000;

const SKY_RADIUS = 160000000;

const EARTH_RADIUS = 6378137;

const TAU = Math.PI * 2;

const ASTRONOMY_URL =
  'https://cdn.jsdelivr.net/npm/astronomy-engine@2.1.19/astronomy.browser.min.js';

const SATELLITE_URL =
  'https://cdnjs.cloudflare.com/ajax/libs/satellite.js/5.0.0/satellite.min.js';

const ISS_URL =
  'https://api.wheretheiss.at/v1/satellites/25544/tles';

const scripts = new Map<string, Promise<any>>();

let cloudCache: {
  blob: Blob;
  label: string;
  time: number;
} | null = null;

// ============================================
// EXTERNAL LIBRARY LOADER
// ============================================

function loadLibrary(url: string, name: string): Promise<any> {
  const w = window as any;

  if (w[name]) {
    return Promise.resolve(w[name]);
  }

  const existing = scripts.get(url);

  if (existing) return existing;

  const promise = new Promise<any>((resolve, reject) => {
    const script = document.createElement('script');

    script.src = url;
    script.async = true;

    const timer = window.setTimeout(() => {
      script.remove();
      reject(new Error(name + ' load timeout'));
    }, 15000);

    script.onload = () => {
      window.clearTimeout(timer);

      if (w[name]) {
        resolve(w[name]);
      } else {
        script.remove();
        reject(new Error(name + ' unavailable'));
      }
    };

    script.onerror = () => {
      window.clearTimeout(timer);
      script.remove();
      reject(new Error(name + ' failed to load'));
    };

    document.head.appendChild(script);
  });

  scripts.set(url, promise);

  promise.catch(() => {
    scripts.delete(url);
  });

  return promise;
}

// ============================================
// REALISTIC CLOUD LOADER
// ============================================

async function findClouds(signal: AbortSignal) {
  if (
    cloudCache &&
    Date.now() - cloudCache.time < CLOUD_INTERVAL
  ) {
    return cloudCache;
  }

  const failures: string[] = [];

  for (const size of ['4096x2048', '2048x1024']) {
    const controller = new AbortController();

    const cancel = () => controller.abort();

    signal.addEventListener('abort', cancel, {
      once: true,
    });

    if (signal.aborted) cancel();

    const timer = window.setTimeout(cancel, 20000);

    try {
      const response = await fetch(
        `${CLOUD_ROOT}/${size}/clouds-alpha.png`,
        {
          signal: controller.signal,
          cache: 'no-cache',
        }
      );

      if (!response.ok) {
        throw new Error(
          `Cloud server HTTP ${response.status}`
        );
      }

      const blob = await response.blob();

      if (blob.type !== 'image/png') {
        throw new Error('Invalid cloud image');
      }

      const image = await createImageBitmap(blob);

      try {
        if (image.width !== image.height * 2) {
          throw new Error('Invalid cloud dimensions');
        }
      } finally {
        image.close();
      }

      if (signal.aborted) {
        throw new Error('Cloud loading cancelled');
      }

      cloudCache = {
        blob,
        label: `Satellite cloud composite · ${size}`,
        time: Date.now(),
      };

      return cloudCache;
    } catch (error) {
      if (signal.aborted) throw error;

      failures.push(
        error instanceof Error
          ? error.message
          : String(error)
      );
    } finally {
      window.clearTimeout(timer);

      signal.removeEventListener(
        'abort',
        cancel
      );
    }
  }

  throw new Error(
    failures.join('; ') || 'Cloud data unavailable'
  );
}

// ============================================
// PROCEDURAL SPACE TEXTURES
// ============================================

function makeCanvas(size = 256) {
  const canvas = document.createElement('canvas');

  canvas.width = size;
  canvas.height = size;

  return canvas;
}

function seededRandom(seed: number) {
  let value = seed >>> 0;

  return () => {
    value =
      (Math.imul(value, 1664525) + 1013904223) >>> 0;

    return value / 4294967296;
  };
}

// ============================================
// SUN SURFACE + ANIMATED SOLAR PROMINENCES
// ============================================

function createSunTexture(frame: number) {
  const canvas = makeCanvas(256);

  const ctx = canvas.getContext('2d')!;

  const random = seededRandom(4192);

  const center = 128;
  const radius = 75;

  const phase = frame / 8 * TAU;

  // Outer solar corona

  const glow = ctx.createRadialGradient(
    center, center, radius * 0.65,
    center, center, 127
  );

  glow.addColorStop(0, 'rgba(255,190,65,0.9)');
  glow.addColorStop(0.45, 'rgba(255,65,5,0.3)');
  glow.addColorStop(0.75, 'rgba(255,25,0,0.09)');
  glow.addColorStop(1, 'rgba(255,10,0,0)');

  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 256, 256);

  // Solar plasma loops

  ctx.globalCompositeOperation = 'lighter';

  for (let i = 0; i < 24; i++) {
    const angle = random() * TAU;

    const height =
      8 + random() * 27 +
      Math.sin(phase + i) * 4;

    const spread = 0.08 + random() * 0.14;

    const a = angle - spread;
    const b = angle + spread;

    ctx.beginPath();

    ctx.moveTo(
      center + Math.cos(a) * radius,
      center + Math.sin(a) * radius
    );

    ctx.quadraticCurveTo(
      center + Math.cos(angle) * (radius + height),
      center + Math.sin(angle) * (radius + height),
      center + Math.cos(b) * radius,
      center + Math.sin(b) * radius
    );

    ctx.strokeStyle =
      `rgba(255,${70 + i % 100},8,0.55)`;

    ctx.lineWidth = 1.2 + random() * 2;

    ctx.shadowColor = '#ff3b00';
    ctx.shadowBlur = 9;

    ctx.stroke();
  }

  ctx.shadowBlur = 0;
  ctx.globalCompositeOperation = 'source-over';

  // Detailed solar disk

  ctx.save();

  ctx.beginPath();
  ctx.arc(center, center, radius, 0, TAU);
  ctx.clip();

  const surface = ctx.createRadialGradient(
    109, 105, 0,
    128, 128, radius
  );

  surface.addColorStop(0, '#ffce52');
  surface.addColorStop(0.35, '#ff8c16');
  surface.addColorStop(0.75, '#e94404');
  surface.addColorStop(1, '#911a00');

  ctx.fillStyle = surface;
  ctx.fillRect(0, 0, 256, 256);

  // Solar granulation

  for (let i = 0; i < 6500; i++) {
    const x = random() * 256;
    const y = random() * 256;

    const width = 0.5 + random() * 3;

    const alpha = 0.08 + random() * 0.35;

    ctx.fillStyle =
      i % 3 === 0
        ? `rgba(255,230,90,${alpha})`
        : `rgba(125,15,0,${alpha})`;

    ctx.beginPath();

    ctx.ellipse(
      x,
      y,
      width,
      width * 0.6,
      random() * TAU,
      0,
      TAU
    );

    ctx.fill();
  }

  // Solar filaments

  for (let i = 0; i < 60; i++) {
    const x = random() * 256;
    const y = random() * 256;

    ctx.beginPath();

    ctx.moveTo(x, y);

    ctx.bezierCurveTo(
      x + 8, y - 12,
      x + 14, y + 10,
      x + 25, y
    );

    ctx.strokeStyle = 'rgba(110,12,0,0.22)';
    ctx.lineWidth = 0.7 + random();

    ctx.stroke();
  }

  ctx.restore();

  return canvas;
}

// ============================================
// DISTANT PLANET TEXTURES
// ============================================

function createPlanetTexture(name: string) {
  const canvas = makeCanvas(256);

  const ctx = canvas.getContext('2d')!;

  const random = seededRandom(
    name.charCodeAt(0) * 1297
  );

  const center = 128;

  const radius = name === 'Saturn' ? 60 : 91;

  const colors: Record<string, string[]> = {
    Jupiter: ['#ead7b3', '#bc8153', '#f1e3cd'],
    Saturn: ['#ead9ae', '#bca078', '#f5e5c4'],
    Mars: ['#e49b64', '#a34224', '#f2b28a'],
    Venus: ['#f8dfa0', '#c99f59', '#fff0bf'],
  };

  const palette = colors[name] || colors.Mars;

  // Saturn's rear rings

  if (name === 'Saturn') {
    ctx.save();

    ctx.translate(center, center);
    ctx.rotate(-0.28);

    for (let i = 72; i < 117; i += 2) {
      ctx.beginPath();

      ctx.ellipse(
        0, 0,
        i, i * 0.32,
        0, 0, TAU
      );

      ctx.strokeStyle =
        i % 6 === 0
          ? 'rgba(95,80,60,0.7)'
          : 'rgba(226,211,175,0.8)';

      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    ctx.restore();
  }

  // Spherical planetary surface

  ctx.save();

  ctx.beginPath();

  ctx.arc(center, center, radius, 0, TAU);

  ctx.clip();

  ctx.fillStyle = palette[0];

  ctx.fillRect(0, 0, 256, 256);

  if (name === 'Jupiter' || name === 'Saturn') {
    // Atmospheric gas bands

    for (let i = 0; i < 32; i++) {
      const y = 30 + i * 6.3;

      ctx.beginPath();

      ctx.moveTo(0, y);

      ctx.bezierCurveTo(
        70, y + 8,
        160, y - 8,
        256, y + 3
      );

      ctx.strokeStyle = palette[i % 3];

      ctx.globalAlpha = 0.3 + random() * 0.55;

      ctx.lineWidth = 2 + random() * 9;

      ctx.stroke();
    }

    ctx.globalAlpha = 1;

    if (name === 'Jupiter') {
      // Great Red Spot

      ctx.beginPath();

      ctx.ellipse(
        155, 154,
        24, 11,
        -0.1, 0, TAU
      );

      ctx.fillStyle = '#bd6844';
      ctx.fill();

      ctx.strokeStyle = '#e6ad83';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  } else {
    // Rocky or cloudy surface patterns

    for (let i = 0; i < 1700; i++) {
      const x = random() * 256;
      const y = random() * 256;

      ctx.globalAlpha = 0.06 + random() * 0.2;

      ctx.fillStyle = palette[i % 3];

      ctx.beginPath();

      ctx.ellipse(
        x,
        y,
        2 + random() * 12,
        1 + random() * 5,
        random() * TAU,
        0,
        TAU
      );

      ctx.fill();
    }

    ctx.globalAlpha = 1;
  }

  // Planetary day and night shading

  const shadow = ctx.createRadialGradient(
    center - radius * 0.4,
    center - radius * 0.45,
    radius * 0.18,
    center + radius * 0.2,
    center + radius * 0.1,
    radius * 1.15
  );

  shadow.addColorStop(0, 'rgba(0,0,0,0)');
  shadow.addColorStop(0.48, 'rgba(0,0,0,0.04)');
  shadow.addColorStop(0.75, 'rgba(0,0,0,0.48)');
  shadow.addColorStop(1, 'rgba(0,0,0,0.98)');

  ctx.fillStyle = shadow;

  ctx.fillRect(0, 0, 256, 256);

  ctx.restore();

  // Saturn's foreground rings

  if (name === 'Saturn') {
    ctx.save();

    ctx.translate(center, center);
    ctx.rotate(-0.28);

    for (let i = 72; i < 117; i += 2) {
      ctx.beginPath();

      ctx.ellipse(
        0, 0,
        i, i * 0.32,
        0, 0, Math.PI
      );

      ctx.strokeStyle =
        i % 6 === 0
          ? '#81745f'
          : '#ddd0ad';

      ctx.globalAlpha = 0.8;

      ctx.lineWidth = 1.5;

      ctx.stroke();
    }

    ctx.restore();
  }

  return canvas;
}

// ============================================
// SATELLITE AND ISS TEXTURES
// ============================================

function createSatelliteTexture(isISS: boolean) {
  const canvas = makeCanvas(256);

  const ctx = canvas.getContext('2d')!;

  ctx.translate(128, 128);

  ctx.rotate(-0.18);

  function solarPanel(
    x: number,
    y: number,
    width: number,
    height: number
  ) {
    const gradient =
      ctx.createLinearGradient(
        x, y,
        x + width, y + height
      );

    gradient.addColorStop(0, '#7299c5');
    gradient.addColorStop(0.35, '#274679');
    gradient.addColorStop(1, '#10223e');

    ctx.fillStyle = gradient;

    ctx.fillRect(x, y, width, height);

    ctx.strokeStyle = '#b2b6bf';
    ctx.lineWidth = 2;

    ctx.strokeRect(x, y, width, height);

    ctx.strokeStyle = 'rgba(210,230,255,0.45)';
    ctx.lineWidth = 0.7;

    for (let i = 1; i < 7; i++) {
      ctx.beginPath();

      ctx.moveTo(x + width * i / 7, y);

      ctx.lineTo(
        x + width * i / 7,
        y + height
      );

      ctx.stroke();
    }

    for (let i = 1; i < 4; i++) {
      ctx.beginPath();

      ctx.moveTo(
        x,
        y + height * i / 4
      );

      ctx.lineTo(
        x + width,
        y + height * i / 4
      );

      ctx.stroke();
    }
  }

  if (isISS) {
    // International Space Station main truss

    ctx.fillStyle = '#a7aeb5';

    ctx.fillRect(-109, -4, 218, 8);

    ctx.strokeStyle = '#626d7b';

    for (let i = -105; i < 105; i += 9) {
      ctx.beginPath();

      ctx.moveTo(i, -4);
      ctx.lineTo(i + 9, 4);
      ctx.stroke();
    }

    // Eight solar array wings

    for (const x of [-99, -55, 28, 72]) {
      solarPanel(x, -65, 25, 56);

      solarPanel(x, 9, 25, 56);
    }

    // Habitation and laboratory modules

    const moduleGradient =
      ctx.createLinearGradient(-24, 0, 24, 0);

    moduleGradient.addColorStop(0, '#79838f');
    moduleGradient.addColorStop(0.45, '#f5f7fa');
    moduleGradient.addColorStop(1, '#64717d');

    ctx.fillStyle = moduleGradient;

    ctx.fillRect(-19, -37, 38, 74);

    ctx.fillRect(-39, -12, 78, 24);

    ctx.fillStyle = '#d4dce5';

    ctx.beginPath();

    ctx.arc(0, -37, 19, 0, TAU);

    ctx.fill();

    ctx.beginPath();

    ctx.arc(0, 37, 15, 0, TAU);

    ctx.fill();

    // Radiators and docking equipment

    ctx.fillStyle = '#e5e7eb';

    ctx.fillRect(-26, -53, 15, 36);

    ctx.fillRect(11, 17, 15, 36);
  } else {
    // Compact artificial satellite

    solarPanel(-104, -23, 71, 46);

    solarPanel(33, -23, 71, 46);

    ctx.fillStyle = '#8995a2';

    ctx.fillRect(-41, -5, 82, 10);

    const body =
      ctx.createLinearGradient(-28, 0, 28, 0);

    body.addColorStop(0, '#7c8794');
    body.addColorStop(0.5, '#e4e9ee');
    body.addColorStop(1, '#697582');

    ctx.fillStyle = body;

    ctx.fillRect(-27, -32, 54, 64);

    ctx.fillStyle = '#c6cdd5';

    ctx.beginPath();

    ctx.ellipse(
      0, -35, 24, 10,
      0, 0, TAU
    );

    ctx.fill();

    ctx.strokeStyle = '#dfe5eb';
    ctx.lineWidth = 2;

    ctx.beginPath();

    ctx.moveTo(0, -35);
    ctx.lineTo(0, -65);

    ctx.stroke();
  }

  return canvas;
}

// ============================================
// ISS ORBITAL DATA
// ============================================

async function getISSTle(signal: AbortSignal) {
  const cacheKey = 'cosmoweather-iss-tle-v1';

  try {
    const stored = localStorage.getItem(cacheKey);

    if (stored) {
      const parsed = JSON.parse(stored);

      if (
        Date.now() - parsed.savedAt < 2 * 3600000 &&
        typeof parsed.line1 === 'string' &&
        typeof parsed.line2 === 'string'
      ) {
        return parsed;
      }
    }
  } catch {
    // Storage may be unavailable.
  }

  const controller = new AbortController();

  const cancel = () => controller.abort();

  signal.addEventListener('abort', cancel, {
    once: true,
  });

  if (signal.aborted) cancel();

  const timer = window.setTimeout(cancel, 15000);

  try {
    const response = await fetch(ISS_URL, {
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error('ISS data unavailable');
    }

    const data = await response.json();

    if (
      typeof data.line1 !== 'string' ||
      typeof data.line2 !== 'string'
    ) {
      throw new Error('Invalid ISS orbital data');
    }

    const result = {
      line1: data.line1,
      line2: data.line2,
      savedAt: Date.now(),
    };

    try {
      localStorage.setItem(
        cacheKey,
        JSON.stringify(result)
      );
    } catch {
      // Tracking can run without storage.
    }

    return result;
  } finally {
    window.clearTimeout(timer);

    signal.removeEventListener('abort', cancel);
  }
}

// ============================================
// IMMERSIVE SPACE ENGINE
// ============================================

function installSpaceEnvironment(
  C: any,
  viewer: any,
  getMode: () => SkyMode,
  onStatus: (status: string) => void
) {
  const scene = viewer.scene;

  const root = scene.primitives.add(
    new C.PrimitiveCollection()
  );

  const abort = new AbortController();

  const random = seededRandom(72894);

  let disposed = false;

  let failed = false;

  let astronomy: any = null;

  let satelliteLibrary: any = null;

  let issRecord: any = null;

  let issEpoch = 0;

  let lastUpdate = 0;

  let lastSunFrame = -1;

  let removeListener: (() => void) | undefined;

  let issTimer: number | undefined;

  const started = performance.now();

  const originalSunVisibility =
    scene.sun?.show ?? true;

  function frameRotation(time: any) {
    return (
      C.Transforms.computeIcrfToFixedMatrix(time) ||
      C.Transforms.computeTemeToPseudoFixedMatrix(time)
    );
  }

  function normalized(x: number, y: number, z: number) {
    return C.Cartesian3.normalize(
      new C.Cartesian3(x, y, z),
      new C.Cartesian3()
    );
  }

  function skyPosition(direction: any) {
    return C.Cartesian3.multiplyByScalar(
      direction,
      SKY_RADIUS,
      new C.Cartesian3()
    );
  }

  const stars = root.add(
    new C.PointPrimitiveCollection()
  );

  const bodies = root.add(
    new C.BillboardCollection()
  );

  const orbiters = root.add(
    new C.BillboardCollection()
  );

  const constellations = root.add(
    new C.PolylineCollection()
  );

  const twinklingStars: {
    point: any;
    brightness: number;
    phase: number;
    speed: number;
  }[] = [];

  // ==========================================
  // DEEP SPACE STAR FIELD
  // ==========================================

  const starCount =
    window.innerWidth >= 1024 ? 2200 : 1100;

  for (let i = 0; i < starCount; i++) {
    const z = random() * 2 - 1;

    const angle = random() * TAU;

    const radius = Math.sqrt(1 - z * z);

    const position = skyPosition(
      normalized(
        radius * Math.cos(angle),
        radius * Math.sin(angle),
        z
      )
    );

    const bright = random() > 0.95;

    const alpha =
      bright
        ? 0.65 + random() * 0.35
        : 0.15 + random() * 0.45;

    const color =
      i % 11 === 0
        ? new C.Color(0.62, 0.78, 1, alpha)
        : i % 13 === 0
          ? new C.Color(1, 0.83, 0.65, alpha)
          : new C.Color(0.94, 0.97, 1, alpha);

    const point = stars.add({
      position,
      color,
      pixelSize:
        bright
          ? 1.7 + random() * 0.9
          : 0.6 + random() * 0.8,
      outlineWidth: 0,
    });

    if (bright) {
      twinklingStars.push({
        point,
        brightness: alpha,
        phase: random() * TAU,
        speed: 0.3 + random() * 0.8,
      });
    }
  }

  // ==========================================
  // CINEMATIC PLANET PLACEMENT
  // ==========================================

  const initialRotation =
    frameRotation(C.JulianDate.now());

  const fixedToInertial = C.Matrix3.transpose(
    initialRotation,
    new C.Matrix3()
  );

  const camera = viewer.camera;

  // Use the initial camera direction only once.
  // Objects stay in space when Earth is rotated.

  const forward = C.Cartesian3.clone(
    camera.directionWC
  );

  const right = C.Cartesian3.clone(
    camera.rightWC
  );

  const up = C.Cartesian3.clone(
    camera.upWC
  );

  function scenicPosition(horizontal: number, vertical: number) {
    const direction = C.Cartesian3.add(
      forward,
      C.Cartesian3.multiplyByScalar(
        right,
        horizontal,
        new C.Cartesian3()
      ),
      new C.Cartesian3()
    );

    C.Cartesian3.add(
      direction,
      C.Cartesian3.multiplyByScalar(
        up,
        vertical,
        new C.Cartesian3()
      ),
      direction
    );

    C.Cartesian3.normalize(
      direction,
      direction
    );

    return skyPosition(
      C.Matrix3.multiplyByVector(
        fixedToInertial,
        direction,
        new C.Cartesian3()
      )
    );
  }

  // ==========================================
  // ANIMATED SUN
  // ==========================================

  const sunFrames = Array.from(
    { length: 8 },
    (_, i) => createSunTexture(i)
  );

  const scenicSun =
    scenicPosition(-0.58, 0.19);

  const sun = bodies.add({
    position: scenicSun,
    image: sunFrames[0],
    width: 105,
    height: 105,
    color: C.Color.WHITE,
  });

  // ==========================================
  // DISTANT PLANETS
  // ==========================================

  const planetSettings = [
    {
      name: 'Jupiter',
      size: 29,
      x: 0.53,
      y: 0.22,
    },
    {
      name: 'Saturn',
      size: 35,
      x: 0.58,
      y: -0.18,
    },
    {
      name: 'Mars',
      size: 13,
      x: -0.48,
      y: -0.21,
    },
    {
      name: 'Venus',
      size: 10,
      x: 0.8,
      y: 0.07,
    },
  ];

  const planets = planetSettings.map(config => {
    const position =
      scenicPosition(config.x, config.y);

    const billboard = bodies.add({
      position,
      image: createPlanetTexture(config.name),
      width: config.size,
      height: config.size,
      color: C.Color.WHITE,
    });

    return {
      ...config,
      billboard,
      cinematicPosition: position,
    };
  });

  // ==========================================
  // ORION CONSTELLATION
  // ==========================================

  function starCoordinate(ra: number, dec: number) {
    const r = ra * 15 * Math.PI / 180;

    const d = dec * Math.PI / 180;

    return skyPosition(
      normalized(
        Math.cos(d) * Math.cos(r),
        Math.cos(d) * Math.sin(r),
        Math.sin(d)
      )
    );
  }

  const orion = {
    betelgeuse: starCoordinate(5.9195, 7.407),
    bellatrix: starCoordinate(5.4189, 6.35),
    mintaka: starCoordinate(5.5334, -0.299),
    alnilam: starCoordinate(5.6036, -1.202),
    alnitak: starCoordinate(5.6793, -1.943),
    rigel: starCoordinate(5.2423, -8.202),
    saiph: starCoordinate(5.7959, -9.669),
  };

  for (const position of Object.values(orion)) {
    stars.add({
      position,
      pixelSize: 2.4,
      color: new C.Color(0.75, 0.88, 1, 0.9),
    });
  }

  const constellationMaterial =
    C.Material.fromType('Color', {
      color: new C.Color(0.3, 0.7, 1, 0),
    });

  constellations.add({
    positions: [
      orion.betelgeuse,
      orion.alnitak,
      orion.alnilam,
      orion.mintaka,
      orion.bellatrix,
      orion.betelgeuse,
    ],
    width: 1,
    material: constellationMaterial,
  });

  constellations.add({
    positions: [
      orion.mintaka,
      orion.rigel,
      orion.saiph,
      orion.alnitak,
    ],
    width: 1,
    material: constellationMaterial,
  });

  // ==========================================
  // INTERNATIONAL SPACE STATION
  // ==========================================

  const iss = orbiters.add({
    position: new C.Cartesian3(),
    image: createSatelliteTexture(true),
    width: 29,
    height: 29,
    show: false,
    scaleByDistance: new C.NearFarScalar(
      2000000, 1.2,
      50000000, 0.55
    ),
  });

  // Small additional simulated satellites

  const smallSatellites = [
    {
      altitude: 750000,
      inclination: 82,
      period: 100 * 60,
      phase: 0.7,
      node: 1.1,
    },
    {
      altitude: 1100000,
      inclination: 63,
      period: 107 * 60,
      phase: 3.4,
      node: 2.7,
    },
  ].map(config => ({
    ...config,
    billboard: orbiters.add({
      position: new C.Cartesian3(),
      image: createSatelliteTexture(false),
      width: 13,
      height: 13,
      show: false,
      scaleByDistance: new C.NearFarScalar(
        2000000, 1.2,
        50000000, 0.5
      ),
    }),
  }));

  // ==========================================
  // APPROXIMATE CIRCULAR ORBITS
  // ==========================================

  function circularOrbit(
    seconds: number,
    altitude: number,
    inclination: number,
    period: number,
    phase: number,
    node: number,
    rotation: any
  ) {
    const radius = EARTH_RADIUS + altitude;

    const angle =
      seconds % period / period * TAU + phase;

    const inc = inclination * Math.PI / 180;

    const x = radius * Math.cos(angle);

    const y =
      radius * Math.sin(angle) * Math.cos(inc);

    const z =
      radius * Math.sin(angle) * Math.sin(inc);

    const inertial = new C.Cartesian3(
      x * Math.cos(node) - y * Math.sin(node),
      x * Math.sin(node) + y * Math.cos(node),
      z
    );

    return C.Matrix3.multiplyByVector(
      rotation,
      inertial,
      new C.Cartesian3()
    );
  }

  // Show orbiting spacecraft only near Earth's limb
  // and only when they are not hidden behind Earth.

  function visibleNearLimb(position: any) {
    const cameraPosition =
      viewer.camera.positionWC;

    const distance =
      C.Cartesian3.magnitude(cameraPosition);

    if (distance < EARTH_RADIUS * 1.35) {
      return false;
    }

    const ray = C.Cartesian3.subtract(
      position,
      cameraPosition,
      new C.Cartesian3()
    );

    const rayLength =
      C.Cartesian3.magnitudeSquared(ray);

    if (rayLength <= 0) return false;

    const closest = Math.max(
      0,
      Math.min(
        1,
        -C.Cartesian3.dot(cameraPosition, ray) /
          rayLength
      )
    );

    const nearest = C.Cartesian3.add(
      cameraPosition,
      C.Cartesian3.multiplyByScalar(
        ray,
        closest,
        new C.Cartesian3()
      ),
      new C.Cartesian3()
    );

    const clearance =
      C.Cartesian3.magnitude(nearest);

    const direction = C.Cartesian3.normalize(
      ray,
      new C.Cartesian3()
    );

    const towardEarth = C.Cartesian3.normalize(
      C.Cartesian3.negate(
        cameraPosition,
        new C.Cartesian3()
      ),
      new C.Cartesian3()
    );

    const separation = C.Cartesian3.angleBetween(
      direction,
      towardEarth
    );

    const earthAngle = Math.asin(
      Math.min(1, EARTH_RADIUS / distance)
    );

    const ratio = separation / earthAngle;

    return (
      clearance > EARTH_RADIUS - 3000 &&
      ratio >= 0.92 &&
      ratio <= 1.22
    );
  }

  // ==========================================
  // ACTUAL ISS ORBIT TRACKING
  // ==========================================

  async function refreshISS() {
    if (disposed) return;

    try {
      const library = await loadLibrary(
        SATELLITE_URL,
        'satellite'
      );

      if (disposed) return;

      const tle = await getISSTle(abort.signal);

      if (disposed) return;

      const record = library.twoline2satrec(
        tle.line1,
        tle.line2
      );

      const epoch =
        (record.jdsatepoch - 2440587.5) * 86400000;

      if (
        !Number.isFinite(epoch) ||
        Math.abs(Date.now() - epoch) >
          7 * 86400000
      ) {
        throw new Error('ISS orbital data is outdated');
      }

      satelliteLibrary = library;
      issRecord = record;
      issEpoch = epoch;

      publishStatus();
    } catch (error) {
      if (!disposed) {
        console.warn(
          'ISS tracking fallback:',
          error
        );

        publishStatus();
      }
    }
  }

  function hasFreshISS() {
    return (
      satelliteLibrary &&
      issRecord &&
      Math.abs(Date.now() - issEpoch) <
        7 * 86400000
    );
  }

  function publishStatus() {
    if (disposed) return;

    onStatus(
      `${astronomy
        ? 'Real sky available'
        : 'Cinematic sky'} · ISS: ${
          hasFreshISS()
            ? 'orbital prediction'
            : 'simulated orbit'
        }`
    );
  }

  // ==========================================
  // SPACE ANIMATION LOOP
  // ==========================================

  function updateSpace() {
    if (disposed || failed) return;

    const now = performance.now();

    if (now - lastUpdate < 80) return;

    lastUpdate = now;

    const elapsed = (now - started) / 1000;

    const date = new Date();

    const julian = C.JulianDate.fromDate(date);

    const rotation = frameRotation(julian);

    const matrix =
      C.Matrix4.fromRotationTranslation(rotation);

    stars.modelMatrix = matrix;

    bodies.modelMatrix = matrix;

    constellations.modelMatrix = matrix;

    const mode = getMode();

    const actualSky = mode === 'real';

    // Soft star brightness variations.
    // Disabled in Real Sky mode.

    for (const item of twinklingStars) {
      const alpha = actualSky
        ? item.brightness
        : item.brightness *
          (
            0.75 +
            Math.sin(
              elapsed * item.speed + item.phase
            ) * 0.25
          );

      const color = item.point.color;

      item.point.color = new C.Color(
        color.red,
        color.green,
        color.blue,
        Math.max(0, Math.min(1, alpha))
      );
    }

    // Animated solar prominences

    const frame =
      Math.floor(elapsed * 5) % sunFrames.length;

    if (frame !== lastSunFrame) {
      sun.setImage(
        `solar-frame-${frame}`,
        sunFrames[frame]
      );

      lastSunFrame = frame;
    }

    sun.rotation = elapsed * 0.012;

    const pulse =
      1 + Math.sin(elapsed * 0.8) * 0.025;

    sun.scale = pulse;

    // Real astronomical directions

    if (actualSky && astronomy) {
      try {
        const vector = astronomy.GeoVector(
          'Sun',
          date,
          true
        );

        sun.position = skyPosition(
          normalized(
            vector.x,
            vector.y,
            vector.z
          )
        );

        sun.show = true;

        if (scene.sun) scene.sun.show = false;
      } catch {
        sun.show = false;

        if (scene.sun) scene.sun.show = true;
      }

      for (const planet of planets) {
        try {
          const vector = astronomy.GeoVector(
            planet.name,
            date,
            true
          );

          planet.billboard.position =
            skyPosition(
              normalized(
                vector.x,
                vector.y,
                vector.z
              )
            );

          planet.billboard.show = true;
        } catch {
          planet.billboard.show = false;
        }
      }
    } else if (actualSky) {
      // Built-in Cesium Sun when ephemeris fails.

      sun.show = false;

      if (scene.sun) scene.sun.show = true;

      for (const planet of planets) {
        planet.billboard.show = false;
      }
    } else {
      // Cinematic positions are illustrative.

      sun.position = scenicSun;
      sun.show = true;

      if (scene.sun) scene.sun.show = false;

      for (const planet of planets) {
        planet.billboard.position =
          planet.cinematicPosition;

        planet.billboard.show = true;
      }
    }

    // Rare constellation event

    const cycle = (elapsed + 17) % 110;

    const fade =
      cycle < 12
        ? Math.sin(cycle / 12 * Math.PI) * 0.42
        : 0;

    constellationMaterial.uniforms.color =
      new C.Color(0.32, 0.7, 1, fade);

    // Real-time orbital speed, not fast animation.

    const seconds = date.getTime() / 1000;

    const orbitRotation =
      C.Transforms.computeTemeToPseudoFixedMatrix(
        julian
      );

    let issPosition = circularOrbit(
      seconds,
      420000,
      51.6,
      92.8 * 60,
      0.8,
      1.6,
      orbitRotation
    );

    if (hasFreshISS()) {
      try {
        const state = satelliteLibrary.propagate(
          issRecord,
          date
        );

        if (state.position) {
          const fixed =
            satelliteLibrary.eciToEcf(
              state.position,
              satelliteLibrary.gstime(date)
            );

          issPosition = new C.Cartesian3(
            fixed.x * 1000,
            fixed.y * 1000,
            fixed.z * 1000
          );
        } else {
          throw new Error('ISS propagation failed');
        }
      } catch {
        issRecord = null;
        publishStatus();
      }
    }

    iss.position = issPosition;

    iss.show = visibleNearLimb(issPosition);

    iss.rotation =
      Math.sin(seconds / 70) * 0.15;

    // Additional small satellites are cinematic.

    for (const sat of smallSatellites) {
      const position = circularOrbit(
        seconds,
        sat.altitude,
        sat.inclination,
        sat.period,
        sat.phase,
        sat.node,
        orbitRotation
      );

      sat.billboard.position = position;

      sat.billboard.show =
        !actualSky && visibleNearLimb(position);

      sat.billboard.rotation =
        Math.sin(seconds / 100 + sat.phase) * 0.2;
    }
  }

  // ==========================================
  // LOAD ASTRONOMICAL DATA
  // ==========================================

  loadLibrary(ASTRONOMY_URL, 'Astronomy')
    .then(library => {
      if (disposed) return;

      astronomy = library;

      publishStatus();
    })
    .catch(error => {
      if (!disposed) {
        console.warn(
          'Astronomy library unavailable:',
          error
        );

        publishStatus();
      }
    });

  void refreshISS();

  issTimer = window.setInterval(() => {
    void refreshISS();
  }, 2 * 3600000);

  publishStatus();

  // Keep the original Earth protected if a space
  // effect encounters an unexpected runtime error.

  removeListener = scene.preRender.addEventListener(
    () => {
      try {
        updateSpace();
      } catch (error) {
        failed = true;

        root.show = false;

        if (scene.sun) {
          scene.sun.show = originalSunVisibility;
        }

        onStatus('Space effects unavailable');

        console.error(
          'Space animation failed:',
          error
        );
      }
    }
  );

  return () => {
    disposed = true;

    abort.abort();

    if (removeListener) {
      removeListener();
    }

    if (issTimer !== undefined) {
      window.clearInterval(issTimer);
    }

    if (!viewer.isDestroyed()) {
      scene.primitives.remove(root);

      if (scene.sun) {
        scene.sun.show = originalSunVisibility;
      }
    }
  };
}

// ============================================
// MAIN EARTH COMPONENT
// ============================================

export default function EarthScene({
  latitude,
  longitude,
}: EarthSceneProps) {
  const containerRef =
    useRef<HTMLDivElement>(null);

  const viewerRef = useRef<any>(null);

  const cloudLayerRef = useRef<any>(null);

  const cloudVisibleRef = useRef(true);

  const initialLocation = useRef({
    latitude,
    longitude,
  });

  const modeRef =
    useRef<SkyMode>('cinematic');

  const [showClouds, setShowClouds] =
    useState(true);

  const [skyMode, setSkyMode] =
    useState<SkyMode>('cinematic');

  const [error, setError] = useState('');

  const [cloudError, setCloudError] =
    useState('');

  const [cloudLabel, setCloudLabel] =
    useState('');

  const [spaceStatus, setSpaceStatus] =
    useState('Initializing deep space...');

  const [retry, setRetry] = useState(0);

  // Cloud visibility

  useEffect(() => {
    cloudVisibleRef.current = showClouds;

    if (cloudLayerRef.current) {
      cloudLayerRef.current.show = showClouds;
    }
  }, [showClouds]);

  // Space mode control

  useEffect(() => {
    modeRef.current = skyMode;
  }, [skyMode]);

  // ==========================================
  // INITIALIZE EXISTING EARTH
  // ==========================================

  useEffect(() => {
    const container = containerRef.current;

    const C = (window as any).Cesium;

    if (!container) return;

    if (!C) {
      setError('3D Earth engine could not load.');
      return;
    }

    const abort = new AbortController();

    let disposed = false;
    let busy = false;

    let timer: number | undefined;

    let viewer: any;

    let removeSpace: (() => void) | undefined;

    setError('');
    setCloudError('');
    setCloudLabel('');

    // Existing realistic cloud system

    async function updateClouds() {
      if (
        disposed ||
        busy ||
        !viewer ||
        viewer.isDestroyed()
      ) {
        return;
      }

      busy = true;

      setCloudError('');

      try {
        const result = await findClouds(
          abort.signal
        );

        if (disposed || viewer.isDestroyed()) {
          return;
        }

        const url =
          URL.createObjectURL(result.blob);

        let provider;

        try {
          provider =
            await C.SingleTileImageryProvider.fromUrl(
              url,
              {
                rectangle:
                  C.Rectangle.fromDegrees(
                    -180, -90, 180, 90
                  ),
                credit: new C.Credit(
                  'Contains modified EUMETSAT data | Live Cloud Maps'
                ),
              }
            );
        } finally {
          URL.revokeObjectURL(url);
        }

        if (disposed || viewer.isDestroyed()) {
          return;
        }

        const next =
          viewer.imageryLayers.addImageryProvider(
            provider
          );

        // Original cloud transparency retained.

        next.alpha = 0.52;

        next.show = cloudVisibleRef.current;

        if (cloudLayerRef.current) {
          viewer.imageryLayers.remove(
            cloudLayerRef.current,
            true
          );
        }

        cloudLayerRef.current = next;

        setCloudLabel(result.label);
      } catch (error) {
        if (!disposed) {
          setCloudError(
            error instanceof Error
              ? error.message
              : String(error)
          );
        }
      } finally {
        busy = false;
      }
    }

    try {
      viewer = new C.Viewer(container, {
        animation: false,
        timeline: false,
        baseLayerPicker: false,
        geocoder: false,
        homeButton: false,
        sceneModePicker: false,
        navigationHelpButton: false,
        fullscreenButton: false,
        selectionIndicator: false,
        infoBox: false,

        baseLayer: false,

        terrainProvider:
          new C.EllipsoidTerrainProvider(),
      });

      viewerRef.current = viewer;

      // ======================================
      // EXISTING EARTH SURFACE
      // ======================================

      C.TileMapServiceImageryProvider.fromUrl(
        C.buildModuleUrl(
          'Assets/Textures/NaturalEarthII'
        )
      ).then((provider: unknown) => {
        if (
          disposed ||
          viewer.isDestroyed()
        ) {
          return;
        }

        const earthLayer =
          viewer.imageryLayers.addImageryProvider(
            provider,
            0
          );

        // Original Earth colors retained.

        earthLayer.brightness = 1.28;
        earthLayer.contrast = 1.18;
        earthLayer.saturation = 1.22;
        earthLayer.gamma = 1.05;
        earthLayer.hue = 0;
      }).catch((error: unknown) => {
        console.error(
          'Earth imagery failed:',
          error
        );

        if (!disposed) {
          setError(
            'Earth imagery could not load.'
          );
        }
      });

      const scene = viewer.scene;

      // Existing day-night lighting

      scene.globe.enableLighting = true;

      scene.globe.showGroundAtmosphere = true;

      scene.globe.dynamicAtmosphereLighting = true;

      scene.globe.dynamicAtmosphereLightingFromSun =
        true;

      scene.backgroundColor = C.Color.BLACK;

      if (scene.sun) {
        scene.sun.show = true;
      }

      if (scene.moon) {
        scene.moon.show = true;
      }

      if (scene.skyBox) {
        scene.skyBox.show = true;
      }

      if (scene.skyAtmosphere) {
        scene.skyAtmosphere.show = true;
      }

      viewer.clock.currentTime =
        C.JulianDate.now();

      viewer.clock.clockStep =
        C.ClockStep.SYSTEM_CLOCK;

      viewer.clock.shouldAnimate = true;

      // Original rendering quality

      viewer.resolutionScale =
        window.innerWidth >= 1024
          ? 1.15
          : 1;

      // Original camera controls

      const controller =
        scene.screenSpaceCameraController;

      controller.enableRotate = true;

      controller.enableZoom = true;

      controller.enableTilt = true;

      controller.enableLook = true;

      controller.minimumZoomDistance = 1000;

      controller.maximumZoomDistance = 50000000;

      controller.inertiaSpin = 0.9;

      controller.inertiaTranslate = 0.9;

      controller.inertiaZoom = 0.8;

      viewer.camera.setView({
        destination: C.Cartesian3.fromDegrees(
          initialLocation.current.longitude,
          initialLocation.current.latitude,
          18000000
        ),
        orientation: {
          heading: 0,
          pitch: -Math.PI / 2,
          roll: 0,
        },
      });

      // ======================================
      // NEW IMMERSIVE SPACE BACKGROUND
      // ======================================

      try {
        removeSpace = installSpaceEnvironment(
          C,
          viewer,
          () => modeRef.current,
          setSpaceStatus
        );
      } catch (error) {
        console.error(
          'Space environment initialization failed:',
          error
        );

        setSpaceStatus(
          'Space effects unavailable'
        );

        if (scene.sun) {
          scene.sun.show = true;
        }
      }

      // Keep existing satellite clouds

      void updateClouds();

      timer = window.setInterval(() => {
        void updateClouds();
      }, CLOUD_INTERVAL);

    } catch (error) {
      console.error(
        'Earth initialization failed:',
        error
      );

      setError(
        'Unable to initialize 3D Earth.'
      );
    }

    // Cleanup

    return () => {
      disposed = true;

      abort.abort();

      if (timer !== undefined) {
        window.clearInterval(timer);
      }

      if (removeSpace) {
        removeSpace();
      }

      cloudLayerRef.current = null;

      viewerRef.current = null;

      if (
        viewer &&
        !viewer.isDestroyed()
      ) {
        viewer.destroy();
      }
    };
  }, [retry]);

  // ==========================================
  // EXISTING CITY SEARCH AND LOCATION MARKER
  // ==========================================

  useEffect(() => {
    initialLocation.current = {
      latitude,
      longitude,
    };

    const C = (window as any).Cesium;

    const viewer = viewerRef.current;

    if (
      !C ||
      !viewer ||
      viewer.isDestroyed()
    ) {
      return;
    }

    viewer.entities.removeAll();

    viewer.entities.add({
      position: C.Cartesian3.fromDegrees(
        longitude,
        latitude
      ),
      point: {
        pixelSize: 10,
        color: C.Color.CYAN,
        outlineColor: C.Color.WHITE,
        outlineWidth: 2,
      },
    });

    viewer.camera.flyTo({
      destination: C.Cartesian3.fromDegrees(
        longitude,
        latitude,
        18000000
      ),
      duration: 1.5,
    });
  }, [latitude, longitude, retry]);

  // ==========================================
  // SPACE INTERFACE
  // ==========================================

  return (
    <div className="relative w-full h-full overflow-hidden bg-black">

      <div
        ref={containerRef}
        className="w-full h-full"
      />

      {/* Space and cloud controls */}

      <div className="absolute top-4 right-4 z-20 flex flex-col sm:flex-row items-end gap-2">

        <button
          type="button"
          aria-pressed={skyMode === 'real'}
          onClick={() =>
            setSkyMode(mode =>
              mode === 'cinematic'
                ? 'real'
                : 'cinematic'
            )
          }
          className="px-3 py-2 rounded-xl border border-cyan-400/30 bg-black/70 backdrop-blur-md text-xs sm:text-sm font-medium text-cyan-200 hover:bg-cyan-500/20 transition-all"
        >
          {skyMode === 'cinematic'
            ? '✦ Cinematic Space'
            : '✦ Real Sky'}
        </button>

        <button
          type="button"
          aria-pressed={showClouds}
          onClick={() =>
            setShowClouds(value => !value)
          }
          className="px-3 py-2 rounded-xl border border-white/20 bg-black/70 backdrop-blur-md text-xs sm:text-sm font-medium text-white hover:bg-cyan-600/40 transition-all"
        >
          {showClouds
            ? '☁ Clouds ON'
            : '☁ Clouds OFF'}
        </button>

      </div>

      {/* Space information */}

      <div className="absolute bottom-9 right-4 z-20 hidden sm:block text-right pointer-events-none">

        <div className="rounded-xl border border-white/10 bg-black/60 backdrop-blur-md px-3 py-2">

          <div className="flex items-center justify-end gap-2">

            <span className="w-1.5 h-1.5 rounded-full bg-cyan-300 animate-pulse" />

            <span className="text-[10px] tracking-widest uppercase text-cyan-300">
              Deep Space Environment
            </span>

          </div>

          <p className="text-[10px] text-white/60 mt-1">
            {spaceStatus}
          </p>

          <p className="text-[10px] text-white/40 mt-1">
            {skyMode === 'cinematic'
              ? 'Illustrative planetary positions'
              : 'Calculated sky directions'}
            {' · Not to scale'}
          </p>

        </div>

      </div>

      {/* Existing satellite cloud information */}

      <div className="absolute bottom-9 left-4 z-20 max-w-[80%] sm:max-w-[45%] pointer-events-none">

        <div className="inline-block rounded-lg bg-black/60 px-3 py-2 text-xs text-white/80">

          {cloudLabel ||
            (cloudError
              ? 'Satellite clouds unavailable'
              : 'Loading satellite clouds...')}

          {cloudLabel && (
            <div className="mt-1 text-[10px] text-white/50">
              Near-real-time satellite imagery
            </div>
          )}

          {cloudError && (
            <div className="mt-1 text-orange-200 break-words">
              {cloudError}
            </div>
          )}

          {cloudError && (
            <button
              type="button"
              className="pointer-events-auto mt-2 underline text-white"
              onClick={() => {
                cloudCache = null;
                setRetry(value => value + 1);
              }}
            >
              Retry clouds
            </button>
          )}

        </div>

      </div>

      {/* Error protection */}

      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-white">
          {error}
        </div>
      )}

    </div>
  );
}
