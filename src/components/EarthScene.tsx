
import { useEffect, useRef, useState } from 'react';

interface EarthSceneProps {
  latitude: number;
  longitude: number;
}

// NASA cloud fraction color palette
function createCloudPalette() {
  const palette = new Map<number, number>();

  const groups = [
    [0, 5, 102, 0, 119, 1],
    [6, 11, 183, 15, 141, 1],
    [12, 18, 0, 0, 100, 1],
    [19, 24, 0, 0, 170, 1],
    [25, 30, 0, 0, 255, 1],
    [31, 37, 0, 136, 238, 0],
    [38, 43, 0, 80, 0, 0],
    [44, 49, 0, 136, 0, 0],
    [50, 56, 0, 220, 0, 0],
    [57, 62, 255, 255, 0, 2],
    [63, 68, 240, 190, 64, 2],
    [69, 75, 187, 136, 0, 2],
    [76, 81, 122, 90, 3, 2],
    [82, 87, 110, 0, 0, 2],
    [88, 94, 170, 0, 0, 2],
    [95, 100, 255, 0, 0, 2],
  ];

  for (const [start, end, r, g, b, channel] of groups) {
    for (let value = start; value <= end; value++) {
      const rgb = [r, g, b];
      rgb[channel] += value - start;

      const key =
        (rgb[0] << 16) |
        (rgb[1] << 8) |
        rgb[2];

      palette.set(key, value);
    }
  }

  return palette;
}

const cloudPalette = createCloudPalette();

