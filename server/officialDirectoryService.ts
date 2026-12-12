/**
 * Server-side Official Indian Hospital Directory Service:
 * - ABDM Health Facility Registry (HFR) documented API connector (M4 Gateway + HFR Search)
 * - data.gov.in (OGD India) National Hospital Directory API connector
 * - Secure in-memory CSV/JSON official dataset parser, validator, and deduplicator
 *
 * Strict guarantees:
 * - Zero fictional/demo hospital records, coordinates, or antivenom stock
 * - All API credentials stay strictly server-side in process.env
 * - Strict HTTPS host allowlisting (*.abdm.gov.in and api.data.gov.in) preventing SSRF
 * - Imported/synced records always default emergencyVerificationStatus to 'REGISTERED_ONLY'
 *   and never infer or fabricate antivenom stock availability
 */

export type RegistrySourceType =
  | 'ABDM_HFR'
  | 'DATA_GOV_IN'
  | 'STATE_HEALTH_DIRECTORY'
  | 'AUTHORIZED_STAFF_ENTRY';

export type EmergencyVerificationStatus = 'REGISTERED_ONLY' | 'INDEPENDENTLY_VERIFIED';

export type EmergencyDepartmentStatus =
  | '24/7 Emergency Department'
  | 'Daytime Emergency Department'
  | 'Stabilization / Referral Unit'
  | 'Emergency Status Unspecified';

export interface ValidatedHospitalFacility {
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
  coordinates: { lat: number; lng: number };
  officialPhone: string;
  emergencyPhone?: string;
  emergencyDepartment: EmergencyDepartmentStatus;
  emergencyDepartmentDetails: string;
  emergencyVerificationStatus: EmergencyVerificationStatus;
  registrySourceType: RegistrySourceType;
  dataSource: string;
  dataSourceUrl?: string;
  verificationDate: string;
  lastUpdatedAt: string;
  verifiedBy: string;
  isSourceVerified: boolean;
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

export interface ServerImportValidationResponse {
  detectedSchema: 'ABDM_HFR_JSON' | 'DATA_GOV_IN_DATASET' | 'OFFICIAL_STANDARD';
  validRecords: ValidatedHospitalFacility[];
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

/** Canonical list of all 28 Indian States and 8 Union Territories */
const OFFICIAL_STATES_AND_UTS = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
] as const;

/** Official historical/alternate state names used in data.gov.in and ABDM HFR datasets */
const STATE_NAME_ALIASES: Record<string, string> = {
  orissa: 'Odisha',
  pondicherry: 'Puducherry',
  uttaranchal: 'Uttarakhand',
  'nct of delhi': 'Delhi',
  'national capital territory of delhi': 'Delhi',
  'new delhi': 'Delhi',
  'jammu & kashmir': 'Jammu and Kashmir',
  'andaman & nicobar islands': 'Andaman and Nicobar Islands',
  'andaman and nicobar': 'Andaman and Nicobar Islands',
  'andaman & nicobar': 'Andaman and Nicobar Islands',
  'dadra & nagar haveli': 'Dadra and Nagar Haveli and Daman and Diu',
  'dadra and nagar haveli': 'Dadra and Nagar Haveli and Daman and Diu',
  'daman & diu': 'Dadra and Nagar Haveli and Daman and Diu',
  'daman and diu': 'Dadra and Nagar Haveli and Daman and Diu',
  'dadra & nagar haveli and daman & diu': 'Dadra and Nagar Haveli and Daman and Diu',
  'dnh & dd': 'Dadra and Nagar Haveli and Daman and Diu',
  chattisgarh: 'Chhattisgarh',
  telengana: 'Telangana',
};

const VALID_EMERGENCY_STATUSES: EmergencyDepartmentStatus[] = [
  '24/7 Emergency Department',
  'Daytime Emergency Department',
  'Stabilization / Referral Unit',
  'Emergency Status Unspecified',
];

const DISALLOWED_DEMO_PATTERN =
  /\b(demo\s*data|fictional|fake|placeholder|sample\s*hospital|mock)\b/i;
const PLACEHOLDER_PHONE_PATTERN = /\b000[\s-]?0\d{3}\b/;
const INDIA_BOUNDS = {
  minLat: 6.4,
  maxLat: 37.6,
  minLng: 68.0,
  maxLng: 97.6,
};

const ABDM_SANDBOX_GATEWAY = 'https://dev.abdm.gov.in/gateway/v0.5/sessions';
const ABDM_PROD_GATEWAY = 'https://live.abdm.gov.in/gateway/v0.5/sessions';
const ABDM_SANDBOX_HFR_BASE = 'https://apihspsbx.abdm.gov.in/v4/int';
const ABDM_PROD_HFR_BASE = 'https://hfr.abdm.gov.in/v4/int';

/** Strict host allowlist validation preventing SSRF */
function validateAllowedGovernmentUrl(rawUrl: string, allowedDomainSuffix: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (host === allowedDomainSuffix || host.endsWith(`.${allowedDomainSuffix}`)) {
      return parsed.toString().replace(/\/$/, '');
    }
    return null;
  } catch {
    return null;
  }
}

