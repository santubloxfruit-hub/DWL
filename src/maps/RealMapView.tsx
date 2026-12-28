import {useCallback, useEffect, useState} from 'react';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  type MapMouseEvent,
  Pin,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  ArrowLeft,
  ArrowUpDown,
  LocateFixed,
  Navigation,
  Route,
  Trash2,
} from 'lucide-react';
import {
  PlaceSearchInput,
  type SelectedEndpoint,
} from './PlaceSearchInput';
import {RouteDisplay, type RouteState} from './RouteDisplay';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string) || '';
const INITIAL_CENTER: google.maps.LatLngLiteral = {lat: 40.0, lng: -3.5};
const INITIAL_ZOOM = 5;

type MapTypeOption = 'roadmap' | 'terrain' | 'satellite' | 'hybrid';

const MAP_TYPES: Array<{id: MapTypeOption; label: string}> = [
  {id: 'roadmap', label: 'Mapa'},
  {id: 'terrain', label: 'Relieve'},
  {id: 'satellite', label: 'Satélite'},
  {id: 'hybrid', label: 'Híbrido'},
];

interface CameraControllerProps {
  focusTarget: {
    location: google.maps.LatLngLiteral;
    viewport?: google.maps.LatLngBounds;
    seq: number;
  } | null;
}

function CameraController({focusTarget}: CameraControllerProps) {
  const map = useMap();
  const seq = focusTarget?.seq ?? 0;

  useEffect(() => {
    if (!map || !focusTarget) return;
    if (focusTarget.viewport) {
      map.fitBounds(focusTarget.viewport, {
        top: 80,
        right: 40,
        bottom: 60,
        left: 380,
      });
    } else {
      map.panTo(focusTarget.location);
      if ((map.getZoom() ?? 0) < 12) map.setZoom(12);
    }
  }, [map, seq, focusTarget]);

  return null;
}