export default function EarthScene({
  latitude,
  longitude,
}: EarthSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const cloudLayerRef = useRef<any>(null);

  const cloudVisibleRef = useRef(true);

  const [error, setError] = useState('');
  const [cloudError, setCloudError] = useState('');
  const [showClouds, setShowClouds] = useState(true);
  const [cloudDate, setCloudDate] = useState('');

  useEffect(() => {
    cloudVisibleRef.current = showClouds;

    if (cloudLayerRef.current) {
      cloudLayerRef.current.show = showClouds;
    }
  }, [showClouds]);

  useEffect(() => {
    const container = containerRef.current;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const C = (window as Window & { Cesium?: any }).Cesium;

    if (!container) return;

    if (!C) {
      setError('3D Earth engine could not load.');
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let viewer: any;

    let disposed = false;
    let refreshTimer: number | undefined;
    let refreshing = false;

    const abortController = new AbortController();

    setError('');
    setCloudError('');
    setCloudDate('');

    async function loadClouds() {
      if (disposed || refreshing) return;

      refreshing = true;

      try {
        for (let daysAgo = 1; daysAgo <= 4; daysAgo++) {
          const date = new Date(
            Date.now() - daysAgo * 86400000
          ).toISOString().slice(0, 10);

          try {
            const params = new URLSearchParams({
              SERVICE: 'WMS',
              VERSION: '1.3.0',
              REQUEST: 'GetMap',
              LAYERS: 'MODIS_Terra_Cloud_Fraction_Day',
              STYLES: '',
              CRS: 'EPSG:4326',
              BBOX: '-90,-180,90,180',
              WIDTH: '2048',
              HEIGHT: '1024',
              FORMAT: 'image/png',
              TRANSPARENT: 'TRUE',
              TIME: date,
            });

            const response = await fetch(
              'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?' +
                params.toString(),
              { signal: abortController.signal }
            );

            if (!response.ok) continue;

            const blob = await response.blob();
            const image = await createImageBitmap(blob);

            if (disposed) {
              image.close();
              return;
            }

            const canvas = document.createElement('canvas');

            canvas.width = image.width;
            canvas.height = image.height;

            const ctx = canvas.getContext('2d');

            if (!ctx) {
              image.close();
              continue;
            }

            ctx.drawImage(image, 0, 0);
            image.close();

            const pixels = ctx.getImageData(
              0,
              0,
              canvas.width,
              canvas.height
            );

            const p = pixels.data;
            let validPixels = 0;

            // Convert NASA colored cloud data
            // into transparent white clouds
            for (let i = 0; i < p.length; i += 4) {
              const key =
                (p[i] << 16) |
                (p[i + 1] << 8) |
                p[i + 2];

              const cloud = cloudPalette.get(key);

              if (p[i + 3] === 0 || cloud === undefined) {
                p[i + 3] = 0;
                continue;
              }

              validPixels++;

              p[i] = 255;
              p[i + 1] = 255;
              p[i + 2] = 255;

              p[i + 3] = Math.round(
                Math.pow(cloud / 100, 1.4) * 235
              );
            }

            if (validPixels === 0) continue;

            ctx.putImageData(pixels, 0, 0);

            const provider =
              await C.SingleTileImageryProvider.fromUrl(
                canvas.toDataURL('image/png'),
                {
                  rectangle: C.Rectangle.fromDegrees(
                    -180, -90, 180, 90
                  ),
                  credit: new C.Credit(
                    'NASA GIBS / MODIS Terra'
                  ),
                }
              );

            if (disposed || viewer.isDestroyed()) return;

            const newLayer =
              viewer.imageryLayers.addImageryProvider(
                provider
              );

            newLayer.alpha = 0.85;
            newLayer.show = cloudVisibleRef.current;

            if (cloudLayerRef.current) {
              viewer.imageryLayers.remove(
                cloudLayerRef.current,
                true
              );
            }

            cloudLayerRef.current = newLayer;

            setCloudDate(date);
            setCloudError('');

            return;

          } catch (err) {
            if (disposed) return;
            console.warn('Cloud data unavailable:', err);
          }
        }

        if (!disposed) {
          setCloudError(
            'Satellite cloud update unavailable.'
          );
        }

      } finally {
        refreshing = false;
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

      C.TileMapServiceImageryProvider.fromUrl(
        C.buildModuleUrl(
          'Assets/Textures/NaturalEarthII'
        )
      ).then((provider: unknown) => {
        if (!disposed && !viewer.isDestroyed()) {
          viewer.imageryLayers.addImageryProvider(
            provider,
            0
          );

          void loadClouds();
        }
      }).catch(() => {
        if (!disposed) {
          setError('Earth imagery could not load.');
        }
      });

      // Realistic atmosphere and sunlight
      viewer.scene.globe.enableLighting = true;
      viewer.scene.globe.showGroundAtmosphere = true;
      viewer.scene.globe.dynamicAtmosphereLighting = true;
      viewer.scene.globe.dynamicAtmosphereLightingFromSun = true;

      viewer.scene.backgroundColor =
        C.Color.fromCssColorString('#000000');

      if (viewer.scene.sun) {
        viewer.scene.sun.show = true;
      }

      if (viewer.scene.moon) {
        viewer.scene.moon.show = true;
      }

      if (viewer.scene.skyBox) {
        viewer.scene.skyBox.show = true;
      }

      if (viewer.scene.skyAtmosphere) {
        viewer.scene.skyAtmosphere.show = true;
      }

      // Real-time day and night
      viewer.clock.currentTime = C.JulianDate.now();
      viewer.clock.clockStep = C.ClockStep.SYSTEM_CLOCK;
      viewer.clock.shouldAnimate = true;

      viewer.resolutionScale = 1;

      const controller =
        viewer.scene.screenSpaceCameraController;

      controller.enableRotate = true;
      controller.enableZoom = true;
      controller.enableTilt = true;
      controller.enableLook = true;

      controller.minimumZoomDistance = 1000;
      controller.maximumZoomDistance = 50000000;

      controller.inertiaSpin = 0.9;
      controller.inertiaTranslate = 0.9;
      controller.inertiaZoom = 0.8;

      // Camera position
      viewer.camera.setView({
        destination: C.Cartesian3.fromDegrees(
          longitude,
          latitude,
          18000000
        ),
      });

      // Selected location marker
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

      // Check for updated cloud data every 30 minutes
      refreshTimer = window.setInterval(() => {
        void loadClouds();
      }, 30 * 60 * 1000);

    } catch (err) {
      console.error('Earth initialization failed:', err);
      setError('Unable to initialize 3D Earth.');
    }

    return () => {
      disposed = true;
      abortController.abort();

      if (refreshTimer !== undefined) {
        window.clearInterval(refreshTimer);
      }

      cloudLayerRef.current = null;

      if (viewer && !viewer.isDestroyed()) {
        viewer.destroy();
      }
    };

  }, [latitude, longitude]);

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        background: '#000000',
        overflow: 'hidden',
      }}
    >
      <div
        ref={containerRef}
        style={{
          width: '100%',
          height: '100%',
        }}
      />

      {/* Cloud toggle button */}
      <button
        type="button"
        onClick={() => setShowClouds(v => !v)}
        className="absolute top-4 right-4 z-20
        px-4 py-2 rounded-xl border border-white/20
        bg-black/60 backdrop-blur-md text-sm
        font-medium text-white hover:bg-cyan-600/40
        transition-all"
      >
        {showClouds ? '☁ Clouds ON' : '☁ Clouds OFF'}
      </button>

      {/* Satellite information */}
      <div className="absolute bottom-9 left-4 z-20
        rounded-lg bg-black/50 backdrop-blur-md
        px-3 py-2 text-xs text-white/80
        pointer-events-none">

        {cloudDate
          ? `NASA Satellite Clouds · ${cloudDate}`
          : cloudError || 'Loading satellite clouds...'}

        {cloudDate && cloudError && (
          <div>Showing previous available data</div>
        )}
      </div>

      {error && (
        <div className="absolute inset-0 flex
          items-center justify-center
          bg-black/70 text-white">
          {error}
        </div>
      )}
    </div>
  );
}
