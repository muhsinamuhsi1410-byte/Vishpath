import type { Coordinates, RouteFallbackInfo } from '../types';

/**
 * Generates an external OpenStreetMap directions URL when both origin and
 * verified destination coordinates are available.
 */
export function buildOsmDirectionsUrl(
  origin: Coordinates | null,
  destination: Coordinates | null,
  fallbackPlaceQuery?: string
): string {
  if (origin && destination) {
    const fromParam = `${origin.lat},${origin.lng}`;
    const toParam = `${destination.lat},${destination.lng}`;
    return `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${encodeURIComponent(
      `${fromParam};${toParam}`
    )}`;
  }

  if (destination) {
    return `https://www.openstreetmap.org/?mlat=${destination.lat}&mlon=${destination.lng}#map=14/${destination.lat}/${destination.lng}`;
  }

  const query = fallbackPlaceQuery ? encodeURIComponent(fallbackPlaceQuery) : 'India';
  return `https://www.openstreetmap.org/search?query=${query}`;
}

/**
 * Attempts to fetch a real road route from the public OSRM OpenStreetMap router.
 * Never invents fake road routes or distances.
 */
export async function fetchOpenStreetMapRoute(
  origin: Coordinates | null,
  destination: Coordinates | null,
  fallbackPlaceQuery?: string,
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch
): Promise<RouteFallbackInfo> {
  const osmDirectionsUrl = buildOsmDirectionsUrl(origin, destination, fallbackPlaceQuery);

  if (!origin || !destination) {
    return {
      available: false,
      provider: 'Fallback Only',
      osmDirectionsUrl,
      errorReason: !origin ? 'NO_ORIGIN' : 'NO_DESTINATION',
      fallbackMessage: !origin
        ? 'Your current location is not set yet. Click "Use Current Location" or choose your State, District, and City to calculate road directions.'
        : 'Verified hospital coordinates are unavailable. Use the facility address or contact emergency services directly.',
    };
  }

  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => controller.abort(), 7000);

  if (signal) {
    if (signal.aborted) {
      controller.abort();
    } else {
      signal.addEventListener('abort', () => controller.abort(), { once: true });
    }
  }

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson`;
    const response = await fetchImpl(url, { signal: controller.signal });

    if (!response.ok) {
      return {
        available: false,
        provider: 'Fallback Only',
        osmDirectionsUrl,
        errorReason: 'SERVICE_UNAVAILABLE',
        fallbackMessage: `The OpenStreetMap routing service responded with HTTP ${response.status}. Use the verified hospital address below or open OpenStreetMap Directions in a new tab.`,
      };
    }

    const data = (await response.json()) as {
      code?: string;
      routes?: Array<{
        distance: number;
        duration: number;
        geometry?: { coordinates?: [number, number][] };
      }>;
    };

    const route = data.routes?.[0];
    if (
      data.code !== 'Ok' ||
      !route ||
      !Number.isFinite(route.distance) ||
      !Number.isFinite(route.duration) ||
      !route.geometry?.coordinates?.length
    ) {
      return {
        available: false,
        provider: 'Fallback Only',
        osmDirectionsUrl,
        errorReason: 'NO_ROUTE_FOUND',
        fallbackMessage:
          'No drivable road route was returned by OpenStreetMap between your location and this hospital. Use the verified hospital address below or open OpenStreetMap Directions.',
      };
    }

    const leafletCoords: [number, number][] = route.geometry.coordinates
      .filter(
        (pair): pair is [number, number] =>
          Array.isArray(pair) &&
          pair.length >= 2 &&
          Number.isFinite(pair[0]) &&
          Number.isFinite(pair[1])
      )
      .map(([lng, lat]) => [lat, lng]);

    if (leafletCoords.length < 2) {
      return {
        available: false,
        provider: 'Fallback Only',
        osmDirectionsUrl,
        errorReason: 'NO_ROUTE_FOUND',
        fallbackMessage:
          'OpenStreetMap returned an incomplete route geometry. Use OpenStreetMap Directions in a new tab or call the hospital directly.',
      };
    }

    return {
      available: true,
      provider: 'OSRM Public OpenStreetMap Router',
      distanceKm: Number((route.distance / 1000).toFixed(1)),
      durationMinutes: Math.max(1, Math.round(route.duration / 60)),
      geometry: leafletCoords,
      osmDirectionsUrl,
    };
  } catch {
    return {
      available: false,
      provider: 'Fallback Only',
      osmDirectionsUrl,
      errorReason: 'SERVICE_UNAVAILABLE',
      fallbackMessage:
        'Live OpenStreetMap road routing is currently unavailable or timed out. Distance and travel time cannot be calculated right now — use the verified hospital address below or open OpenStreetMap Directions.',
    };
  } finally {
    globalThis.clearTimeout(timeoutId);
  }
}