export function canonicalizeIndianState(rawState: string): string | null {
  const cleaned = rawState.trim().replace(/\s+/g, ' ');
  if (!cleaned) return null;

  const exact = OFFICIAL_STATES_AND_UTS.find(
    (s) => s.toLowerCase() === cleaned.toLowerCase()
  );
  if (exact) return exact;

  return STATE_NAME_ALIASES[cleaned.toLowerCase()] ?? null;
}

export function getOfficialDirectoryStatus(): DirectoryConnectorStatus {
  const abdmEnv: 'sandbox' | 'production' =
    process.env.ABDM_ENV?.trim().toLowerCase() === 'production' ? 'production' : 'sandbox';

  const abdmClientId = process.env.ABDM_CLIENT_ID?.trim() || '';
  const abdmClientSecret = process.env.ABDM_CLIENT_SECRET?.trim() || '';
  const abdmMissing: string[] = [];
  if (!abdmClientId) abdmMissing.push('ABDM_CLIENT_ID');
  if (!abdmClientSecret) abdmMissing.push('ABDM_CLIENT_SECRET');

  const defaultGateway = abdmEnv === 'production' ? ABDM_PROD_GATEWAY : ABDM_SANDBOX_GATEWAY;
  const defaultHfrBase = abdmEnv === 'production' ? ABDM_PROD_HFR_BASE : ABDM_SANDBOX_HFR_BASE;

  const gatewayUrl =
    (process.env.ABDM_GATEWAY_URL
      ? validateAllowedGovernmentUrl(process.env.ABDM_GATEWAY_URL, 'abdm.gov.in')
      : null) || defaultGateway;
  const hfrBaseUrl =
    (process.env.ABDM_HFR_BASE_URL
      ? validateAllowedGovernmentUrl(process.env.ABDM_HFR_BASE_URL, 'abdm.gov.in')
      : null) || defaultHfrBase;

  const abdmConfigured = abdmMissing.length === 0;

  const dataGovApiKey = process.env.DATA_GOV_IN_API_KEY?.trim() || '';
  const dataGovResourceId = process.env.DATA_GOV_IN_RESOURCE_ID?.trim() || '';
  const dataGovMissing: string[] = [];
  if (!dataGovApiKey) dataGovMissing.push('DATA_GOV_IN_API_KEY');
  if (!dataGovResourceId) dataGovMissing.push('DATA_GOV_IN_RESOURCE_ID');
  const dataGovConfigured = dataGovMissing.length === 0;

  return {
    abdmHfr: {
      configured: abdmConfigured,
      environment: abdmEnv,
      gatewayUrl,
      hfrBaseUrl,
      missingEnvVars: abdmMissing,
      documentationUrl: 'https://sandbox.abdm.gov.in',
      portalUrl: 'https://hfr.abdm.gov.in',
      statusMessage: abdmConfigured
        ? `ABDM HFR (${abdmEnv}) credentials detected on server. Ready for authorised facility search.`
        : 'Not connected: ABDM M4 HFR sandbox/production approval and server credentials (ABDM_CLIENT_ID, ABDM_CLIENT_SECRET) are required.',
    },
    dataGovIn: {
      configured: dataGovConfigured,
      hasApiKey: Boolean(dataGovApiKey),
      hasResourceId: Boolean(dataGovResourceId),
      endpointBase: 'https://api.data.gov.in/resource/',
      missingEnvVars: dataGovMissing,
      portalUrl: 'https://data.gov.in',
      statusMessage: dataGovConfigured
        ? 'data.gov.in OGD API credentials detected on server. Ready to fetch National Hospital Directory records.'
        : 'Not connected: Server environment requires DATA_GOV_IN_API_KEY and the active National Hospital Directory DATA_GOV_IN_RESOURCE_ID from data.gov.in.',
    },
    supportedUploadFormats: [
      'ABDM HFR Official JSON export',
      'data.gov.in National Hospital Directory CSV / JSON',
      'State Health Department / VishPath Official CSV / JSON',
    ],
  };
}

