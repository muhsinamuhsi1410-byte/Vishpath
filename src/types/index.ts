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
  accuracyMeters?: number;
  detectedAt?: string;
}

export type RegistrySourceType =
  | 'ABDM_HFR'
  | 'DATA_GOV_IN'
  | 'STATE_HEALTH_DIRECTORY'
  | 'AUTHORIZED_STAFF_ENTRY';

/**
 * Explicitly distinguishes facilities that appear in an official government registry
 * (such as ABDM HFR or data.gov.in) from facilities whose emergency / snakebite
 * readiness has been independently verified by an authorised representative.
 */
export type EmergencyVerificationStatus =
  | 'REGISTERED_ONLY'
  | 'INDEPENDENTLY_VERIFIED';

/**
 * Verified real-world hospital directory record schema (strictly separate from live antivenom stock).
 * Records missing required source attribution, valid India coordinates, or contact numbers are rejected.
 */
export interface HospitalFacility {
  id: string;
  facilityId: string;
  name: string;
  facilityType: string;
  ownership?: string;
  address: string;
  pincode?: string;
  state: string;
  district: string;
  city: string;
  coordinates: Coordinates;
  officialPhone: string;
  emergencyPhone?: string;
  emergencyDepartment: EmergencyDepartmentStatus;
  emergencyDepartmentDetails: string;
  emergencyVerificationStatus: EmergencyVerificationStatus;
  registrySourceType: RegistrySourceType;
  dataSource: string;
  dataSourceUrl?: string;
  verificationDate: string; // ISO-8601 date/timestamp of official directory verification
  lastUpdatedAt: string; // ISO-8601 date/timestamp of last source or staff record update
  verifiedBy: string;
  isSourceVerified: boolean;
}

/**
 * Staff-confirmed antivenom stock record (stored strictly separately from hospital directory data).
 * Never inferred from hospital existence or official registration; expires automatically after 24h.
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
  errorReason?: 'NO_ORIGIN' | 'NO_DESTINATION' | 'NO_ROUTE_FOUND' | 'SERVICE_UNAVAILABLE';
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
  detectedSchema?: 'ABDM_HFR_JSON' | 'DATA_GOV_IN_DATASET' | 'OFFICIAL_STANDARD';
  validRecords: HospitalFacility[];
  rejectedRows: Array<{
    rowIndex: number;
    hospitalName?: string;
    facilityId?: string;
    reasons: string[];
  }>;
  duplicateCount: number;
  duplicatesSkipped: Array<{
    rowIndex: number;
    hospitalName: string;
    facilityId: string;
    reason: string;
  }>;
  statesCovered: string[];
}

export interface DirectoryConnectorStatus {
  abdmHfr: {
    configured: boolean;
    environment: 'sandbox' | 'production';
    gatewayUrl: string;
    hfrBaseUrl: string;
    missingEnvVars: string[];
    documentationUrl: string;
    portalUrl: string;
    statusMessage: string;
  };
  dataGovIn: {
    configured: boolean;
    hasApiKey: boolean;
    hasResourceId: boolean;
    endpointBase: string;
    missingEnvVars: string[];
    portalUrl: string;
    statusMessage: string;
  };
  supportedUploadFormats: string[];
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

