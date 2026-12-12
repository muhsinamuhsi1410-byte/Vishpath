/**
 * Core domain types and interfaces for VishPath (Real-Data-Only Architecture).
 * Every hospital record must carry an identifiable official data source,
 * verified coordinates, and a verification date before it can be displayed.
 */

export type AntivenomStockStatus =
  | 'Available'
  | 'Unavailable'
  | 'Unknown'
  | 'Verification expired';

/** Raw status persisted when authorised staff submit an update */
export type StaffConfirmedStockStatus = 'Available' | 'Unavailable' | 'Unknown';

export type EmergencyDepartmentStatus =
  | '24/7 Emergency Department'
  | 'Daytime Emergency Department'
  | 'Stabilization / Referral Unit'
  | 'Emergency Status Unspecified';

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface IndiaCityOption {
  name: string;
  coordinates: Coordinates;
}

export interface IndiaDistrictOption {
  name: string;
  cities: IndiaCityOption[];
}

export interface IndiaStateOption {
  code: string;
  name: string;
  type: 'State' | 'Union Territory';
  districts: IndiaDistrictOption[];
}

export interface UserLocation {
  label: string;
  state: string;
  district: string;
  city: string;
  coordinates: Coordinates | null;
  source: 'selector' | 'gps' | 'manual' | 'unset';
  isReliable: boolean;
}

/**
 * Verified real-world hospital record schema.
 * Records missing any required verification field are rejected by the registry validator.
 */
export interface HospitalFacility {
  id: string;
  name: string;
  facilityType: string;
  address: string;
  state: string;
  district: string;
  city: string;
  coordinates: Coordinates;
  officialPhone: string;
  emergencyPhone?: string;
  emergencyDepartment: EmergencyDepartmentStatus;
  emergencyDepartmentDetails: string;
  dataSource: string;
  dataSourceUrl?: string;
  verificationDate: string; // ISO-8601 date/timestamp of official directory verification
  verifiedBy: string;
  isSourceVerified: boolean;
}

/**
 * Staff-confirmed antivenom stock record.
 * Never inferred from hospital existence; expires automatically after the configured window.
 */
export interface HospitalStockRecord {
  hospitalId: string;
  rawStatus: StaffConfirmedStockStatus;
  quantityVials: number | null;
  antivenomType?: string;
  lastVerifiedAt: string | null; // ISO-8601 timestamp when staff confirmed stock
  verifiedByStaffName: string | null;
  verifiedByRole?: string;
  isStaffAuthenticatedPrototype: boolean;
  notes?: string;
}

export interface EffectiveStockView {
  status: AntivenomStockStatus;
  quantityVials: number | null;
  antivenomType?: string;
  lastVerifiedAt: string | null;
  verifiedByStaffName: string | null;
  isStaffAuthenticatedPrototype: boolean;
  isExpired: boolean;
  notes?: string;
}

export interface HospitalWithStock extends HospitalFacility {
  stock: EffectiveStockView;
  /** Straight-line distance in km, or null when user location is unavailable */
  straightLineDistanceKm: number | null;
}

export interface StaffUpdateLogEntry {
  id: string;
  hospitalId: string;
  hospitalName: string;
  state: string;
  city: string;
  updateType: 'STOCK_UPDATE' | 'CONTACT_UPDATE' | 'REGISTRY_IMPORT' | 'REGISTRY_ENTRY';
  summary: string;
  updatedBy: string;
  timestamp: string;
}

export interface RouteFallbackInfo {
  available: boolean;
  provider: 'OSRM Public OpenStreetMap Router' | 'Fallback Only';
  distanceKm?: number;
  durationMinutes?: number;
  geometry?: [number, number][];
  osmDirectionsUrl: string;
  fallbackMessage?: string;
}

export interface NavigationRouteItem {
  path: string;
  label: string;
  shortLabel: string;
  description: string;
}

export interface StaffSession {
  staffName: string;
  role: string;
  facilityAffiliation: string;
  signedInAt: string;
}

export interface ImportValidationResult {
  validRecords: HospitalFacility[];
  rejectedRows: Array<{
    rowIndex: number;
    hospitalName?: string;
    reasons: string[];
  }>;
}

export type SnakeIdentificationStatus =
  | 'POSSIBLE_MATCH'
  | 'UNCERTAIN'
  | 'UNKNOWN'
  | 'NOT_A_SNAKE';

export interface SnakeIdentificationResult {
  is_snake_visible: boolean;
  possible_species: string;
  scientific_name: string;
  alternative_possible_species: string[];
  visible_identifying_features: string[];
  identification_limitations: string[];
  result_status: SnakeIdentificationStatus;
  model_used: string;
  analyzed_at: string;
}

export interface SnakeAiHealthStatus {
  status: string;
  aiConfigured: boolean;
  model: string;
}

