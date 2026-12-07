
import { useEffect, useRef, useState } from 'react';

interface EarthSceneProps {
  latitude: number;
  longitude: number;
}

export default function EarthScene({
  latitude,
  longitude,
}: EarthSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const container = containerRef.current;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const C = (window as Window & { Cesium?: any }).Cesium;

    if (!container) return;

    if (!C) {
      setError('3D Earth engine could not load.');
      return;
    }

    setError('');

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let viewer: any;
    let disposed = false;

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
        terrainProvider: new C.EllipsoidTerrainProvider(),
      });

      C.TileMapServiceImageryProvider.fromUrl(
        C.buildModuleUrl('Assets/Textures/NaturalEarthII')
      ).then((provider: unknown) => {
        if (!disposed && !viewer.isDestroyed()) {
          viewer.imageryLayers.addImageryProvider(provider);
        }
      }).catch(() => {
        if (!disposed) {
          setError('Earth imagery could not load.');
        }
      });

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

      viewer.clock.currentTime = C.JulianDate.now();
      viewer.clock.multiplier = 1;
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

      viewer.camera.setView({
        destination: C.Cartesian3.fromDegrees(
          longitude,
          latitude,
          18000000
        ),
      });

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

    } catch (err) {
      console.error('Earth initialization failed:', err);
      setError('Unable to initialize 3D Earth.');
    }

    return () => {
      disposed = true;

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

      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-white">
          {error}
        </div>
      )}
    </div>
  );
}
