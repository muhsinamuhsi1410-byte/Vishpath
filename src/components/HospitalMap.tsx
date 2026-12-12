import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { APP_CONFIG } from '../data/appConfig';
import type { AntivenomStockStatus, Coordinates, HospitalWithStock } from '../types';
import { formatDistanceKm } from '../utils/formatters';

interface HospitalMapProps {
  userCoords: Coordinates | null;
  userLabel: string;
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

function createUserMarkerIcon(): L.DivIcon {
  return L.divIcon({
    className: 'vishpath-user-pin',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:#0B1E3B;border:3px solid #ffffff;box-shadow:0 0 0 4px rgba(11,30,59,0.22);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:9999px;background:#ffffff;"></div></div>`,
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

/**
 * Interactive Leaflet + OpenStreetMap component plotting ONLY verified real hospital
 * coordinates across India. Never generates fictional markers or fake routes.
 */
export const HospitalMap: React.FC<HospitalMapProps> = ({
  userCoords,
  userLabel,
  hospitals,
  selectedHospitalId,
  onSelectHospital,
  routeGeometry,
  heightClassName = 'h-[420px] lg:h-[560px]',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layersRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter: [number, number] = userCoords
      ? [userCoords.lat, userCoords.lng]
      : [APP_CONFIG.mapConfig.indiaCenter.lat, APP_CONFIG.mapConfig.indiaCenter.lng];
    const initialZoom = userCoords
      ? APP_CONFIG.mapConfig.cityZoom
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

    if (userCoords) {
      const userMarker = L.marker([userCoords.lat, userCoords.lng], {
        icon: createUserMarkerIcon(),
        zIndexOffset: 400,
      }).bindPopup(
        `<div style="font-size:13px;line-height:1.4;"><strong>Your Location</strong><br/>${escapeHtml(
          userLabel
        )}</div>`
      );
      layerGroup.addLayer(userMarker);
    }

    let selectedHospital: HospitalWithStock | undefined;
    const mappedPoints: [number, number][] = [];

    hospitals.forEach((hospital) => {
      if (!hospital.isSourceVerified) return;
      if (hospital.id === selectedHospitalId) {
        selectedHospital = hospital;
      }

      const isSelected = hospital.id === selectedHospitalId;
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
        `<div style="min-width:205px;font-size:12.5px;line-height:1.45;">
          <div style="font-weight:700;color:#0B1E3B;margin-bottom:2px;">${escapeHtml(
            hospital.name
          )}</div>
          <div style="color:#475569;margin-bottom:4px;">${escapeHtml(hospital.city)}, ${escapeHtml(
          hospital.state
        )} · ${distanceLine}</div>
          <div style="font-weight:600;color:${getStatusColor(hospital.stock.status)};">
            Antivenom: ${escapeHtml(hospital.stock.status)}
          </div>
          <div style="font-size:11px;color:#475569;margin-top:4px;">Source: ${escapeHtml(
            hospital.dataSource
          )}</div>
        </div>`
      );

      if (onSelectHospital) {
        marker.on('click', () => {
          onSelectHospital(hospital.id);
        });
      }

      layerGroup.addLayer(marker);
      if (isSelected) {
        marker.openPopup();
      }
    });

    if (routeGeometry && routeGeometry.length > 1) {
      const routeLine = L.polyline(routeGeometry, {
        color: '#0B1E3B',
        weight: 4,
        opacity: 0.9,
      });
      layerGroup.addLayer(routeLine);
      map.fitBounds(routeLine.getBounds(), { padding: [44, 44], maxZoom: 13 });
    } else if (selectedHospital && userCoords) {
      const bounds = L.latLngBounds([
        [userCoords.lat, userCoords.lng],
        [selectedHospital.coordinates.lat, selectedHospital.coordinates.lng],
      ]);
      map.fitBounds(bounds, { padding: [52, 52], maxZoom: 13 });
    } else if (selectedHospital) {
      map.setView(
        [selectedHospital.coordinates.lat, selectedHospital.coordinates.lng],
        APP_CONFIG.mapConfig.cityZoom
      );
    } else if (userCoords && mappedPoints.length > 0) {
      const focusPoints: [number, number][] = [
        [userCoords.lat, userCoords.lng],
        ...mappedPoints.slice(0, 4),
      ];
      map.fitBounds(L.latLngBounds(focusPoints), { padding: [44, 44], maxZoom: 11 });
    } else if (mappedPoints.length > 0) {
      map.fitBounds(L.latLngBounds(mappedPoints), { padding: [36, 36], maxZoom: 10 });
    } else if (userCoords) {
      map.setView([userCoords.lat, userCoords.lng], APP_CONFIG.mapConfig.cityZoom);
    } else {
      map.setView(
        [APP_CONFIG.mapConfig.indiaCenter.lat, APP_CONFIG.mapConfig.indiaCenter.lng],
        APP_CONFIG.mapConfig.indiaZoom
      );
    }
  }, [userCoords, userLabel, hospitals, selectedHospitalId, onSelectHospital, routeGeometry]);

  return (
    <div className="relative rounded-2xl border border-slate-200 overflow-hidden bg-slate-100">
      <div
        ref={containerRef}
        className={`w-full ${heightClassName}`}
        role="region"
        aria-label="Interactive OpenStreetMap plotting verified hospital coordinates across India"
      />
      <div className="px-4 py-2.5 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-x-5 gap-y-1.5 text-xs text-slate-700">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="w-3 h-3 rounded-full bg-navy-900 inline-block border border-white ring-1 ring-navy-900/30" />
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
