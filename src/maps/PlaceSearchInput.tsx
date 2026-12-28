import {type FormEvent, useCallback, useEffect, useState} from 'react';
import {useMapsLibrary} from '@vis.gl/react-google-maps';
import {Loader2, MapPin, X} from 'lucide-react';
import {useAutocompleteSuggestions} from './useAutocompleteSuggestions';
import {notifyIfQuotaExceeded} from './quota';

export interface SelectedEndpoint {
  label: string;
  location: google.maps.LatLngLiteral;
  viewport?: google.maps.LatLngBounds;
}

interface PlaceSearchInputProps {
  placeholder: string;
  accentColor: string;
  value: SelectedEndpoint | null;
  onSelect: (endpoint: SelectedEndpoint | null) => void;
  activePick?: boolean;
  onFocusPick?: () => void;
}

/**
 * Custom Places API (New) autocomplete input using AutocompleteSuggestion
 * and Place.fetchFields with session token cleanup.
 */
export function PlaceSearchInput({
  placeholder,
  accentColor,
  value,
  onSelect,
  activePick = false,
  onFocusPick,
}: PlaceSearchInputProps) {
  const placesLib = useMapsLibrary('places');
  const [inputValue, setInputValue] = useState(value?.label ?? '');
  const [isOpen, setIsOpen] = useState(false);
  const [isFetchingDetails, setIsFetchingDetails] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const {suggestions, isLoading, error, retry, resetSession} =
    useAutocompleteSuggestions(isOpen ? inputValue : '', 'es');

  useEffect(() => {
    setInputValue(value?.label ?? '');
  }, [value?.label]);

  const handleInput = useCallback((e: FormEvent<HTMLInputElement>) => {
    setInputValue(e.currentTarget.value);
    setDetailError(null);
    setIsOpen(true);
  }, []);

  const handleSelectSuggestion = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!placesLib || !suggestion.placePrediction) return;
      const place = suggestion.placePrediction.toPlace();
      const fallbackText = suggestion.placePrediction.text?.text ?? '';

      setIsFetchingDetails(true);
      setDetailError(null);
      setIsOpen(false);

      try {
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location', 'viewport'],
        });
        const loc = place.location;
        if (!loc) {
          setDetailError('No se obtuvieron coordenadas para este lugar.');
          return;
        }
        const label =
          place.displayName || place.formattedAddress || fallbackText;
        onSelect({
          label,
          location: {lat: loc.lat(), lng: loc.lng()},
          viewport: place.viewport ?? undefined,
        });
        setInputValue(label);
        resetSession();
      } catch (err: unknown) {
        const quotaHit = notifyIfQuotaExceeded(err);
        console.error('Place detail fetch failed:', err);
        setDetailError(
          quotaHit
            ? 'Límite de consultas alcanzado.'
            : 'No se pudieron cargar los detalles del lugar.'
        );
      } finally {
        setIsFetchingDetails(false);
      }
    },
    [placesLib, onSelect, resetSession]
  );

  const handleClear = useCallback(() => {
    setInputValue('');
    setDetailError(null);
    setIsOpen(false);
    resetSession();
    onSelect(null);
  }, [onSelect, resetSession]);

  return (
    <div className="relative">
      <div
        className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 bg-[#141d26] transition-colors ${
          activePick
            ? 'border-[#3b82f6] ring-1 ring-[#3b82f6]/40'
            : 'border-white/15 focus-within:border-[#3b82f6]'
        }`}>
        <MapPin className="w-4 h-4 shrink-0" style={{color: accentColor}} />
        <input
          type="text"
          value={inputValue}
          onInput={handleInput}
          onFocus={() => {
            onFocusPick?.();
            if (inputValue.trim().length >= 2) setIsOpen(true);
          }}
          onBlur={() => {
            window.setTimeout(() => setIsOpen(false), 180);
          }}
          placeholder={placeholder}
          className="w-full bg-transparent text-sm text-white placeholder:text-slate-400 outline-none"
        />
        {(isLoading || isFetchingDetails) && (
          <Loader2 className="w-3.5 h-3.5 text-slate-400 animate-spin shrink-0" />
        )}
        {inputValue && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Limpiar campo"
            className="text-slate-400 hover:text-white transition-colors cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {isOpen && suggestions.length > 0 && (
        <ul className="absolute left-0 right-0 top-full mt-1 max-h-56 overflow-y-auto rounded-lg border border-white/15 bg-[#0f1720] shadow-2xl z-30 divide-y divide-white/10">
          {suggestions.map((suggestion) => {
            const pred = suggestion.placePrediction;
            if (!pred) return null;
            return (
              <li key={pred.placeId || pred.text.text}>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    void handleSelectSuggestion(suggestion);
                  }}
                  className="w-full text-left px-3 py-2 text-xs text-slate-100 hover:bg-[#1e2d3d] transition-colors cursor-pointer">
                  {pred.text.text}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {(error || detailError) && (
        <div
          role="alert"
          className="mt-1 flex items-center justify-between gap-2 text-[11px] text-amber-300">
          <span>
            {detailError || 'Error al buscar lugares. Inténtalo de nuevo.'}
          </span>
          {error && (
            <button
              type="button"
              onClick={retry}
              className="underline hover:text-amber-100 shrink-0 cursor-pointer">
              Reintentar
            </button>
          )}
        </div>
      )}
    </div>
  );
}
