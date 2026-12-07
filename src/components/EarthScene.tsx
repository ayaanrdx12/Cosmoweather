
import { useEffect, useRef, useState } from 'react';

interface EarthSceneProps {
  latitude: number;
  longitude: number;
}

// Satellite Cloud Data
// Contains modified EUMETSAT data.

const CLOUD_ROOT =
  'https://clouds.matteason.co.uk/images';

const CLOUD_CHECK_INTERVAL = 30 * 60 * 1000;

const CLOUD_SIZES = [
  '4096x2048',
  '2048x1024'
] as const;

type CloudImage = {
  blob: Blob;
  label: string;
};

let cachedCloud: CloudImage | null = null;
let cacheTime = 0;

async function findClouds(
  signal: AbortSignal
): Promise<CloudImage> {

  if (
    cachedCloud &&
    Date.now() - cacheTime < CLOUD_CHECK_INTERVAL
  ) {
    return cachedCloud;
  }

  const failures: string[] = [];

  for (const size of CLOUD_SIZES) {

    if (signal.aborted) {
      throw new Error('Cloud load cancelled');
    }

    const controller = new AbortController();

    const cancel = () => controller.abort();

    signal.addEventListener(
      'abort',
      cancel,
      { once: true }
    );

    if (signal.aborted) cancel();

    const timer = window.setTimeout(
      cancel,
      20000
    );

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
        throw new Error(
          'Cloud server did not return a PNG image'
        );
      }

      const image = await createImageBitmap(blob);

      try {

        if (image.width !== 2 * image.height) {
          throw new Error(
            'Invalid cloud map dimensions'
          );
        }

      } finally {
        image.close();
      }

      if (signal.aborted) {
        throw new Error('Cloud load cancelled');
      }

      cachedCloud = {
        blob,
        label: 'Satellite cloud composite · ' + size,
      };

      cacheTime = Date.now();

      return cachedCloud;

    } catch (e) {

      if (signal.aborted) throw e;

      failures.push(
        e instanceof Error ? e.message : String(e)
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
    failures.join('; ') || 'Cloud map unavailable'
  );
}

