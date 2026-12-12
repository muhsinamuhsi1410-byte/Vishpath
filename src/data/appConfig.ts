/**
 * Application configuration, national emergency helpline numbers, safety notices,
 * stock expiry thresholds, and storage keys for VishPath (Real-Data-Only Architecture).
 */

export const APP_CONFIG = {
  appName: 'VishPath',
  fullTitle: 'VishPath – Snakebite Emergency Response & Antivenom Routing System',
  regionLabel: 'All India — Verified Data Architecture',
  emergencyHelpline: {
    ambulanceNumber: '108',
    medicalHelpline: '104',
    nationalEmergency: '112',
    label: 'National & State Emergency Ambulance (108 / 112)',
  },
  urgentDelayWarning:
    'Do not wait for snake identification or stock confirmation before seeking emergency medical care. Contact emergency services or reach the nearest appropriate healthcare facility immediately.',
  aiSnakeWarning:
    'AI image identification is not a medical diagnosis. Snake identification from photographs can be inaccurate. If someone has been bitten, seek emergency medical care immediately. Never wait for an AI result.',
  maxSnakePhotoBytes: 8 * 1024 * 1024,
  noVerifiedRecordsMessage:
    'No verified hospital records are currently available for this location.',
  dataIntegrationNotice:
    'Real-Data-Only Policy: VishPath contains zero fictional or sample hospitals. No live government healthcare directory API (such as ABDM Health Facility Registry or data.gov.in) or live hospital inventory feed is currently connected. Only verified hospital records imported from identifiable official sources or registered by authorised staff are displayed.',
  stockVerificationPolicy:
    'Antivenom stock is never inferred from a hospital listing or emergency ward status. Confirmations older than 24 hours are automatically marked as "Verification expired". Always confirm directly by phone or call 108 / 112.',
  staffAuthDisclaimer:
    'Prototype Staff Interface: This portal uses local browser storage and does NOT provide secure production authentication or institutional identity verification. Updates saved here are clearly labelled as local prototype staff entries.',
  /** Stock confirmation expires automatically after 24 hours without re-verification */
  stockVerificationExpiryHours: 24,
  storageKeys: {
    verifiedHospitals: 'vishpath_verified_hospitals_v3',
    stockRecords: 'vishpath_verified_stock_records_v3',
    updateLog: 'vishpath_staff_audit_log_v3',
    userLocation: 'vishpath_user_location_v3',
    staffSession: 'vishpath_staff_session_v3',
  },
  /** Legacy demo keys purged automatically on startup so zero demo data lingers */
  legacyDemoStorageKeys: [
    'vishpath_demo_stock_records_v1',
    'vishpath_demo_stock_records_v2',
    'vishpath_demo_stock_log_v1',
    'vishpath_demo_stock_log_v2',
    'vishpath_demo_staff_session_v1',
    'vishpath_user_location_v1',
    'vishpath_user_location_v2',
  ],
  mapConfig: {
    indiaCenter: { lat: 22.3511, lng: 78.6677 },
    indiaZoom: 5,
    cityZoom: 11,
    tileUrl: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    tileAttribution: '&copy; OpenStreetMap contributors',
  },
} as const;

export const EMERGENCY_SAFETY_INSTRUCTIONS = {
  doList: [
    'Seek emergency medical care immediately after a suspected snakebite.',
    'Keep the affected person as calm and still as possible.',
    'Avoid unnecessary movement of the bitten limb and keep the person lying comfortably.',
    'Remove tight rings, watches, bangles, or constricting clothing near the bite area before swelling starts.',
    'Call emergency ambulance services (108 or 112) or arrange immediate transport to the nearest appropriate healthcare facility.',
  ],
  doNotList: [
    'Do not cut or suck the wound.',
    'Do not apply a tourniquet or tie a tight band around the limb.',
    'Do not attempt to catch, chase, or handle the snake.',
    'Do not wait for snake identification or stock confirmation before seeking treatment.',
    'Do not apply ice, herbal pastes, electric shocks, or unverified home remedies.',
  ],
  disclaimer:
    'This guidance is general emergency first-aid information only. VishPath does not provide personalised medical treatment instructions, clinical diagnoses, or medication dosages.',
} as const;
