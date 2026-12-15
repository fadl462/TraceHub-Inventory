import { useEffect, useRef, useState } from 'react';
import { MapPin, AlertCircle, ExternalLink } from 'lucide-react';

const GOOGLE_MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

function loadGoogleMaps() {
  if (!GOOGLE_MAPS_KEY) return Promise.reject(new Error('Google Maps API key is not configured.'));
  if (window.google?.maps) return Promise.resolve(window.google.maps);
  if (window.__tracehubGoogleMapsPromise) return window.__tracehubGoogleMapsPromise;

  window.__tracehubGoogleMapsPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-tracehub-google-maps]');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.google.maps), { once: true });
      existing.addEventListener('error', () => reject(new Error('Google Maps could not be loaded.')), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.dataset.tracehubGoogleMaps = 'true';
    script.async = true;
    script.defer = true;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(GOOGLE_MAPS_KEY)}&v=weekly`;
    script.onload = () => window.google?.maps
      ? resolve(window.google.maps)
      : reject(new Error('Google Maps could not be initialized. Check the API key and Maps JavaScript API access.'));
    script.onerror = () => reject(new Error('Google Maps could not be loaded. Check the API key and network connection.'));
    document.head.appendChild(script);
  }).catch((error) => {
    window.__tracehubGoogleMapsPromise = null;
    throw error;
  });
  return window.__tracehubGoogleMapsPromise;
}

export default function GoogleLocationField({
  value = '',
  latitude = '',
  longitude = '',
  onChange,
  readOnly = false,
  compact = false,
}) {
  const autocompleteHostRef = useRef(null);
  const autocompleteElementRef = useRef(null);
  const mapElementRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const onChangeRef = useRef(onChange);
  const latestRef = useRef({ value, latitude, longitude });
  const [mapsReady, setMapsReady] = useState(false);
  const [mapsError, setMapsError] = useState('');
  const hasCoordinates = latitude !== '' && longitude !== ''
    && Number.isFinite(Number(latitude)) && Number.isFinite(Number(longitude));
  const position = hasCoordinates ? { lat: Number(latitude), lng: Number(longitude) } : null;

  useEffect(() => { onChangeRef.current = onChange; }, [onChange]);
  useEffect(() => { latestRef.current = { value, latitude, longitude }; }, [value, latitude, longitude]);

  useEffect(() => {
    let active = true;
    loadGoogleMaps().then(() => {
      if (active) setMapsReady(true);
    }).catch((error) => {
      if (active) setMapsError(error.message || 'Google Maps is unavailable.');
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!mapsReady || !mapElementRef.current || (!readOnly && !autocompleteHostRef.current) || !window.google?.maps) return;
    const maps = window.google.maps;
    const current = latestRef.current;
    const hasInitialPosition = current.latitude !== '' && current.longitude !== ''
      && Number.isFinite(Number(current.latitude)) && Number.isFinite(Number(current.longitude));
    const initial = hasInitialPosition
      ? { lat: Number(current.latitude), lng: Number(current.longitude) }
      : { lat: 5.6037, lng: -0.1870 };

    mapRef.current = new maps.Map(mapElementRef.current, {
      center: initial,
      zoom: hasInitialPosition ? 16 : 12,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: true,
      clickableIcons: false,
      gestureHandling: 'cooperative',
    });

    if (hasInitialPosition) {
      markerRef.current = new maps.Marker({
        map: mapRef.current, position: initial, title: current.value || 'Asset location',
      });
    }

    let active = true;
    if (!readOnly) {
      maps.importLibrary('places').then(({ PlaceAutocompleteElement }) => {
        if (!active || !autocompleteHostRef.current || autocompleteElementRef.current) return;
        const autocomplete = new PlaceAutocompleteElement();
        autocomplete.placeholder = 'Start typing a business, address or landmark…';
        autocomplete.value = latestRef.current.value || '';
        autocomplete.style.width = '100%';
        autocomplete.style.display = 'block';
        autocomplete.style.minHeight = '46px';
        autocompleteHostRef.current.appendChild(autocomplete);
        autocomplete.addEventListener('gmp-select', async (event) => {
          try {
            const place = event.placePrediction.toPlace();
            await place.fetchFields({ fields: ['formattedAddress', 'location', 'displayName', 'id'] });
            const location = place.location;
            if (!location) {
              setMapsError('The selected place did not return a map location. Try a nearby address or landmark.');
              return;
            }
            const lat = typeof location.lat === 'function' ? location.lat() : location.lat;
            const lng = typeof location.lng === 'function' ? location.lng() : location.lng;
            const next = {
              address: place.formattedAddress || place.displayName || autocomplete.value || '',
              latitude: lat,
              longitude: lng,
              placeId: place.id || '',
            };
            setMapsError('');
            onChangeRef.current?.(next);
            const point = { lat, lng };
            mapRef.current?.panTo(point);
            mapRef.current?.setZoom(17);
            if (markerRef.current) markerRef.current.setPosition(point);
            else markerRef.current = new maps.Marker({ map: mapRef.current, position: point, title: next.address });
          } catch (error) {
            setMapsError(error.message || 'The selected place details could not be loaded.');
          }
        });
        autocompleteElementRef.current = autocomplete;
      }).catch((error) => setMapsError(error.message || 'Google Places could not be initialized.'));
    }

    return () => {
      active = false;
      autocompleteElementRef.current?.remove();
      autocompleteElementRef.current = null;
      mapRef.current = null;
      markerRef.current = null;
    };
  }, [mapsReady, readOnly]);

  useEffect(() => {
    if (!mapsReady || !mapRef.current || !position || !window.google?.maps) return;
    mapRef.current.panTo(position);
    mapRef.current.setZoom(16);
    if (markerRef.current) markerRef.current.setPosition(position);
    else markerRef.current = new window.google.maps.Marker({ map: mapRef.current, position, title: value || 'Asset location' });
  }, [mapsReady, latitude, longitude, value]);

  const mapLink = position
    ? `https://www.google.com/maps/search/?api=1&query=${position.lat},${position.lng}`
    : '';

  return (
    <div className="space-y-2.5">
      {!readOnly && (
        <>
          <div className="block">
            <span className="mb-1.5 flex items-center gap-2 text-sm font-medium text-ink/80">
              <MapPin size={15} className="text-link" /> Asset's current location
            </span>
            <div ref={autocompleteHostRef} className="min-h-12 w-full rounded-lg border border-primary-100 bg-white px-2 py-1 shadow-sm" />
          </div>
          <p className="text-xs text-ink/50">Choose a Google Maps suggestion to pin the exact place. Add a floor, room or department in the description.</p>
        </>
      )}

      {mapsReady && (
        <div className={`overflow-hidden rounded-xl border border-primary-100 bg-primary-50 ${compact ? 'h-48' : 'h-64'}`}>
          <div ref={mapElementRef} className="h-full w-full" aria-label="Google map showing the selected asset location" />
        </div>
      )}

      {!mapsReady && !mapsError && (
        <div className="flex min-h-20 items-center gap-3 rounded-xl border border-dashed border-primary-200 bg-primary-50/50 px-4 py-3 text-sm text-ink/60">
          <MapPin size={19} className="shrink-0 text-link" />
          <span>{readOnly ? 'Loading asset map…' : 'Google Map preview will appear when the Maps key is configured.'}</span>
        </div>
      )}

      {mapsError && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
          <AlertCircle size={15} className="mt-0.5 shrink-0" />
          <span>{mapsError}</span>
        </div>
      )}

      {position && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink/55">
          <span>GPS: {position.lat.toFixed(6)}, {position.lng.toFixed(6)}</span>
          <a href={mapLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-link hover:underline">
            Open in Google Maps <ExternalLink size={12} />
          </a>
        </div>
      )}
    </div>
  );
}