function parseCoordinatePair(raw: unknown): { lat: number; lng: number } | null {
  if (typeof raw !== 'string') return null;
  const match = raw.trim().match(/(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
}

function normalizePhoneField(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  const text = String(raw).trim();
  if (!text || /^n\/?a$/i.test(text) || /^none$/i.test(text) || /^0+$/.test(text)) {
    return '';
  }
  // If a dataset lists multiple numbers separated by comma/slash/semicolon, take the first valid one
  const firstCandidate = text.split(/[,;/]/)[0]?.trim() ?? '';
  return firstCandidate;
}

function parseIsoOrFallback(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const d = new Date(raw.trim());
  if (Number.isNaN(d.getTime())) return null;
  if (d.getTime() > Date.now() + 5 * 60 * 1000) return null;
  return d.toISOString();
}

function buildCompositeDedupKey(record: {
  name: string;
  state: string;
  district: string;
  coordinates: { lat: number; lng: number };
}): string {
  const normName = record.name.toLowerCase().replace(/[^a-z0-9]/g, '');
  const normState = record.state.toLowerCase().replace(/[^a-z0-9]/g, '');
  const normDist = record.district.toLowerCase().replace(/[^a-z0-9]/g, '');
  const latRound = record.coordinates.lat.toFixed(3);
  const lngRound = record.coordinates.lng.toFixed(3);
  return `${normName}|${normState}|${normDist}|${latRound}|${lngRound}`;
}

interface RawNormalizedCandidate {
  facilityId: string;
  name: string;
  facilityType: string;
  ownership?: string;
  address: string;
  pincode?: string;
  state: string;
  district: string;
  city: string;
  lat: string | number;
  lng: string | number;
  officialPhone: string;
  emergencyPhone?: string;
  emergencyDepartment: string;
  emergencyDepartmentDetails: string;
  emergencyVerificationStatus: EmergencyVerificationStatus;
  registrySourceType: RegistrySourceType;
  dataSource: string;
  dataSourceUrl?: string;
  verificationDate: string;
  lastUpdatedAt: string;
  verifiedBy: string;
}

function validateCandidate(
  input: RawNormalizedCandidate
): { record: ValidatedHospitalFacility | null; errors: string[] } {
  const errors: string[] = [];

  const facilityId = input.facilityId.trim();
  const name = input.name.trim();
  const facilityType = input.facilityType.trim() || 'Healthcare Facility';
  const ownership = input.ownership?.trim() || undefined;
  const address = input.address.trim();
  const pincode = input.pincode?.trim() || undefined;
  const matchedState = canonicalizeIndianState(input.state);
  const district = input.district.trim();
  const city = (input.city.trim() || district).trim();
  const officialPhone = normalizePhoneField(input.officialPhone);
  const emergencyPhone = normalizePhoneField(input.emergencyPhone);
  const dataSource = input.dataSource.trim();
  const dataSourceUrl = input.dataSourceUrl?.trim() || undefined;
  const verifiedBy = input.verifiedBy.trim();

  if (facilityId.length < 2) {
    errors.push('Official facility ID is required.');
  }
  if (name.length < 3) {
    errors.push('Hospital name is required (minimum 3 characters).');
  }
  if (address.length < 8) {
    errors.push('Full verifiable hospital address is required (minimum 8 characters).');
  }
  if (
    DISALLOWED_DEMO_PATTERN.test(name) ||
    DISALLOWED_DEMO_PATTERN.test(address) ||
    DISALLOWED_DEMO_PATTERN.test(dataSource)
  ) {
    errors.push('Demo, sample, mock, or fictional records are strictly rejected.');
  }
  if (!matchedState) {
    errors.push(`State/UT "${input.state || '(empty)'}" is not an official Indian State or Union Territory.`);
  }
  if (district.length < 2) {
    errors.push('District name is required.');
  }
  if (city.length < 2) {
    errors.push('City / town name is required.');
  }

  const lat = Number(input.lat);
  const lng = Number(input.lng);
  if (
    input.lat === '' ||
    input.lng === '' ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng)
  ) {
    errors.push('Valid numeric latitude and longitude coordinates are required.');
  } else if (
    lat < INDIA_BOUNDS.minLat ||
    lat > INDIA_BOUNDS.maxLat ||
    lng < INDIA_BOUNDS.minLng ||
    lng > INDIA_BOUNDS.maxLng
  ) {
    errors.push('Coordinates fall outside verified India geographic bounds.');
  }

  const phoneDigits = officialPhone.replace(/[^\d]/g, '');
  if (
    phoneDigits.length < 7 ||
    phoneDigits.length > 15 ||
    PLACEHOLDER_PHONE_PATTERN.test(officialPhone)
  ) {
    errors.push('A valid official contact number (7–15 digits, non-placeholder) is required.');
  }

  if (emergencyPhone) {
    const emergencyDigits = emergencyPhone.replace(/[^\d]/g, '');
    if (
      emergencyDigits.length < 7 ||
      emergencyDigits.length > 15 ||
      PLACEHOLDER_PHONE_PATTERN.test(emergencyPhone)
    ) {
      errors.push('Emergency phone number is invalid.');
    }
  }

  if (dataSource.length < 4) {
    errors.push('Official data source attribution is required.');
  }

  if (dataSourceUrl) {
    try {
      const parsed = new URL(dataSourceUrl);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        errors.push('Source URL must use http:// or https://.');
      }
    } catch {
      errors.push('Source URL is malformed.');
    }
  }

  const verifiedIso = parseIsoOrFallback(input.verificationDate);
  if (!verifiedIso) {
    errors.push('A valid non-future verification date is required.');
  }

  const lastUpdatedIso = parseIsoOrFallback(input.lastUpdatedAt) ?? verifiedIso;

  if (verifiedBy.length < 2) {
    errors.push('Verifier or official registry authority name is required.');
  }

  if (errors.length > 0 || !matchedState || !verifiedIso || !lastUpdatedIso) {
    return { record: null, errors };
  }

  const emergencyDepartment: EmergencyDepartmentStatus = VALID_EMERGENCY_STATUSES.includes(
    input.emergencyDepartment as EmergencyDepartmentStatus
  )
    ? (input.emergencyDepartment as EmergencyDepartmentStatus)
    : 'Emergency Status Unspecified';

  const emergencyVerificationStatus: EmergencyVerificationStatus =
    input.emergencyVerificationStatus === 'INDEPENDENTLY_VERIFIED'
      ? 'INDEPENDENTLY_VERIFIED'
      : 'REGISTERED_ONLY';

  const safeSlug = facilityId.toLowerCase().replace(/[^a-z0-9-_]+/g, '-');
  const stableId = `${input.registrySourceType.toLowerCase()}-${safeSlug}`;

  return {
    record: {
      id: stableId,
      facilityId,
      name,
      facilityType,
      ownership,
      address,
      pincode,
      state: matchedState,
      district,
      city,
      coordinates: {
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
      },
      officialPhone,
      emergencyPhone: emergencyPhone || undefined,
      emergencyDepartment,
      emergencyDepartmentDetails:
        input.emergencyDepartmentDetails.trim() ||
        'Registered healthcare facility. Confirm 24/7 emergency and antivenom services directly by phone.',
      emergencyVerificationStatus,
      registrySourceType: input.registrySourceType,
      dataSource,
      dataSourceUrl,
      verificationDate: verifiedIso,
      lastUpdatedAt: lastUpdatedIso,
      verifiedBy,
      isSourceVerified: true,
    },
    errors: [],
  };
}

