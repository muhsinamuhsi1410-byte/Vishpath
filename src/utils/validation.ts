import { ALL_INDIAN_STATES_AND_UT_NAMES } from '../data/indiaLocationsData';
import type {
  EmergencyDepartmentStatus,
  EmergencyVerificationStatus,
  HospitalFacility,
  RegistrySourceType,
  StaffConfirmedStockStatus,
} from '../types';

export interface StockUpdateFormValues {
  status: StaffConfirmedStockStatus;
  quantityInput: string;
  updatedBy: string;
  lastUpdatedLocal: string;
  notes: string;
}

export interface ValidationErrors {
  quantityInput?: string;
  updatedBy?: string;
  lastUpdatedLocal?: string;
}

export interface HospitalRegistrationInput {
  id?: string;
  facilityId?: string;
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
  emergencyDepartment: EmergencyDepartmentStatus | string;
  emergencyDepartmentDetails: string;
  emergencyVerificationStatus?: EmergencyVerificationStatus | string;
  registrySourceType?: RegistrySourceType | string;
  dataSource: string;
  dataSourceUrl?: string;
  verificationDate: string;
  lastUpdatedAt?: string;
  verifiedBy: string;
}

const VALID_EMERGENCY_STATUSES: EmergencyDepartmentStatus[] = [
  '24/7 Emergency Department',
  'Daytime Emergency Department',
  'Stabilization / Referral Unit',
  'Emergency Status Unspecified',
];

const VALID_REGISTRY_SOURCES: RegistrySourceType[] = [
  'ABDM_HFR',
  'DATA_GOV_IN',
  'STATE_HEALTH_DIRECTORY',
  'AUTHORIZED_STAFF_ENTRY',
];

