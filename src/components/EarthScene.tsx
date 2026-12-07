import { useEffect, useRef, useState } from 'react';

interface EarthSceneProps {
  latitude: number;
  longitude: number;
}

type CloudImage = { canvas: HTMLCanvasElement; label: string };
const GIBS = 'https://gibs.earthdata.nasa.gov';
const SATELLITES = ['Terra', 'Aqua'] as const;

// NASA MODIS Cloud Fraction (0–100%) RGB legend.
const groups = [
  [0,5,102,0,119,1], [6,11,183,15,141,1],
  [12,18,0,0,100,1], [19,24,0,0,170,1], [25,30,0,0,255,1],
  [31,37,0,136,238,0], [38,43,0,80,0,0], [44,49,0,136,0,0],
  [50,56,0,220,0,0], [57,62,255,255,0,2], [63,68,240,190,64,2],
  [69,75,187,136,0,2], [76,81,122,90,3,2], [82,87,110,0,0,2],
  [88,94,170,0,0,2], [95,100,255,0,0,2],
];
const palette = new Map<number, number>();
for (const [start,end,r,g,b,channel] of groups) {
  for (let v = start; v <= end; v++) {
    const rgb = [r,g,b];
    rgb[channel] += v-start;
    palette.set((rgb[0]<<16)|(rgb[1]<<8)|rgb[2], v);
  }
}

async function getImage(url: string, signal: AbortSignal): Promise<ImageBitmap> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal.aborted) abort();
  signal.addEventListener('abort', abort, { once: true });
  const timer = window.setTimeout(abort, 12000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`NASA HTTP ${res.status}`);
    const blob = await res.blob();
    if (!blob.type.startsWith('image/')) {
      throw new Error(`NASA returned ${blob.type || 'unknown content'} instead of an image`);
    }
    return await createImageBitmap(blob, { colorSpaceConversion: 'none' });
  } finally {
    window.clearTimeout(timer);
    signal.removeEventListener('abort', abort);
  }
}

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

// Convert only recognized scientific colors to white, retaining transparency.
function whitenClouds(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D) {
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const p = pixels.data;
  const memo = new Map<number, number>();
  let valid = 0;
  let cloudy = 0;
  for (let i = 0; i < p.length; i += 4) {
    if (p[i+3] === 0) continue;
    const r = p[i], g = p[i+1], b = p[i+2];
    const key = (r<<16)|(g<<8)|b;
    let value = palette.get(key);
    // Allow minor PNG/canvas color rounding, never turn arbitrary land into clouds.
    if (value === undefined) {
      value = memo.get(key);
      if (value === undefined) {
        let best = 25;
        value = -1;
        for (const [k, v] of palette) {
          const d = (r-(k>>16))**2 + (g-((k>>8)&255))**2 + (b-(k&255))**2;
          if (d < best) { best = d; value = v; }
        }
        if (memo.size < 8192) memo.set(key, value);
      }
    }
    if (value < 0) { p[i+3] = 0; continue; }
    valid++;
    if (value > 5) cloudy++;
    const sourceAlpha = p[i+3]/255;
    p[i] = p[i+1] = p[i+2] = 255;
    p[i+3] = Math.round(Math.pow(value/100, 1.25)*245*sourceAlpha);
  }
  if (valid < canvas.width*canvas.height*0.01 || cloudy === 0) {
    throw new Error('No usable MODIS cloud pixels in response');
  }
  ctx.putImageData(pixels, 0, 0);
  return canvas;
}

async function wmsCloud(layer: string, date: string | null, signal: AbortSignal) {
  const params = new URLSearchParams({
    SERVICE:'WMS', VERSION:'1.1.1', REQUEST:'GetMap', LAYERS:layer,
    STYLES:'', SRS:'EPSG:4326', BBOX:'-180,-90,180,90',
    WIDTH:'1024', HEIGHT:'512', FORMAT:'image/png', TRANSPARENT:'TRUE',
  });
  if (date) params.set('TIME',date);
  const image = await getImage(`${GIBS}/wms/epsg4326/best/wms.cgi?${params}`, signal);
  try {
    const { canvas, ctx } = makeCanvas(image.width,image.height);
    ctx.drawImage(image,0,0);
    return whitenClouds(canvas,ctx);
  } finally { image.close(); }
}

