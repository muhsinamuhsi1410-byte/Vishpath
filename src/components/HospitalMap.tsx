import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { Crosshair, Loader2 } from 'lucide-react';
import { APP_CONFIG } from '../data/appConfig';
import type { AntivenomStockStatus, Coordinates, HospitalWithStock } from '../types';
import { formatCoords, formatDistanceKm } from '../utils/formatters';

interface HospitalMapProps {
  userCoords: Coordinates | null;
  userLabel: string;
  userAccuracyMeters?: number;
  isGpsLocation?: boolean;
  centerOnUserTrigger?: number;
  onRequestCurrentLocation?: () => void;
  isLocating?: boolean;
  hospitals: HospitalWithStock[];
  selectedHospitalId: string | null;
  onSelectHospital?: (hospitalId: string) => void;
  routeGeometry?: [number, number][];
  heightClassName?: string;
}

function getStatusColor(status: AntivenomStockStatus): string {
  if (status === 'Available') return '#15803D';
  if (status === 'Unavailable') return '#DC2626';
  if (status === 'Verification expired') return '#D97706';
  return '#475569';
}

function createHospitalMarkerIcon(
  status: AntivenomStockStatus,
  isSelected: boolean
): L.DivIcon {
  const fill = getStatusColor(status);
  const size = isSelected ? 34 : 26;
  const ring = isSelected ? '0 0 0 4px rgba(11, 30, 59, 0.30)' : '0 2px 6px rgba(15, 23, 42, 0.28)';

  return L.divIcon({
    className: 'vishpath-hospital-pin',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${fill};border:3px solid #ffffff;box-shadow:${ring};display:flex;align-items:center;justify-content:center;color:#ffffff;font-weight:700;font-size:${isSelected ? '14px' : '12px'};font-family:sans-serif;">H</div>`,
  });
}

function createUserMarkerIcon(isGps: boolean): L.DivIcon {
  const fill = isGps ? '#1D4ED8' : '#0B1E3B';
  const halo = isGps ? 'rgba(29,78,216,0.28)' : 'rgba(11,30,59,0.22)';
  return L.divIcon({
    className: 'vishpath-user-pin',
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -15],
    html: `<div style="width:30px;height:30px;border-radius:9999px;background:${fill};border:3px solid #ffffff;box-shadow:0 0 0 5px ${halo}, 0 2px 8px rgba(15,23,42,0.35);display:flex;align-items:center;justify-content:center;"><div style="width:9px;height:9px;border-radius:9999px;background:#ffffff;"></div></div>`,
  });
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function isValidCoordinate(coords: Coordinates | null | undefined): coords is Coordinates {
  return (
    Boolean(coords) &&
    typeof coords?.lat === 'number' &&
    typeof coords?.lng === 'number' &&
    Number.isFinite(coords.lat) &&
    Number.isFinite(coords.lng) &&
    coords.lat >= -90 &&
    coords.lat <= 90 &&
    coords.lng >= -180 &&
    coords.lng <= 180
  );
}

/**
 * Interactive Leaflet + OpenStreetMap component plotting ONLY verified real hospital
 * coordinates across India and the user's detected/selected location.
 * Never generates fictional markers or fake routes.
 */