/** RFC-4180 CSV parser supporting quoted commas and escaped quotes */
function parseCsvLines(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i += 1) {
    const ch = csvText[i];
    const next = csvText[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField);
      currentField = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && next === '\n') i += 1;
      currentRow.push(currentField);
      if (currentRow.some((cell) => cell.trim() !== '')) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    if (currentRow.some((cell) => cell.trim() !== '')) {
      rows.push(currentRow);
    }
  }

  return rows;
}

function mapAbdmHfrRecord(raw: Record<string, unknown>, fallbackDateIso: string): RawNormalizedCandidate {
  const addrObj =
    raw.address && typeof raw.address === 'object'
      ? (raw.address as Record<string, unknown>)
      : {};
  const contactObj =
    raw.contactDetails && typeof raw.contactDetails === 'object'
      ? (raw.contactDetails as Record<string, unknown>)
      : {};
  const geoObj =
    raw.geoLocation && typeof raw.geoLocation === 'object'
      ? (raw.geoLocation as Record<string, unknown>)
      : {};

  const addrLine =
    typeof addrObj.line === 'string'
      ? addrObj.line
      : typeof addrObj.addressLine1 === 'string'
        ? [addrObj.addressLine1, typeof addrObj.addressLine2 === 'string' ? addrObj.addressLine2 : '']
            .filter(Boolean)
            .join(', ')
        : typeof raw.address === 'string'
          ? raw.address
          : '';
  const addrCity = typeof addrObj.city === 'string' ? addrObj.city : '';
  const addrDistrict =
    typeof addrObj.district === 'string'
      ? addrObj.district
      : typeof addrObj.districtName === 'string'
        ? addrObj.districtName
        : '';
  const addrState =
    typeof addrObj.state === 'string'
      ? addrObj.state
      : typeof addrObj.stateName === 'string'
        ? addrObj.stateName
        : '';

  const addressParts = [
    addrLine,
    addrCity,
    addrDistrict,
    addrState,
    typeof addrObj.pincode === 'string' || typeof addrObj.pincode === 'number'
      ? String(addrObj.pincode)
      : '',
  ].filter(Boolean);

  const rawLat =
    raw.latitude ?? geoObj.latitude ?? addrObj.latitude ?? '';
  const rawLng =
    raw.longitude ?? geoObj.longitude ?? addrObj.longitude ?? '';

  const officialPhone =
    normalizePhoneField(contactObj.landline) ||
    normalizePhoneField(contactObj.mobile) ||
    normalizePhoneField(contactObj.phone) ||
    normalizePhoneField(contactObj.contactNumber) ||
    normalizePhoneField(raw.contactNumber);

  const emergencyPhone = normalizePhoneField(contactObj.emergencyContact);
  const updatedAt =
    typeof raw.updatedTimestamp === 'string'
      ? raw.updatedTimestamp
      : typeof raw.lastUpdatedAt === 'string'
        ? raw.lastUpdatedAt
        : fallbackDateIso;

  return {
    facilityId: String(raw.facilityId ?? raw.hfrId ?? '').trim(),
    name: String(raw.facilityName ?? raw.name ?? '').trim(),
    facilityType: String(raw.facilityType ?? raw.facilitySubType ?? 'ABDM Registered Facility').trim(),
    ownership: typeof raw.ownership === 'string' ? raw.ownership : undefined,
    address: addressParts.join(', '),
    pincode:
      typeof addrObj.pincode === 'string' || typeof addrObj.pincode === 'number'
        ? String(addrObj.pincode)
        : undefined,
    state: String(addrState || raw.state || raw.stateName || '').trim(),
    district: String(addrDistrict || raw.district || raw.districtName || '').trim(),
    city: String(addrCity || addrObj.subDistrict || addrDistrict || raw.city || '').trim(),
    lat: rawLat as string | number,
    lng: rawLng as string | number,
    officialPhone,
    emergencyPhone: emergencyPhone || undefined,
    // Official HFR registration does NOT independently confirm 24/7 snakebite emergency readiness
    emergencyDepartment: 'Emergency Status Unspecified',
    emergencyDepartmentDetails:
      'Officially registered in ABDM Health Facility Registry (HFR). Emergency department readiness and antivenom availability must be independently confirmed.',
    emergencyVerificationStatus: 'REGISTERED_ONLY',
    registrySourceType: 'ABDM_HFR',
    dataSource: 'ABDM Health Facility Registry (HFR)',
    dataSourceUrl: 'https://hfr.abdm.gov.in',
    verificationDate:
      typeof raw.verifiedAt === 'string'
        ? raw.verifiedAt
        : typeof raw.createdTimestamp === 'string'
          ? raw.createdTimestamp
          : updatedAt,
    lastUpdatedAt: updatedAt,
    verifiedBy: 'National Health Authority (ABDM HFR)',
  };
}