const STATE_ALIASES: Record<string, string> = {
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

export function canonicalizeIndianStateName(rawState: string): string | null {
  const cleaned = rawState.trim().replace(/\s+/g, ' ');
  if (!cleaned) return null;
  const exact = ALL_INDIAN_STATES_AND_UT_NAMES.find(
    (s) => s.toLowerCase() === cleaned.toLowerCase()
  );
  if (exact) return exact;
  return STATE_ALIASES[cleaned.toLowerCase()] ?? null;
}

export function buildHospitalCompositeKey(record: {
  name: string;
  state: string;
  district: string;
  coordinates: { lat: number; lng: number };
}): string {
  const normName = record.name.toLowerCase().replace(/[^a-z0-9]/g, '');
  const normState = record.state.toLowerCase().replace(/[^a-z0-9]/g, '');
  const normDist = record.district.toLowerCase().replace(/[^a-z0-9]/g, '');
  return `${normName}|${normState}|${normDist}|${record.coordinates.lat.toFixed(3)}|${record.coordinates.lng.toFixed(3)}`;
}

/** Reject obvious placeholder/fictional phrases in imported or entered records */
const DISALLOWED_DEMO_PATTERN = /\b(demo\s*data|fictional|fake|placeholder|sample\s*hospital|mock)\b/i;
const PLACEHOLDER_PHONE_PATTERN = /\b000[\s-]?0\d{3}\b/;

/** Geographic bounding box covering all of India (including islands and Ladakh) */
const INDIA_BOUNDS = {
  minLat: 6.4,
  maxLat: 37.6,
  minLng: 68.0,
  maxLng: 97.6,
};

export function validateVerifiedHospitalRecord(
  input: HospitalRegistrationInput
): { record: HospitalFacility | null; errors: string[] } {
  const errors: string[] = [];

  const name = String(input.name ?? '').trim();
  const facilityType = String(input.facilityType ?? '').trim() || 'Healthcare Facility';
  const ownership = String(input.ownership ?? '').trim() || undefined;
  const address = String(input.address ?? '').trim();
  const pincode = String(input.pincode ?? '').trim() || undefined;
  const state = String(input.state ?? '').trim();
  const district = String(input.district ?? '').trim();
  const city = String(input.city ?? '').trim();
  const officialPhone = String(input.officialPhone ?? '').trim();
  const emergencyPhone = String(input.emergencyPhone ?? '').trim();
  const emergencyDepartmentRaw = String(input.emergencyDepartment ?? '').trim();
  const emergencyDepartmentDetails = String(input.emergencyDepartmentDetails ?? '').trim();
  const dataSource = String(input.dataSource ?? '').trim();
  const dataSourceUrl = String(input.dataSourceUrl ?? '').trim();
  const verificationDate = String(input.verificationDate ?? '').trim();
  const lastUpdatedRaw = String(input.lastUpdatedAt ?? '').trim();
  const verifiedBy = String(input.verifiedBy ?? '').trim();
  const rawFacilityId = String(input.facilityId ?? '').trim();

  if (name.length < 3) {
    errors.push('Hospital name is required (minimum 3 characters).');
  }
  if (address.length < 8) {
    errors.push('Full verifiable hospital address is required.');
  }
  if (
    DISALLOWED_DEMO_PATTERN.test(name) ||
    DISALLOWED_DEMO_PATTERN.test(address) ||
    DISALLOWED_DEMO_PATTERN.test(dataSource)
  ) {
    errors.push('Demo, sample, mock, or fictional records are strictly rejected.');
  }

  const matchedState = canonicalizeIndianStateName(state);
  if (!matchedState) {
    errors.push(`State/UT "${state || '(empty)'}" must match an official Indian State or Union Territory.`);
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
    errors.push('Verified numeric latitude and longitude coordinates are required.');
  } else if (
    lat < INDIA_BOUNDS.minLat ||
    lat > INDIA_BOUNDS.maxLat ||
    lng < INDIA_BOUNDS.minLng ||
    lng > INDIA_BOUNDS.maxLng
  ) {
    errors.push('Coordinates must fall within verified India geographic bounds.');
  }

  const phoneDigits = officialPhone.replace(/[^\d]/g, '');
  if (phoneDigits.length < 7 || phoneDigits.length > 15 || PLACEHOLDER_PHONE_PATTERN.test(officialPhone)) {
    errors.push('A valid official hospital contact number is required (no placeholder numbers).');
  }

  if (emergencyPhone) {
    const emergencyDigits = emergencyPhone.replace(/[^\d]/g, '');
    if (
      emergencyDigits.length < 7 ||
      emergencyDigits.length > 15 ||
      PLACEHOLDER_PHONE_PATTERN.test(emergencyPhone)
    ) {
      errors.push('Emergency phone number must be valid if provided.');
    }
  }

  const emergencyDepartment: EmergencyDepartmentStatus = VALID_EMERGENCY_STATUSES.includes(
    emergencyDepartmentRaw as EmergencyDepartmentStatus
  )
    ? (emergencyDepartmentRaw as EmergencyDepartmentStatus)
    : 'Emergency Status Unspecified';

  if (dataSource.length < 4) {
    errors.push(
      'An identifiable official data source is required (e.g., ABDM HFR, State Health Department, or data.gov.in).'
    );
  }

  if (dataSourceUrl) {
    try {
      const parsedUrl = new URL(dataSourceUrl);
      if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
        errors.push('Data source URL must use http:// or https://.');
      }
    } catch {
      errors.push('Data source URL is not a valid web address.');
    }
  }

  let verifiedIso = '';
  if (!verificationDate) {
    errors.push('Verification date is required.');
  } else {
    const parsedDate = new Date(verificationDate);
    if (Number.isNaN(parsedDate.getTime())) {
      errors.push('Verification date must be a valid ISO date.');
    } else if (parsedDate.getTime() > Date.now() + 5 * 60 * 1000) {
      errors.push('Verification date cannot be in the future.');
    } else {
      verifiedIso = parsedDate.toISOString();
    }
  }

  let lastUpdatedIso = verifiedIso;
  if (lastUpdatedRaw) {
    const parsedUpdated = new Date(lastUpdatedRaw);
    if (Number.isNaN(parsedUpdated.getTime())) {
      errors.push('Last-updated date must be a valid ISO date if provided.');
    } else if (parsedUpdated.getTime() > Date.now() + 5 * 60 * 1000) {
      errors.push('Last-updated date cannot be in the future.');
    } else {
      lastUpdatedIso = parsedUpdated.toISOString();
    }
  }

  if (verifiedBy.length < 2) {
    errors.push('Verifier name or authority is required.');
  }

  if (errors.length > 0 || !matchedState) {
    return { record: null, errors };
  }

  const normalizedSourceTypeRaw = String(input.registrySourceType ?? '').trim().toUpperCase();
  const registrySourceType: RegistrySourceType = VALID_REGISTRY_SOURCES.includes(
    normalizedSourceTypeRaw as RegistrySourceType
  )
    ? (normalizedSourceTypeRaw as RegistrySourceType)
    : dataSource.toLowerCase().includes('abdm') || dataSource.toLowerCase().includes('hfr')
      ? 'ABDM_HFR'
      : dataSource.toLowerCase().includes('data.gov')
        ? 'DATA_GOV_IN'
        : 'STATE_HEALTH_DIRECTORY';

  const normalizedEmergVerif = String(input.emergencyVerificationStatus ?? '').trim().toUpperCase();
  const emergencyVerificationStatus: EmergencyVerificationStatus =
    normalizedEmergVerif === 'INDEPENDENTLY_VERIFIED'
      ? 'INDEPENDENTLY_VERIFIED'
      : 'REGISTERED_ONLY';

  const normalizedFacilityId =
    rawFacilityId ||
    input.id?.trim() ||
    `REG-${matchedState.slice(0, 3).toUpperCase()}-${Math.abs(
      Math.round(lat * 1000) * 31 + Math.round(lng * 1000)
    )}`;

  const normalizedId =
    input.id?.trim() ||
    `${registrySourceType.toLowerCase()}-${normalizedFacilityId
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')}`;

  return {
    record: {
      id: normalizedId,
      facilityId: normalizedFacilityId,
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
        emergencyDepartmentDetails ||
        'Registered facility. Verify 24/7 emergency ward and antivenom services directly with the hospital.',
      emergencyVerificationStatus,
      registrySourceType,
      dataSource,
      dataSourceUrl: dataSourceUrl || undefined,
      verificationDate: verifiedIso,
      lastUpdatedAt: lastUpdatedIso || verifiedIso,
      verifiedBy,
      isSourceVerified: true,
    },
    errors: [],
  };
}

