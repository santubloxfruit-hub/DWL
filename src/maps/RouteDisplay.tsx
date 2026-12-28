import {useEffect, useRef} from 'react';
import {useMap, useMapsLibrary} from '@vis.gl/react-google-maps';
import {notifyIfQuotaExceeded} from './quota';

export interface RouteSummary {
  distanceMeters: number;
  durationMillis: number;
}

export interface RouteState {
  loading: boolean;
  error: string | null;
  summary: RouteSummary | null;
}

interface RouteDisplayProps {
  origin: google.maps.LatLngLiteral | null;
  destination: google.maps.LatLngLiteral | null;
  onStateChange: (state: RouteState) => void;
}

type ComputeRoutesPromise = ReturnType<
  typeof google.maps.routes.Route.computeRoutes
>;

function serializePoint(pt: google.maps.LatLngLiteral | null): string {
  if (!pt || pt.lat == null || pt.lng == null) return '';
  return `${pt.lat.toFixed(6)},${pt.lng.toFixed(6)}`;
}

/**
 * Computes and renders driving routes via the modern Routes API JS wrapper
 * (routesLib.Route.computeRoutes). Stores imperative polylines in useRef and
 * deduplicates in-flight requests across React StrictMode remounts.
 */
export function RouteDisplay({
  origin,
  destination,
  onStateChange,
}: RouteDisplayProps) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');

  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{
    key: string;
    promise: ComputeRoutesPromise;
  } | null>(null);
  const originRef = useRef(origin);
  const destinationRef = useRef(destination);
  const onStateChangeRef = useRef(onStateChange);

  useEffect(() => {
    originRef.current = origin;
    destinationRef.current = destination;
    onStateChangeRef.current = onStateChange;
  });

  const originKey = serializePoint(origin);
  const destinationKey = serializePoint(destination);
  const travelMode = 'DRIVING' as const;

  useEffect(() => {
    if (!originKey || !destinationKey) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;
      inFlightRef.current = null;
      onStateChangeRef.current({loading: false, error: null, summary: null});
      return;
    }

    if (!routesLib || !map) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      return;
    }

    const requestKey = `${originKey}->${destinationKey}:${travelMode}`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      return;
    }

    let cancelled = false;
    let activePromise: ComputeRoutesPromise;

    if (inFlightRef.current?.key === requestKey) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;

      if (!originRef.current || !destinationRef.current) return;

      const request: google.maps.routes.ComputeRoutesRequest = {
        origin: originRef.current,
        destination: destinationRef.current,
        travelMode,
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport', 'legs'],
      };

      activePromise = routesLib.Route.computeRoutes(request);
      inFlightRef.current = {key: requestKey, promise: activePromise};
    }

    onStateChangeRef.current({loading: true, error: null, summary: null});

    activePromise
      .then(({routes}) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;

        const primaryRoute = routes?.[0];
        if (!primaryRoute) {
          onStateChangeRef.current({
            loading: false,
            error: 'No se encontró una ruta entre estos puntos.',
            summary: null,
          });
          return;
        }

        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((polyline: google.maps.Polyline) => {
          polyline.setOptions({
            strokeColor: '#2563eb',
            strokeOpacity: 0.92,
            strokeWeight: 6,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, {
            top: 80,
            right: 40,
            bottom: 60,
            left: 380,
          });
        }

        onStateChangeRef.current({
          loading: false,
          error: null,
          summary: {
            distanceMeters: primaryRoute.distanceMeters ?? 0,
            durationMillis: primaryRoute.durationMillis ?? 0,
          },
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        const quotaHit = notifyIfQuotaExceeded(err);
        console.error('Error computing route:', err);
        onStateChangeRef.current({
          loading: false,
          error: quotaHit
            ? 'Se alcanzó el límite de consultas de Google Maps.'
            : 'No se pudo calcular la ruta entre estos puntos.',
          summary: null,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, originKey, destinationKey, travelMode]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
}