export default function EarthScene({
  latitude,
  longitude,
}: EarthSceneProps) {

  const containerRef =
    useRef<HTMLDivElement>(null);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const viewerRef = useRef<any>(null);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const cloudLayerRef = useRef<any>(null);

  const cloudVisibleRef = useRef(true);

  const [error, setError] = useState('');

  const [cloudError, setCloudError] =
    useState('');

  const [cloudLabel, setCloudLabel] =
    useState('');

  const [showClouds, setShowClouds] =
    useState(true);

  const [retry, setRetry] = useState(0);

  // Cloud visibility control

  useEffect(() => {

    cloudVisibleRef.current = showClouds;

    if (cloudLayerRef.current) {

      cloudLayerRef.current.show = showClouds;

    }

  }, [showClouds]);

  // Initialize 3D Earth

  useEffect(() => {

    const container = containerRef.current;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const C = (window as Window & { Cesium?: any }).Cesium;

    if (!container) return;

    if (!C) {

      setError(
        '3D Earth engine could not load.'
      );

      return;
    }

    const abort = new AbortController();

    let disposed = false;
    let busy = false;
    let timer: number | undefined;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let viewer: any;

    setError('');
    setCloudError('');
    setCloudLabel('');

    // Realistic Satellite Cloud Layer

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

        if (
          disposed ||
          viewer.isDestroyed()
        ) {
          return;
        }

        const url = URL.createObjectURL(
          result.blob
        );

        let provider;

        try {

          provider =
            await C.SingleTileImageryProvider.fromUrl(
              url,
              {
                rectangle:
                  C.Rectangle.fromDegrees(
                    -180,
                    -90,
                    180,
                    90
                  ),

                credit: new C.Credit(
                  'Contains modified EUMETSAT data | Live Cloud Maps'
                ),
              }
            );

        } finally {

          URL.revokeObjectURL(url);

        }

        if (
          disposed ||
          viewer.isDestroyed()
        ) {
          return;
        }

        const next =
          viewer.imageryLayers.addImageryProvider(
            provider
          );

        // Balanced transparent cloud layer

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

      } catch (e) {

        if (!disposed) {

          console.error(
            'Satellite cloud update failed',
            e
          );

          setCloudError(
            e instanceof Error
              ? e.message
              : String(e)
          );
        }

      } finally {

        busy = false;

      }
    }

    try {

      // Create Cesium 3D Viewer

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

      // Realistic Earth Surface

      C.TileMapServiceImageryProvider.fromUrl(

        C.buildModuleUrl(
          'Assets/Textures/NaturalEarthII'
        )

      ).then((provider: unknown) => {

        if (
          !disposed &&
          !viewer.isDestroyed()
        ) {

          const earthLayer =
            viewer.imageryLayers.addImageryProvider(
              provider,
              0
            );

          // Premium Earth Color Enhancement

          earthLayer.brightness = 1.28;

          earthLayer.contrast = 1.18;

          earthLayer.saturation = 1.22;

          earthLayer.gamma = 1.05;

          earthLayer.hue = 0.0;

        }

      }).catch((e: unknown) => {

        console.error(
          'Base Earth imagery failed',
          e
        );

        if (!disposed) {

          setError(
            'Earth imagery could not load.'
          );

        }

      });

      const scene = viewer.scene;

      // Realistic Sunlight and Atmosphere

      scene.globe.enableLighting = true;

      scene.globe.showGroundAtmosphere = true;

      scene.globe.dynamicAtmosphereLighting = true;

      scene.globe.dynamicAtmosphereLightingFromSun = true;

      // Deep Space Background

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

      // Real-Time Day and Night

      viewer.clock.currentTime =
        C.JulianDate.now();

      viewer.clock.clockStep =
        C.ClockStep.SYSTEM_CLOCK;

      viewer.clock.shouldAnimate = true;

      // Enhanced Rendering Quality

      viewer.resolutionScale =
        window.innerWidth >= 1024
          ? 1.15
          : 1;

      // Smooth Camera Controls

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

      // Initial Earth Camera Position

      viewer.camera.setView({

        destination: C.Cartesian3.fromDegrees(
          78,
          22,
          18000000
        ),

      });

      // Load Satellite Clouds

      void updateClouds();

      // Check for updated imagery every 30 minutes

      timer = window.setInterval(() => {

        void updateClouds();

      }, CLOUD_CHECK_INTERVAL);

    } catch (e) {

      console.error(
        'Earth initialization failed',
        e
      );

      setError(
        'Unable to initialize 3D Earth.'
      );

    }

    return () => {

      disposed = true;

      abort.abort();

      if (timer !== undefined) {

        window.clearInterval(timer);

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

  // Smooth City Search Animation

  useEffect(() => {

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const C = (window as Window & { Cesium?: any }).Cesium;

    const viewer = viewerRef.current;

    if (
      !C ||
      !viewer ||
      viewer.isDestroyed()
    ) {
      return;
    }

    viewer.entities.removeAll();

    // Selected City Location Marker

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

    // Smooth Camera Movement to Selected City

    viewer.camera.flyTo({

      destination: C.Cartesian3.fromDegrees(
        longitude,
        latitude,
        18000000
      ),

      duration: 1.5,

    });

  }, [latitude, longitude, retry]);

  return (

    <div className="relative w-full h-full overflow-hidden bg-black">

      {/* Interactive 3D Earth */}

      <div
        ref={containerRef}
        className="w-full h-full"
      />

      {/* Cloud Control Button */}

      <button

        type="button"

        aria-pressed={showClouds}

        onClick={() =>
          setShowClouds(v => !v)
        }

        className="absolute top-4 right-4 z-20 px-4 py-2 rounded-xl border border-white/20 bg-black/60 text-sm font-medium text-white hover:bg-cyan-600/40 transition-all"

      >

        {showClouds
          ? '☁ Clouds ON'
          : '☁ Clouds OFF'}

      </button>

      {/* Satellite Data Information */}

      <div className="absolute bottom-9 left-4 right-4 z-20 text-xs text-white/80 pointer-events-none">

        <div className="inline-block rounded-lg bg-black/60 px-3 py-2">

          {cloudLabel ||

            (cloudError
              ? 'Satellite clouds unavailable'
              : 'Loading satellite clouds…')}

          {cloudLabel && (

            <div className="mt-1 text-white/60">

              Near-real-time imagery · typically updated every 3 hours

            </div>

          )}

          {cloudError && (

            <div className="mt-1 text-orange-200 break-words">

              {cloudLabel
                ? 'Previous data retained. '
                : ''}

              {cloudError}

            </div>

          )}

          {cloudError && (

            <button

              type="button"

              className="pointer-events-auto mt-2 underline text-white"

              onClick={() => {

                cacheTime = 0;

                setRetry(v => v + 1);

              }}

            >

              Retry clouds

            </button>

          )}

        </div>

      </div>

      {/* Earth Error Message */}

      {error && (

        <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-white">

          {error}

        </div>

      )}

    </div>

  );

}