export function validateStockUpdateForm(values: StockUpdateFormValues): ValidationErrors {
  const errors: ValidationErrors = {};

  const trimmedStaff = values.updatedBy.trim();
  if (!trimmedStaff || trimmedStaff.length < 2) {
    errors.updatedBy = 'Enter the confirming staff member name or desk identifier.';
  }

  if (values.status !== 'Unknown') {
    if (!values.lastUpdatedLocal) {
      errors.lastUpdatedLocal = 'Enter the date and time when stock was physically verified.';
    } else {
      const parsedDate = new Date(values.lastUpdatedLocal);
      if (Number.isNaN(parsedDate.getTime())) {
        errors.lastUpdatedLocal = 'Invalid date/time format.';
      } else if (parsedDate.getTime() > Date.now() + 5 * 60 * 1000) {
        errors.lastUpdatedLocal = 'Verification time cannot be in the future.';
      }
    }
  }

  const trimmedQty = values.quantityInput.trim();
  if (values.status === 'Available') {
    if (trimmedQty === '') {
      errors.quantityInput = 'Enter verified vial quantity when status is Available.';
    } else {
      const qty = Number(trimmedQty);
      if (!Number.isInteger(qty) || qty <= 0 || qty > 10000) {
        errors.quantityInput = 'Enter a whole number of vials between 1 and 10,000.';
      }
    }
  } else if (values.status === 'Unavailable') {
    if (trimmedQty !== '' && Number(trimmedQty) !== 0) {
      errors.quantityInput = 'Quantity must be 0 when antivenom is Unavailable.';
    }
  } else if (trimmedQty !== '') {
    errors.quantityInput = 'Leave quantity blank when status is Unknown.';
  }

  return errors;
}

export function parseManualCoordinates(input: string): { lat: number; lng: number } | null {
  const match = input.trim().match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (Number.isNaN(lat) || Number.isNaN(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}

export function resolveSnakeImageMimeType(
  file: Pick<File, 'type' | 'name'>
): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  const normalized = (file.type || '').toLowerCase();
  if (normalized === 'image/jpeg' || normalized === 'image/jpg') return 'image/jpeg';
  if (normalized === 'image/png') return 'image/png';
  if (normalized === 'image/webp') return 'image/webp';

  // Fallback for mobile gallery/camera pickers that omit file.type
  const lowerName = (file.name || '').toLowerCase();
  if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) return 'image/jpeg';
  if (lowerName.endsWith('.png')) return 'image/png';
  if (lowerName.endsWith('.webp')) return 'image/webp';
  return null;
}

export function validateSnakePhotoFile(file: File): string | null {
  const resolvedMime = resolveSnakeImageMimeType(file);
  if (!resolvedMime) {
    return 'Unsupported file format. Please select a JPEG, PNG, or WebP photograph.';
  }
  if (file.size === 0) {
    return 'Selected image file is empty. Please choose a valid photograph.';
  }
  const maxBytes = 8 * 1024 * 1024;
  if (file.size > maxBytes) {
    return 'Image exceeds the 8 MB limit. Please choose a smaller photograph.';
  }
  return null;
}

export function isSafeHttpUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