function mapDataGovInRecord(
  raw: Record<string, unknown>,
  rowIndex: number,
  fallbackDateIso: string,
  resourceId?: string
): RawNormalizedCandidate {
  const get = (...keys: string[]): string => {
    for (const k of keys) {
      for (const actualKey of Object.keys(raw)) {
        if (actualKey.toLowerCase() === k.toLowerCase()) {
          const val = raw[actualKey];
          if (val !== undefined && val !== null && String(val).trim() !== '') {
            return String(val).trim();
          }
        }
      }
    }
    return '';
  };

  const coordStr = get('location_coordinates', 'coordinates', 'geo_coordinates');
  const parsedPair = parseCoordinatePair(coordStr);
  const lat = get('latitude', 'lat') || (parsedPair ? parsedPair.lat : '');
  const lng = get('longitude', 'lng', 'lon') || (parsedPair ? parsedPair.lng : '');

  const addressBase = get(
    'address_original_first_line',
    'address',
    'hospital_address',
    'location'
  );
  const district = get('district');
  const state = get('state');
  const city = get('town', 'city', 'subdistrict', 'location') || district;
  const pincode = get('pincode', 'pin_code');

  const fullAddress = [addressBase, city && !addressBase.includes(city) ? city : '', district && !addressBase.includes(district) ? district : '', state && !addressBase.includes(state) ? state : '', pincode]
    .filter(Boolean)
    .join(', ');

  const officialPhone =
    normalizePhoneField(get('telephone', 'official_phone', 'phone', 'landline')) ||
    normalizePhoneField(get('mobile_number', 'mobile')) ||
    normalizePhoneField(get('emergency_num', 'emergency_phone'));

  const emergencyPhone = normalizePhoneField(get('emergency_num', 'emergency_phone'));
  const srNo = get('facility_id', 'nin_id', 'sr_no', 'id') || `ogd-row-${rowIndex}`;

  return {
    facilityId: srNo.startsWith('OGD-') || srNo.startsWith('IN') ? srNo : `OGD-${srNo}`,
    name: get('hospital_name', 'facility_name', 'name'),
    facilityType:
      get('hospital_category', 'facility_type', 'hospital_care_type', 'discipline_systems_of_medicine') ||
      'National Hospital Directory Facility',
    ownership: get('hospital_category', 'ownership') || undefined,
    address: fullAddress,
    pincode: pincode || undefined,
    state,
    district,
    city,
    lat,
    lng,
    officialPhone,
    emergencyPhone: emergencyPhone || undefined,
    emergencyDepartment: 'Emergency Status Unspecified',
    emergencyDepartmentDetails:
      'Listed in official data.gov.in National Hospital Directory. Emergency care hours and antivenom stock are NOT independently verified from this dataset.',
    emergencyVerificationStatus: 'REGISTERED_ONLY',
    registrySourceType: 'DATA_GOV_IN',
    dataSource: 'National Hospital Directory (data.gov.in / MoHFW)',
    dataSourceUrl: resourceId
      ? `https://data.gov.in/resource/${encodeURIComponent(resourceId)}`
      : 'https://data.gov.in',
    verificationDate: get('verification_date', 'last_updated') || fallbackDateIso,
    lastUpdatedAt: get('last_updated_at', 'last_updated', 'updated_at') || fallbackDateIso,
    verifiedBy: 'Open Government Data Platform India (data.gov.in)',
  };
}