function formatDuration(ms: number): string {
  const totalMins = Math.max(1, Math.round(ms / 60000));
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

function formatCoords(pt: google.maps.LatLngLiteral): string {
  return `${pt.lat.toFixed(4)}, ${pt.lng.toFixed(4)}`;
}

interface RealMapViewProps {
  onBackToSim: () => void;
}

/**
 * Interactive real-world route explorer backed by Google Maps Platform:
 * Maps JavaScript API, AdvancedMarker, Places API (New), and Routes API.
 */
export function RealMapView({onBackToSim}: RealMapViewProps) {
  const [mapTypeId, setMapTypeId] = useState<MapTypeOption>('terrain');
  const [origin, setOrigin] = useState<SelectedEndpoint | null>(null);
  const [destination, setDestination] = useState<SelectedEndpoint | null>(null);
  const [userPos, setUserPos] = useState<google.maps.LatLngLiteral | null>(null);
  const [pickMode, setPickMode] = useState<'origin' | 'destination'>('origin');
  const [geoMessage, setGeoMessage] = useState<string | null>(null);
  const [routeState, setRouteState] = useState<RouteState>({
    loading: false,
    error: null,
    summary: null,
  });
  const [focusTarget, setFocusTarget] = useState<{
    location: google.maps.LatLngLiteral;
    viewport?: google.maps.LatLngBounds;
    seq: number;
  } | null>(null);

  const handleOriginSelect = useCallback((ep: SelectedEndpoint | null) => {
    setOrigin(ep);
    if (ep) {
      setFocusTarget((prev) => ({
        location: ep.location,
        viewport: ep.viewport,
        seq: (prev?.seq ?? 0) + 1,
      }));
      setPickMode('destination');
    }
  }, []);

  const handleDestinationSelect = useCallback((ep: SelectedEndpoint | null) => {
    setDestination(ep);
    if (ep) {
      setFocusTarget((prev) => ({
        location: ep.location,
        viewport: ep.viewport,
        seq: (prev?.seq ?? 0) + 1,
      }));
    }
  }, []);

  const handleMapClick = useCallback(
    (e: MapMouseEvent) => {
      const latLng = e.detail.latLng;
      if (!latLng) return;
      const point: google.maps.LatLngLiteral = {
        lat: latLng.lat,
        lng: latLng.lng,
      };
      const ep: SelectedEndpoint = {
        label: formatCoords(point),
        location: point,
      };
      if (pickMode === 'origin' || !origin) {
        setOrigin(ep);
        setPickMode('destination');
      } else {
        setDestination(ep);
      }
    },
    [pickMode, origin]
  );

  const handleSwap = useCallback(() => {
    setOrigin(destination);
    setDestination(origin);
  }, [origin, destination]);

  const handleClear = useCallback(() => {
    setOrigin(null);
    setDestination(null);
    setPickMode('origin');
    setGeoMessage(null);
  }, []);

  const handleLocateMe = useCallback(() => {
    if (!navigator.geolocation) {
      setGeoMessage('Tu navegador no admite geolocalización.');
      return;
    }
    setGeoMessage('Solicitando tu ubicación...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const loc: google.maps.LatLngLiteral = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setUserPos(loc);
        setGeoMessage(null);
        setFocusTarget((prev) => ({
          location: loc,
          seq: (prev?.seq ?? 0) + 1,
        }));
        if (!origin) {
          setOrigin({label: 'Mi ubicación', location: loc});
          setPickMode('destination');
        }
      },
      () => {
        setGeoMessage('Permiso de ubicación denegado o no disponible.');
      },
      {enableHighAccuracy: true, timeout: 10000}
    );
  }, [origin]);

  if (!MAPS_API_KEY) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-[#0c1218] text-white p-6 text-center gap-4">
        <p className="text-base font-semibold">
          Google Maps aún no está configurado
        </p>
        <p className="text-sm text-slate-300 max-w-md">
          Falta la clave <code className="text-blue-300">VITE_GOOGLE_MAPS_API_KEY</code> en el entorno de la aplicación.
        </p>
        <button
          type="button"
          onClick={onBackToSim}
          className="inline-flex items-center gap-2 rounded-lg bg-[#1558d6] hover:bg-[#1c64ec] px-4 py-2 text-sm font-semibold cursor-pointer">
          <ArrowLeft className="w-4 h-4" />
          Volver al simulador
        </button>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full bg-[#0c1218] overflow-hidden">
      <APIProvider apiKey={MAPS_API_KEY} language="es">
        <GoogleMap
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          defaultCenter={INITIAL_CENTER}
          defaultZoom={INITIAL_ZOOM}
          mapTypeId={mapTypeId}
          gestureHandling="greedy"
          streetViewControl={true}
          fullscreenControl={false}
          mapTypeControl={false}
          onClick={handleMapClick}
          style={{width: '100%', height: '100%'}}>
          <CameraController focusTarget={focusTarget} />

          {origin && (
            <AdvancedMarker position={origin.location} title="Origen">
              <Pin
                background="#1558d6"
                borderColor="#ffffff"
                glyphColor="#ffffff"
                glyphText="A"
              />
            </AdvancedMarker>
          )}

          {destination && (
            <AdvancedMarker position={destination.location} title="Destino">
              <Pin
                background="#c41e1e"
                borderColor="#ffffff"
                glyphColor="#ffffff"
                glyphText="B"
              />
            </AdvancedMarker>
          )}

          {userPos && (
            <AdvancedMarker position={userPos} title="Tu ubicación">
              <div className="w-4 h-4 rounded-full bg-[#22c55e] border-2 border-white shadow-lg" />
            </AdvancedMarker>
          )}

          <RouteDisplay
            origin={origin?.location ?? null}
            destination={destination?.location ?? null}
            onStateChange={setRouteState}
          />
        </GoogleMap>

        {/* Floating route planner panel matching Ruta libre dark slate aesthetic */}
        <aside className="absolute left-3 top-3 bottom-3 w-[min(330px,calc(100vw-24px))] pointer-events-none flex flex-col justify-between gap-2 z-20">
          <div className="pointer-events-auto rounded-2xl border border-white/15 bg-[#0c1218]/92 backdrop-blur-md p-4 text-white shadow-2xl flex flex-col gap-3 max-h-full overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Route className="w-5 h-5 text-[#3b82f6]" />
                <h2 className="text-sm font-bold tracking-wide">
                  Rutas reales
                </h2>
              </div>
              <button
                type="button"
                onClick={onBackToSim}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1b2630] hover:bg-[#253442] border border-white/20 px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer">
                <ArrowLeft className="w-3.5 h-3.5" />
                Simulador
              </button>
            </div>

            <div className="flex flex-col gap-2">
              <PlaceSearchInput
                placeholder="Buscar origen o pulsa en el mapa"
                accentColor="#3b82f6"
                value={origin}
                activePick={pickMode === 'origin'}
                onFocusPick={() => setPickMode('origin')}
                onSelect={handleOriginSelect}
              />
              <PlaceSearchInput
                placeholder="Buscar destino o pulsa en el mapa"
                accentColor="#ef4444"
                value={destination}
                activePick={pickMode === 'destination'}
                onFocusPick={() => setPickMode('destination')}
                onSelect={handleDestinationSelect}
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleLocateMe}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1558d6] hover:bg-[#1d66f0] px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer">
                <LocateFixed className="w-3.5 h-3.5" />
                Mi ubicación
              </button>
              <button
                type="button"
                onClick={handleSwap}
                disabled={!origin && !destination}
                title="Invertir origen y destino"
                className="inline-flex items-center justify-center rounded-lg bg-[#1b2630] hover:bg-[#253442] disabled:opacity-40 border border-white/15 px-2.5 py-2 text-xs cursor-pointer">
                <ArrowUpDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleClear}
                disabled={!origin && !destination}
                title="Limpiar ruta"
                className="inline-flex items-center justify-center rounded-lg bg-[#1b2630] hover:bg-[#253442] disabled:opacity-40 border border-white/15 px-2.5 py-2 text-xs cursor-pointer">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            {geoMessage && (
              <p className="text-[11px] text-slate-300">{geoMessage}</p>
            )}

            <p className="text-[11px] text-slate-400 leading-snug">
              Toca el mapa para fijar el punto{' '}
              <strong className="text-slate-200">
                {pickMode === 'origin' ? 'A (origen)' : 'B (destino)'}
              </strong>{' '}
              o usa el buscador.
            </p>

            {routeState.loading && (
              <div className="rounded-xl bg-[#141d26] border border-white/10 p-3 text-xs text-slate-300">
                Calculando ruta...
              </div>
            )}

            {routeState.error && (
              <div
                role="alert"
                className="rounded-xl bg-amber-950/60 border border-amber-500/40 p-3 text-xs text-amber-200">
                {routeState.error}
              </div>
            )}

            {routeState.summary && (
              <div className="rounded-xl bg-[#141d26] border border-[#3b82f6]/40 p-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-slate-400">
                    Distancia
                  </p>
                  <p className="text-lg font-bold text-white">
                    {(routeState.summary.distanceMeters / 1000).toFixed(1)} km
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] uppercase tracking-wider text-slate-400">
                    Tiempo est.
                  </p>
                  <p className="text-lg font-bold text-[#60a5fa] flex items-center justify-end gap-1">
                    <Navigation className="w-4 h-4" />
                    {formatDuration(routeState.summary.durationMillis)}
                  </p>
                </div>
              </div>
            )}

            <div className="pt-1 border-t border-white/10 flex flex-col gap-2">
              <div className="grid grid-cols-4 gap-1">
                {MAP_TYPES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setMapTypeId(t.id)}
                    className={`rounded-md px-1.5 py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                      mapTypeId === t.id
                        ? 'bg-[#1558d6] text-white'
                        : 'bg-[#1b2630] text-slate-300 hover:bg-[#253442]'
                    }`}>
                    {t.label}
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-slate-400 leading-tight">
                Usa Google Maps sujeto a las{' '}
                <a
                  href="https://maps.google.com/help/terms_maps/?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-slate-200">
                  Condiciones de usuario final de Google Maps
                </a>
                .
              </p>
            </div>
          </div>
        </aside>
      </APIProvider>
    </div>
  );
}
