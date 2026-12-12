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
  signal?: AbortSignal
): Promise<RouteFallbackInfo> {
  const osmDirectionsUrl = buildOsmDirectionsUrl(origin, destination, fallbackPlaceQuery);

  if (!origin || !destination) {
    return {
      available: false,
      provider: 'Fallback Only',
      osmDirectionsUrl,
      fallbackMessage: !origin
        ? 'Your location is not currently set. Select your State, District, and City or allow GPS permission to check road directions.'
        : 'Verified hospital coordinates are unavailable. Use the facility address or contact emergency services directly.',
    };
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 6500);

  if (signal) {
    signal.addEventListener('abort', () => controller.abort(), { once: true });
  }

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson`;
    const response = await fetch(url, { signal: controller.signal });

    if (!response.ok) {
      throw new Error(`Routing service responded with status ${response.status}`);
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
    if (data.code !== 'Ok' || !route || !route.geometry?.coordinates?.length) {
      throw new Error('No road route returned by OpenStreetMap routing service.');
    }

    const leafletCoords: [number, number][] = route.geometry.coordinates.map(([lng, lat]) => [
      lat,
      lng,
    ]);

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
      fallbackMessage:
        'Live OpenStreetMap road routing is currently unavailable for this route. Use the verified hospital address below or open OpenStreetMap Directions in a new tab.',
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}