function mapStandardOfficialRecord(
  raw: Record<string, unknown>,
  rowIndex: number,
  fallbackDateIso: string
): RawNormalizedCandidate {
  const get = (...keys: string[]): string => {
    for (const k of keys) {
      for (const actualKey of Object.keys(raw)) {
        if (actualKey.toLowerCase() === k.toLowerCase()) {
          const val = raw[actualKey];
          if (val !== undefined && val !== null && String(val).trim() !== '') {
            return String(val).trim();
          }
        }
      }
    }
    return '';
  };

  const coordPair = parseCoordinatePair(get('location_coordinates', 'coordinates'));
  const lat = get('lat', 'latitude') || (coordPair ? coordPair.lat : '');
  const lng = get('lng', 'longitude', 'lon') || (coordPair ? coordPair.lng : '');

  const rawSourceType = get('registry_source_type', 'registrysourcetype').toUpperCase();
  const registrySourceType: RegistrySourceType =
    rawSourceType === 'ABDM_HFR' ||
    rawSourceType === 'DATA_GOV_IN' ||
    rawSourceType === 'STATE_HEALTH_DIRECTORY' ||
    rawSourceType === 'AUTHORIZED_STAFF_ENTRY'
      ? (rawSourceType as RegistrySourceType)
      : 'STATE_HEALTH_DIRECTORY';

  const rawEmergVerif = get('emergency_verification_status', 'emergencyverificationstatus').toUpperCase();
  const emergencyVerificationStatus: EmergencyVerificationStatus =
    rawEmergVerif === 'INDEPENDENTLY_VERIFIED' ? 'INDEPENDENTLY_VERIFIED' : 'REGISTERED_ONLY';

  const verificationDate = get('verification_date', 'verificationdate') || fallbackDateIso;
  const lastUpdatedAt =
    get('last_updated_at', 'lastupdatedat', 'updated_at') || verificationDate;

  return {
    facilityId: get('facility_id', 'facilityid', 'hfr_id', 'nin_id', 'id') || `OFF-${rowIndex}`,
    name: get('name', 'hospital_name', 'facility_name'),
    facilityType: get('facility_type', 'facilitytype') || 'Healthcare Facility',
    ownership: get('ownership') || undefined,
    address: get('address', 'full_address'),
    pincode: get('pincode', 'pin_code') || undefined,
    state: get('state'),
    district: get('district'),
    city: get('city', 'town') || get('district'),
    lat,
    lng,
    officialPhone: get('official_phone', 'officialphone', 'phone', 'telephone'),
    emergencyPhone: get('emergency_phone', 'emergencyphone', 'emergency_num') || undefined,
    emergencyDepartment:
      get('emergency_department', 'emergencydepartment') || 'Emergency Status Unspecified',
    emergencyDepartmentDetails: get('emergency_department_details', 'emergencydepartmentdetails'),
    emergencyVerificationStatus,
    registrySourceType,
    dataSource: get('data_source', 'datasource'),
    dataSourceUrl: get('data_source_url', 'datasourceurl', 'source_url') || undefined,
    verificationDate,
    lastUpdatedAt,
    verifiedBy: get('verified_by', 'verifiedby'),
  };
}

function detectDatasetSchema(
  records: Record<string, unknown>[]
): 'ABDM_HFR_JSON' | 'DATA_GOV_IN_DATASET' | 'OFFICIAL_STANDARD' {
  const sample = records[0] ?? {};
  const keys = Object.keys(sample).map((k) => k.toLowerCase());

  if (keys.includes('facilityid') && (keys.includes('facilityname') || keys.includes('statelgdcode'))) {
    return 'ABDM_HFR_JSON';
  }
  if (
    keys.includes('hospital_name') ||
    keys.includes('location_coordinates') ||
    keys.includes('address_original_first_line') ||
    keys.includes('emergency_num')
  ) {
    return 'DATA_GOV_IN_DATASET';
  }
  return 'OFFICIAL_STANDARD';
}

/**
 * Validates, normalizes, and deduplicates an official dataset (ABDM HFR JSON,
 * data.gov.in National Hospital Directory CSV/JSON, or Standard Official CSV/JSON).
 */