// Independent WMTS fallback: at level 1 each 512px tile spans 144 degrees.
// Crop the NASA tile grid to the actual 360 x 180 degree Earth rectangle.
async function wmtsCloud(layer: string, date: string | null, signal: AbortSignal) {
  const { canvas, ctx } = makeCanvas(1280,640);
  const base = `${GIBS}/wmts/epsg4326/best/${layer}/default/${date || 'default'}/2km/1`;
  const tiles = Array.from({ length: 6 }, (_,i) => ({ x:i%3, y:Math.floor(i/3) }));
  const results = await Promise.allSettled(tiles.map(async ({x,y}) => {
    const img = await getImage(`${base}/${y}/${x}.png`,signal);
    try { ctx.drawImage(img,x*512,y*512); } finally { img.close(); }
  }));
  if (!results.some(r=>r.status==='fulfilled')) {
    throw new Error('NASA WMTS tiles unavailable');
  }
  return whitenClouds(canvas,ctx);
}

let cachedCloud: CloudImage | null = null;
let cacheTime = 0;

async function findClouds(signal: AbortSignal): Promise<CloudImage> {
  if (cachedCloud && Date.now()-cacheTime < 30*60*1000) return cachedCloud;
  const dateFor = (ago: number) => new Date(Date.now()-ago*86400000).toISOString().slice(0,10);
  // Try recent dated products first, then let NASA select its default date.
  const attempts = [dateFor(1), dateFor(2), null];
  const failures: string[] = [];
  // Prefer WMS; if it fails, try separately hosted tiled imagery.
  for (const method of [wmsCloud, wmtsCloud]) {
    for (const date of attempts) {
      for (const satellite of SATELLITES) {
        if (signal.aborted) throw new Error('Cloud load cancelled');
        try {
          const canvas = await method(`MODIS_${satellite}_Cloud_Fraction_Day`,date,signal);
          const label = `NASA ${satellite} · ${date ? `Requested ${date} UTC` : 'Default observation (date not verified)'}`;
          cachedCloud = { canvas, label };
          cacheTime = Date.now();
          return cachedCloud;
        } catch (e) {
          if (signal.aborted) throw e;
          const message = e instanceof Error ? e.message : String(e);
          failures.push(message);
          console.warn('Cloud attempt failed', method.name, satellite, date, message);
        }
      }
    }
  }
  throw new Error([...new Set(failures)].join('; ') || 'No usable NASA cloud imagery');
}