export const HospitalMap: React.FC<HospitalMapProps> = ({
  userCoords,
  userLabel,
  userAccuracyMeters,
  isGpsLocation = false,
  centerOnUserTrigger = 0,
  onRequestCurrentLocation,
  isLocating = false,
  hospitals,
  selectedHospitalId,
  onSelectHospital,
  routeGeometry,
  heightClassName = 'h-[420px] lg:h-[560px]',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layersRef = useRef<L.LayerGroup | null>(null);
  const onSelectHospitalRef = useRef(onSelectHospital);
  const lastHandledCenterTriggerRef = useRef<number>(centerOnUserTrigger);

  useEffect(() => {
    onSelectHospitalRef.current = onSelectHospital;
  }, [onSelectHospital]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const hasValidUser = isValidCoordinate(userCoords);
    const initialCenter: [number, number] = hasValidUser
      ? [userCoords.lat, userCoords.lng]
      : [APP_CONFIG.mapConfig.indiaCenter.lat, APP_CONFIG.mapConfig.indiaCenter.lng];
    const initialZoom = hasValidUser
      ? isGpsLocation
        ? 14
        : APP_CONFIG.mapConfig.cityZoom
      : APP_CONFIG.mapConfig.indiaZoom;

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: initialZoom,
      scrollWheelZoom: true,
    });

    L.tileLayer(APP_CONFIG.mapConfig.tileUrl, {
      attribution: APP_CONFIG.mapConfig.tileAttribution,
      maxZoom: 19,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    layersRef.current = layerGroup;

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      layersRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layerGroup = layersRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();

    const validUserCoords = isValidCoordinate(userCoords) ? userCoords : null;
    let userMarkerRef: L.Marker | null = null;

    if (validUserCoords) {
      if (
        isGpsLocation &&
        typeof userAccuracyMeters === 'number' &&
        Number.isFinite(userAccuracyMeters) &&
        userAccuracyMeters > 0 &&
        userAccuracyMeters <= 5000
      ) {
        const accuracyCircle = L.circle([validUserCoords.lat, validUserCoords.lng], {
          radius: userAccuracyMeters,
          color: '#1D4ED8',
          weight: 1.5,
          fillColor: '#3B82F6',
          fillOpacity: 0.12,
          interactive: false,
        });
        layerGroup.addLayer(accuracyCircle);
      }

      const accuracyLine =
        isGpsLocation && typeof userAccuracyMeters === 'number'
          ? `<div style="font-size:11px;color:#475569;margin-top:2px;">GPS accuracy: ~${escapeHtml(
              String(userAccuracyMeters)
            )} m</div>`
          : '';

      const userMarker = L.marker([validUserCoords.lat, validUserCoords.lng], {
        icon: createUserMarkerIcon(isGpsLocation),
        zIndexOffset: 500,
      }).bindPopup(
        `<div style="font-size:13px;line-height:1.45;">
          <strong>${isGpsLocation ? 'Your Current Location' : 'Selected Location'}</strong><br/>
          ${escapeHtml(userLabel)}
          <div style="font-family:monospace;font-size:11px;color:#334155;margin-top:3px;">${escapeHtml(
            formatCoords(validUserCoords.lat, validUserCoords.lng)
          )}</div>
          ${accuracyLine}
        </div>`
      );
      layerGroup.addLayer(userMarker);
      userMarkerRef = userMarker;
    }

    let selectedHospital: HospitalWithStock | undefined;
    const mappedPoints: [number, number][] = [];

    hospitals.forEach((hospital) => {
      // Strictly exclude unverified records or invalid coordinates
      if (!hospital.isSourceVerified || !isValidCoordinate(hospital.coordinates)) return;

      const isSelected = hospital.id === selectedHospitalId;
      if (isSelected) {
        selectedHospital = hospital;
      }

      mappedPoints.push([hospital.coordinates.lat, hospital.coordinates.lng]);

      const marker = L.marker([hospital.coordinates.lat, hospital.coordinates.lng], {
        icon: createHospitalMarkerIcon(hospital.stock.status, isSelected),
        zIndexOffset: isSelected ? 300 : 100,
      });

      const distanceLine =
        hospital.straightLineDistanceKm !== null
          ? `${escapeHtml(formatDistanceKm(hospital.straightLineDistanceKm))} straight-line`
          : 'Distance unavailable';

      marker.bindPopup(
        `<div style="min-width:215px;font-size:12.5px;line-height:1.45;">
          <div style="font-weight:700;color:#0B1E3B;margin-bottom:2px;">${escapeHtml(
            hospital.name
          )}</div>
          <div style="color:#475569;margin-bottom:4px;">${escapeHtml(hospital.city)}, ${escapeHtml(
          hospital.state
        )} · ${distanceLine}</div>
          <div style="font-size:11.5px;color:#334155;margin-bottom:3px;">${escapeHtml(
            hospital.emergencyDepartment
          )}</div>
          <div style="font-weight:600;color:${getStatusColor(hospital.stock.status)};">
            Antivenom: ${escapeHtml(hospital.stock.status)}
          </div>
          <div style="font-size:11px;color:#475569;margin-top:4px;">Source: ${escapeHtml(
            hospital.dataSource
          )}</div>
        </div>`
      );

      marker.on('click', () => {
        onSelectHospitalRef.current?.(hospital.id);
      });

      layerGroup.addLayer(marker);
      if (isSelected) {
        marker.openPopup();
      }
    });

    const shouldFocusUserNow =
      validUserCoords !== null && centerOnUserTrigger !== lastHandledCenterTriggerRef.current;

    if (shouldFocusUserNow && validUserCoords) {
      lastHandledCenterTriggerRef.current = centerOnUserTrigger;
      map.setView([validUserCoords.lat, validUserCoords.lng], 14, { animate: true });
      if (!selectedHospital && userMarkerRef) {
        userMarkerRef.openPopup();
      }
      if (routeGeometry && routeGeometry.length > 1) {
        const routeLine = L.polyline(routeGeometry, {
          color: '#0B1E3B',
          weight: 4,
          opacity: 0.9,
        });
        layerGroup.addLayer(routeLine);
      }
      return;
    }

    if (routeGeometry && routeGeometry.length > 1) {
      const routeLine = L.polyline(routeGeometry, {
        color: '#0B1E3B',
        weight: 4,
        opacity: 0.9,
      });
      layerGroup.addLayer(routeLine);
      map.fitBounds(routeLine.getBounds(), { padding: [44, 44], maxZoom: 14 });
    } else if (selectedHospital && validUserCoords) {
      const bounds = L.latLngBounds([
        [validUserCoords.lat, validUserCoords.lng],
        [selectedHospital.coordinates.lat, selectedHospital.coordinates.lng],
      ]);
      map.fitBounds(bounds, { padding: [52, 52], maxZoom: 14 });
    } else if (selectedHospital) {
      map.setView(
        [selectedHospital.coordinates.lat, selectedHospital.coordinates.lng],
        APP_CONFIG.mapConfig.cityZoom
      );
    } else if (validUserCoords && mappedPoints.length > 0) {
      const focusPoints: [number, number][] = [
        [validUserCoords.lat, validUserCoords.lng],
        ...mappedPoints.slice(0, 4),
      ];
      map.fitBounds(L.latLngBounds(focusPoints), { padding: [44, 44], maxZoom: 13 });
    } else if (mappedPoints.length > 0) {
      map.fitBounds(L.latLngBounds(mappedPoints), { padding: [36, 36], maxZoom: 10 });
    } else if (validUserCoords) {
      map.setView(
        [validUserCoords.lat, validUserCoords.lng],
        isGpsLocation ? 14 : APP_CONFIG.mapConfig.cityZoom
      );
      if (isGpsLocation && userMarkerRef) {
        userMarkerRef.openPopup();
      }
    } else {
      map.setView(
        [APP_CONFIG.mapConfig.indiaCenter.lat, APP_CONFIG.mapConfig.indiaCenter.lng],
        APP_CONFIG.mapConfig.indiaZoom
      );
    }
  }, [
    userCoords?.lat,
    userCoords?.lng,
    userLabel,
    userAccuracyMeters,
    isGpsLocation,
    centerOnUserTrigger,
    hospitals,
    selectedHospitalId,
    routeGeometry,
  ]);

  const handleRecenterOnCurrent = () => {
    if (isValidCoordinate(userCoords) && isGpsLocation && mapRef.current) {
      mapRef.current.setView([userCoords.lat, userCoords.lng], 14, { animate: true });
      return;
    }
    onRequestCurrentLocation?.();
  };

  return (
    <div className="relative rounded-2xl border border-slate-200 overflow-hidden bg-slate-100">
      <div
        ref={containerRef}
        className={`w-full ${heightClassName}`}
        role="region"
        aria-label="Interactive OpenStreetMap plotting your location and verified hospitals across India"
      />

      {onRequestCurrentLocation && (
        <div className="absolute top-3 right-3 z-[400] flex flex-col gap-2">
          <button
            type="button"
            onClick={handleRecenterOnCurrent}
            disabled={isLocating}
            aria-label={
              isGpsLocation && isValidCoordinate(userCoords)
                ? 'Center map on my current location'
                : 'Detect and show my current location on map'
            }
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-lg border border-slate-300 bg-white/95 text-navy-900 text-xs font-semibold shadow-md hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {isLocating ? (
              <Loader2 className="w-4 h-4 animate-spin text-navy-700" aria-hidden="true" />
            ) : (
              <Crosshair className="w-4 h-4 text-navy-700" aria-hidden="true" />
            )}
            <span>
              {isLocating
                ? 'Locating...'
                : isGpsLocation && isValidCoordinate(userCoords)
                  ? 'Center on Me'
                  : 'My Location'}
            </span>
          </button>
        </div>
      )}

      <div className="px-4 py-2.5 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-x-5 gap-y-1.5 text-xs text-slate-700">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="w-3 h-3 rounded-full bg-blue-700 inline-block border border-white ring-1 ring-blue-700/30" />
            Your Location
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="w-3 h-3 rounded-full bg-emerald-700 inline-block" />
            Available
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="w-3 h-3 rounded-full bg-red-600 inline-block" />
            Unavailable
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="w-3 h-3 rounded-full bg-amber-600 inline-block" />
            Verification expired
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="w-3 h-3 rounded-full bg-slate-600 inline-block" />
            Unknown
          </span>
        </div>
        <span className="text-[11px] font-medium text-slate-500">
          Verified coordinates only · Zero fictional pins
        </span>
      </div>
    </div>
  );
};