export function validateAndNormalizeOfficialDataset(
  fileContent: string,
  format: 'json' | 'csv',
  existingKeys?: { facilityIds?: string[]; compositeKeys?: string[] },
  options?: { forcedSchema?: 'ABDM_HFR_JSON' | 'DATA_GOV_IN_DATASET' | 'OFFICIAL_STANDARD'; resourceId?: string }
): ServerImportValidationResponse {
  let rawRows: Record<string, unknown>[] = [];

  if (format === 'json') {
    let parsed: unknown;
    try {
      parsed = JSON.parse(fileContent);
    } catch {
      throw new Error('Invalid JSON syntax. Upload a valid JSON array or official API export.');
    }

    if (Array.isArray(parsed)) {
      rawRows = parsed.filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'));
    } else if (parsed && typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>;
      if (Array.isArray(obj.results)) {
        rawRows = obj.results as Record<string, unknown>[];
      } else if (Array.isArray(obj.records)) {
        rawRows = obj.records as Record<string, unknown>[];
      } else if (Array.isArray(obj.facilities)) {
        rawRows = obj.facilities as Record<string, unknown>[];
      } else {
        throw new Error(
          'JSON dataset must be an array of hospital records or an official export containing "results", "records", or "facilities".'
        );
      }
    } else {
      throw new Error('JSON dataset must contain official hospital objects.');
    }
  } else {
    const csvRows = parseCsvLines(fileContent);
    if (csvRows.length < 2) {
      throw new Error('CSV dataset must include a header row and at least one hospital row.');
    }
    const headers = csvRows[0].map((h) => h.trim());
    rawRows = csvRows.slice(1).map((cells) => {
      const obj: Record<string, unknown> = {};
      headers.forEach((header, idx) => {
        if (header) obj[header] = (cells[idx] ?? '').trim();
      });
      return obj;
    });
  }

  if (rawRows.length === 0) {
    throw new Error('Dataset contains zero hospital records.');
  }

  const detectedSchema = options?.forcedSchema ?? detectDatasetSchema(rawRows);
  const nowIso = new Date().toISOString();

  const seenFacilityIds = new Set<string>(
    (existingKeys?.facilityIds ?? []).map((id) => id.trim().toLowerCase()).filter(Boolean)
  );
  const seenCompositeKeys = new Set<string>(existingKeys?.compositeKeys ?? []);

  const validRecords: ValidatedHospitalFacility[] = [];
  const rejectedRows: ServerImportValidationResponse['rejectedRows'] = [];
  const duplicatesSkipped: ServerImportValidationResponse['duplicatesSkipped'] = [];
  const statesSet = new Set<string>();

  rawRows.forEach((row, idx) => {
    const rowNumber = idx + 1;
    let candidate: RawNormalizedCandidate;

    if (detectedSchema === 'ABDM_HFR_JSON') {
      candidate = mapAbdmHfrRecord(row, nowIso);
    } else if (detectedSchema === 'DATA_GOV_IN_DATASET') {
      candidate = mapDataGovInRecord(row, rowNumber, nowIso, options?.resourceId);
    } else {
      candidate = mapStandardOfficialRecord(row, rowNumber, nowIso);
    }

    const { record, errors } = validateCandidate(candidate);
    if (!record) {
      rejectedRows.push({
        rowIndex: rowNumber,
        hospitalName: candidate.name || undefined,
        facilityId: candidate.facilityId || undefined,
        reasons: errors,
      });
      return;
    }

    const normFacilityId = record.facilityId.toLowerCase();
    const compositeKey = buildCompositeDedupKey(record);

    if (seenFacilityIds.has(normFacilityId)) {
      duplicatesSkipped.push({
        rowIndex: rowNumber,
        hospitalName: record.name,
        facilityId: record.facilityId,
        reason: `Duplicate facility ID (${record.facilityId}) already present.`,
      });
      return;
    }

    if (seenCompositeKeys.has(compositeKey)) {
      duplicatesSkipped.push({
        rowIndex: rowNumber,
        hospitalName: record.name,
        facilityId: record.facilityId,
        reason: 'Duplicate hospital name, district, and coordinates already present.',
      });
      return;
    }

    seenFacilityIds.add(normFacilityId);
    seenCompositeKeys.add(compositeKey);
    statesSet.add(record.state);
    validRecords.push(record);
  });

  return {
    detectedSchema,
    validRecords,
    rejectedRows,
    duplicateCount: duplicatesSkipped.length,
    duplicatesSkipped,
    statesCovered: Array.from(statesSet).sort(),
  };
}

/**
 * Live ABDM Health Facility Registry (HFR) API Sync Connector:
 * Authenticates via documented ABDM Gateway session endpoint (client_credentials)
 * and queries the HFR facility search API when server credentials are configured.
 */