export default function EarthScene({ latitude, longitude }: EarthSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  // Cesium is loaded by the existing index.html script.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const viewerRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const cloudLayerRef = useRef<any>(null);
  const cloudVisibleRef = useRef(true);
  const [error,setError] = useState('');
  const [cloudError,setCloudError] = useState('');
  const [cloudLabel,setCloudLabel] = useState('');
  const [showClouds,setShowClouds] = useState(true);
  const [retry,setRetry] = useState(0);

  useEffect(() => {
    cloudVisibleRef.current = showClouds;
    if (cloudLayerRef.current) cloudLayerRef.current.show = showClouds;
  },[showClouds]);

  useEffect(() => {
    const container = containerRef.current;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const C = (window as Window & { Cesium?: any }).Cesium;
    if (!container) return;
    if (!C) { setError('3D Earth engine could not load.'); return; }
    const abort = new AbortController();
    let disposed = false;
    let busy = false;
    let timer: number | undefined;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let viewer: any;
    setError(''); setCloudError(''); setCloudLabel('');

    async function updateClouds() {
      if (disposed || busy || !viewer || viewer.isDestroyed()) return;
      busy = true;
      setCloudError('');
      try {
        const result = await findClouds(abort.signal);
        if (disposed || viewer.isDestroyed()) return;
        const provider = await C.SingleTileImageryProvider.fromUrl(result.canvas.toDataURL('image/png'), {
          rectangle:C.Rectangle.fromDegrees(-180,-90,180,90),
          credit:new C.Credit('NASA GIBS / MODIS Cloud Fraction'),
        });
        if (disposed || viewer.isDestroyed()) return;
        const next = viewer.imageryLayers.addImageryProvider(provider);
        next.alpha = 0.9;
        next.show = cloudVisibleRef.current;
        if (cloudLayerRef.current) viewer.imageryLayers.remove(cloudLayerRef.current,true);
        cloudLayerRef.current = next;
        setCloudLabel(result.label);
      } catch (e) {
        if (!disposed) {
          console.error('Satellite cloud update failed',e);
          setCloudError(e instanceof Error ? e.message : String(e));
        }
      } finally { busy = false; }
    }

    try {
      viewer = new C.Viewer(container, {
        animation:false, timeline:false, baseLayerPicker:false, geocoder:false,
        homeButton:false, sceneModePicker:false, navigationHelpButton:false,
        fullscreenButton:false, selectionIndicator:false, infoBox:false,
        baseLayer:false, terrainProvider:new C.EllipsoidTerrainProvider(),
      });
      viewerRef.current = viewer;
      C.TileMapServiceImageryProvider.fromUrl(C.buildModuleUrl('Assets/Textures/NaturalEarthII'))
        .then((provider: unknown) => {
          if (!disposed && !viewer.isDestroyed()) {
            viewer.imageryLayers.addImageryProvider(provider,0);
          }
        }).catch((e: unknown) => {
          console.error('Base Earth imagery failed',e);
          if (!disposed) setError('Earth imagery could not load.');
        });
      const scene = viewer.scene;
      scene.globe.enableLighting = true;
      scene.globe.showGroundAtmosphere = true;
      scene.globe.dynamicAtmosphereLighting = true;
      scene.globe.dynamicAtmosphereLightingFromSun = true;
      scene.backgroundColor = C.Color.BLACK;
      if (scene.sun) scene.sun.show = true;
      if (scene.moon) scene.moon.show = true;
      if (scene.skyBox) scene.skyBox.show = true;
      if (scene.skyAtmosphere) scene.skyAtmosphere.show = true;
      viewer.clock.currentTime = C.JulianDate.now();
      viewer.clock.clockStep = C.ClockStep.SYSTEM_CLOCK;
      viewer.clock.shouldAnimate = true;
      viewer.resolutionScale = 1;
      const controller = scene.screenSpaceCameraController;
      controller.enableRotate = controller.enableZoom = controller.enableTilt = controller.enableLook = true;
      controller.minimumZoomDistance = 1000;
      controller.maximumZoomDistance = 50000000;
      controller.inertiaSpin = 0.9;
      controller.inertiaTranslate = 0.9;
      controller.inertiaZoom = 0.8;
      viewer.camera.setView({ destination:C.Cartesian3.fromDegrees(78,22,18000000) });
      void updateClouds();
      timer = window.setInterval(()=>{ void updateClouds(); },30*60*1000);
    } catch(e) {
      console.error('Earth initialization failed',e);
      setError('Unable to initialize 3D Earth.');
    }
    return () => {
      disposed = true;
      abort.abort();
      if (timer !== undefined) window.clearInterval(timer);
      cloudLayerRef.current = null;
      viewerRef.current = null;
      if (viewer && !viewer.isDestroyed()) viewer.destroy();
    };
  },[retry]);

  // Update the location without destroying the globe when a city changes.
  useEffect(()=>{
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const C = (window as Window & { Cesium?: any }).Cesium;
    const viewer = viewerRef.current;
    if (!C || !viewer || viewer.isDestroyed()) return;
    viewer.entities.removeAll();
    viewer.entities.add({
      position:C.Cartesian3.fromDegrees(longitude,latitude),
      point:{ pixelSize:10,color:C.Color.CYAN,outlineColor:C.Color.WHITE,outlineWidth:2 },
    });
    viewer.camera.flyTo({destination:C.Cartesian3.fromDegrees(longitude,latitude,18000000),duration:1.5});
  },[latitude,longitude,retry]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-black">
      <div ref={containerRef} className="w-full h-full" />
      <button type="button" aria-pressed={showClouds} onClick={()=>setShowClouds(v=>!v)}
        className="absolute top-4 right-4 z-20 px-4 py-2 rounded-xl border border-white/20 bg-black/60 text-sm font-medium text-white hover:bg-cyan-600/40 transition-all">
        {showClouds ? '☁ Clouds ON' : '☁ Clouds OFF'}
      </button>
      <div className="absolute bottom-9 left-4 right-4 z-20 text-xs text-white/80 pointer-events-none">
        <div className="inline-block rounded-lg bg-black/60 px-3 py-2">
          {cloudLabel || (cloudError ? 'Satellite clouds unavailable' : 'Loading satellite clouds…')}
          {cloudError && <div className="mt-1 text-orange-200 break-words">{cloudLabel ? 'Previous data retained. ' : ''}{cloudError}</div>}
          {cloudError && <button type="button" className="pointer-events-auto mt-2 underline text-white" onClick={()=>{cacheTime=0;setRetry(v=>v+1);}}>Retry clouds</button>}
        </div>
      </div>
      {error && <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-white">{error}</div>}
    </div>
  );
}