export async function syncFromAbdmHfrApi(params: {
  state?: string;
  district?: string;
  facilityName?: string;
  existingFacilityIds?: string[];
}): Promise<ServerImportValidationResponse & { sourceEndpoint: string }> {
  const status = getOfficialDirectoryStatus().abdmHfr;
  if (!status.configured) {
    const err = new Error(
      `ABDM HFR API is not connected. Missing server environment variables: ${status.missingEnvVars.join(', ')}. Register for ABDM M4 HFR access at https://sandbox.abdm.gov.in and configure credentials on the server.`
    );
    (err as Error & { code?: string; statusCode?: number }).code = 'ABDM_CREDENTIALS_MISSING';
    (err as Error & { code?: string; statusCode?: number }).statusCode = 503;
    throw err;
  }

  const clientId = process.env.ABDM_CLIENT_ID!.trim();
  const clientSecret = process.env.ABDM_CLIENT_SECRET!.trim();

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 20_000);

  try {
    // Step 1: Exchange ABDM clientId + clientSecret for Gateway Bearer accessToken
    const sessionRes = await fetch(status.gatewayUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        clientId,
        clientSecret,
        grantType: 'client_credentials',
      }),
      signal: controller.signal,
    });

    if (!sessionRes.ok) {
      const err = new Error(
        `ABDM Gateway session authentication failed (HTTP ${sessionRes.status}). Verify ABDM_CLIENT_ID, ABDM_CLIENT_SECRET, and NHA HFR role approval.`
      );
      (err as Error & { code?: string; statusCode?: number }).code = 'ABDM_AUTH_FAILED';
      (err as Error & { code?: string; statusCode?: number }).statusCode = 502;
      throw err;
    }

    const sessionData = (await sessionRes.json()) as { accessToken?: string };
    if (!sessionData.accessToken) {
      const err = new Error('ABDM Gateway did not return an accessToken.');
      (err as Error & { code?: string; statusCode?: number }).code = 'ABDM_TOKEN_MISSING';
      (err as Error & { code?: string; statusCode?: number }).statusCode = 502;
      throw err;
    }

    // Step 2: Query ABDM HFR facility search endpoint
    const searchUrl = `${status.hfrBaseUrl}/facility/search`;
    const searchPayload: Record<string, string> = {};
    if (params.state) searchPayload.state = params.state;
    if (params.district) searchPayload.district = params.district;
    if (params.facilityName) searchPayload.facilityName = params.facilityName;

    const hfrRes = await fetch(searchUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${sessionData.accessToken}`,
      },
      body: JSON.stringify(searchPayload),
      signal: controller.signal,
    });

    if (!hfrRes.ok) {
      const err = new Error(
        `ABDM HFR facility search failed (HTTP ${hfrRes.status}). Confirm HFR API scope and endpoint approval on ABDM Sandbox/Production.`
      );
      (err as Error & { code?: string; statusCode?: number }).code = 'ABDM_SEARCH_FAILED';
      (err as Error & { code?: string; statusCode?: number }).statusCode = 502;
      throw err;
    }

    const rawText = await hfrRes.text();
    const validated = validateAndNormalizeOfficialDataset(
      rawText,
      'json',
      { facilityIds: params.existingFacilityIds },
      { forcedSchema: 'ABDM_HFR_JSON' }
    );

    return {
      ...validated,
      sourceEndpoint: searchUrl,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Live data.gov.in (OGD India) National Hospital Directory API Sync Connector:
 * Queries https://api.data.gov.in/resource/<DATA_GOV_IN_RESOURCE_ID> strictly server-side.
 */
export async function syncFromDataGovInApi(params: {
  state?: string;
  district?: string;
  limit?: number;
  offset?: number;
  existingFacilityIds?: string[];
}): Promise<ServerImportValidationResponse & { sourceEndpoint: string }> {
  const status = getOfficialDirectoryStatus().dataGovIn;
  if (!status.configured) {
    const err = new Error(
      `data.gov.in National Hospital Directory API is not connected. Missing server environment variables: ${status.missingEnvVars.join(', ')}. Generate a free API key and copy the active National Hospital Directory resource ID from https://data.gov.in.`
    );
    (err as Error & { code?: string; statusCode?: number }).code = 'DATA_GOV_CREDENTIALS_MISSING';
    (err as Error & { code?: string; statusCode?: number }).statusCode = 503;
    throw err;
  }

  const apiKey = process.env.DATA_GOV_IN_API_KEY!.trim();
  const resourceId = process.env.DATA_GOV_IN_RESOURCE_ID!.trim();

  if (!/^[a-zA-Z0-9-]{8,64}$/.test(resourceId)) {
    const err = new Error('DATA_GOV_IN_RESOURCE_ID contains invalid characters.');
    (err as Error & { code?: string; statusCode?: number }).code = 'INVALID_RESOURCE_ID';
    (err as Error & { code?: string; statusCode?: number }).statusCode = 400;
    throw err;
  }

  const safeLimit = Math.min(Math.max(Number(params.limit) || 50, 1), 200);
  const safeOffset = Math.max(Number(params.offset) || 0, 0);

  const url = new URL(`https://api.data.gov.in/resource/${encodeURIComponent(resourceId)}`);
  url.searchParams.set('api-key', apiKey);
  url.searchParams.set('format', 'json');
  url.searchParams.set('limit', String(safeLimit));
  url.searchParams.set('offset', String(safeOffset));
  if (params.state) url.searchParams.set('filters[State]', params.state);
  if (params.district) url.searchParams.set('filters[District]', params.district);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 20_000);

  try {
    const res = await fetch(url.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (!res.ok) {
      const err = new Error(
        `data.gov.in API request failed (HTTP ${res.status}). Check DATA_GOV_IN_API_KEY and DATA_GOV_IN_RESOURCE_ID.`
      );
      (err as Error & { code?: string; statusCode?: number }).code = 'DATA_GOV_REQUEST_FAILED';
      (err as Error & { code?: string; statusCode?: number }).statusCode = 502;
      throw err;
    }

    const rawText = await res.text();
    const validated = validateAndNormalizeOfficialDataset(
      rawText,
      'json',
      { facilityIds: params.existingFacilityIds },
      { forcedSchema: 'DATA_GOV_IN_DATASET', resourceId }
    );

    return {
      ...validated,
      sourceEndpoint: `https://api.data.gov.in/resource/${resourceId}`,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}
