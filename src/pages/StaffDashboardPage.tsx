import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Database,
  Download,
  FileUp,
  Lock,
  LogOut,
  Phone,
  PlusCircle,
  Save,
  Trash2,
} from 'lucide-react';
import { StockStatusIndicator } from '../components/StockStatusIndicator';
import { APP_CONFIG } from '../data/appConfig';
import { INDIA_STATES_AND_UTS } from '../data/indiaLocationsData';
import { useHospitals } from '../hooks/useHospitals';
import { useUserLocation } from '../hooks/useUserLocation';
import {
  buildEmptyOfficialCsvTemplate,
  buildEmptyOfficialJsonTemplate,
  parseAndValidateOfficialImport,
} from '../services/hospitalRegistryService';
import { loadStaffSession, saveStaffSession } from '../services/stockStorageService';
import type {
  EmergencyDepartmentStatus,
  ImportValidationResult,
  StaffConfirmedStockStatus,
  StaffSession,
} from '../types';
import { formatTimestamp, toDatetimeLocalValue } from '../utils/formatters';
import {
  validateStockUpdateForm,
  validateVerifiedHospitalRecord,
  type ValidationErrors,
} from '../utils/validation';

const STOCK_STATUS_OPTIONS: { value: StaffConfirmedStockStatus; label: string }[] = [
  { value: 'Available', label: 'Available (Confirmed)' },
  { value: 'Unavailable', label: 'Unavailable (Confirmed)' },
  { value: 'Unknown', label: 'Unknown (Clear confirmation)' },
];

const EMERGENCY_DEPT_OPTIONS: EmergencyDepartmentStatus[] = [
  '24/7 Emergency Department',
  'Daytime Emergency Department',
  'Stabilization / Referral Unit',
  'Emergency Status Unspecified',
];

type PortalTab = 'stock-contact' | 'official-import';

/**
 * Hospital Staff & Verified Registry Portal (Prototype Local Storage Mode):
 * - Clearly labelled as NOT a secure production authentication system
 * - Allows authorised staff to update antivenom availability, quantity,
 *   last verification timestamp, and hospital contact details
 * - Provides strict JSON/CSV official directory import and manual verified hospital registration
 */
export const StaffDashboardPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { userLocation } = useUserLocation();
  const {
    hospitals,
    updateLog,
    updateHospitalStock,
    registerVerifiedHospital,
    importVerifiedHospitals,
    updateContactDetails,
    clearAllLocalData,
  } = useHospitals(userLocation);

  // Local prototype staff session (explicitly non-production)
  const [session, setSession] = useState<StaffSession | null>(() => loadStaffSession());
  const [staffNameInput, setStaffNameInput] = useState('');
  const [staffRoleInput, setStaffRoleInput] = useState('');
  const [staffAffiliationInput, setStaffAffiliationInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<PortalTab>(() =>
    hospitals.length === 0 ? 'official-import' : 'stock-contact'
  );
  const [stateFilter, setStateFilter] = useState<string>('ALL');

  const statesWithRecords = useMemo(
    () => Array.from(new Set(hospitals.map((h) => h.state))).sort(),
    [hospitals]
  );

  const visibleHospitals = useMemo(
    () => (stateFilter === 'ALL' ? hospitals : hospitals.filter((h) => h.state === stateFilter)),
    [hospitals, stateFilter]
  );

  const requestedHospitalId = searchParams.get('hospital');
  const [selectedHospitalId, setSelectedHospitalId] = useState<string>(
    () => requestedHospitalId ?? hospitals[0]?.id ?? ''
  );

  useEffect(() => {
    if (requestedHospitalId && hospitals.some((h) => h.id === requestedHospitalId)) {
      setSelectedHospitalId(requestedHospitalId);
      setActiveTab('stock-contact');
      return;
    }
    if (
      visibleHospitals.length > 0 &&
      !visibleHospitals.some((h) => h.id === selectedHospitalId)
    ) {
      setSelectedHospitalId(visibleHospitals[0].id);
    } else if (visibleHospitals.length === 0) {
      setSelectedHospitalId('');
    }
  }, [requestedHospitalId, hospitals, visibleHospitals, selectedHospitalId]);

  const selectedHospital = useMemo(
    () =>
      visibleHospitals.find((h) => h.id === selectedHospitalId) ??
      hospitals.find((h) => h.id === selectedHospitalId) ??
      null,
    [visibleHospitals, hospitals, selectedHospitalId]
  );

  // Stock update form state
  const [status, setStatus] = useState<StaffConfirmedStockStatus>('Unknown');
  const [quantityInput, setQuantityInput] = useState('');
  const [updatedBy, setUpdatedBy] = useState('');
  const [lastUpdatedLocal, setLastUpdatedLocal] = useState('');
  const [stockNotes, setStockNotes] = useState('');
  const [stockErrors, setStockErrors] = useState<ValidationErrors>({});
  const [stockFeedback, setStockFeedback] = useState<string | null>(null);

  // Contact update form state
  const [officialPhoneInput, setOfficialPhoneInput] = useState('');
  const [emergencyPhoneInput, setEmergencyPhoneInput] = useState('');
  const [emergencyDeptInput, setEmergencyDeptInput] = useState<EmergencyDepartmentStatus>(
    '24/7 Emergency Department'
  );
  const [emergencyDetailsInput, setEmergencyDetailsInput] = useState('');
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactFeedback, setContactFeedback] = useState<string | null>(null);

  // File import state
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const [importSummary, setImportSummary] = useState<ImportValidationResult | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  // Manual verified hospital registration form state
  const [regName, setRegName] = useState('');
  const [regFacilityType, setRegFacilityType] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regState, setRegState] = useState('');
  const [regDistrict, setRegDistrict] = useState('');
  const [regCity, setRegCity] = useState('');
  const [regLat, setRegLat] = useState('');
  const [regLng, setRegLng] = useState('');
  const [regOfficialPhone, setRegOfficialPhone] = useState('');
  const [regEmergencyPhone, setRegEmergencyPhone] = useState('');
  const [regEmergencyDept, setRegEmergencyDept] = useState<EmergencyDepartmentStatus>(
    '24/7 Emergency Department'
  );
  const [regEmergencyDetails, setRegEmergencyDetails] = useState('');
  const [regDataSource, setRegDataSource] = useState('');
  const [regDataSourceUrl, setRegDataSourceUrl] = useState('');
  const [regVerificationDate, setRegVerificationDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [regErrors, setRegErrors] = useState<string[]>([]);
  const [regFeedback, setRegFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedHospital) return;
    const rawFromEffective: StaffConfirmedStockStatus =
      selectedHospital.stock.status === 'Available'
        ? 'Available'
        : selectedHospital.stock.status === 'Unavailable'
        ? 'Unavailable'
        : 'Unknown';

    setStatus(rawFromEffective);
    setQuantityInput(
      selectedHospital.stock.quantityVials !== null
        ? String(selectedHospital.stock.quantityVials)
        : ''
    );
    setUpdatedBy(session?.staffName ?? '');
    setLastUpdatedLocal(
      selectedHospital.stock.lastVerifiedAt
        ? toDatetimeLocalValue(selectedHospital.stock.lastVerifiedAt)
        : toDatetimeLocalValue(new Date().toISOString())
    );
    setStockNotes(selectedHospital.stock.notes ?? '');
    setStockErrors({});
    setStockFeedback(null);

    setOfficialPhoneInput(selectedHospital.officialPhone);
    setEmergencyPhoneInput(selectedHospital.emergencyPhone ?? '');
    setEmergencyDeptInput(selectedHospital.emergencyDepartment);
    setEmergencyDetailsInput(selectedHospital.emergencyDepartmentDetails);
    setContactError(null);
    setContactFeedback(null);
  }, [selectedHospital?.id, session?.staffName]);

  const handleStartStaffSession = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = staffNameInput.trim();
    const cleanedRole = staffRoleInput.trim();
    const cleanedAffiliation = staffAffiliationInput.trim();

    if (cleanedName.length < 2) {
      setAuthError('Enter your name (at least 2 characters).');
      return;
    }
    if (cleanedRole.length < 2) {
      setAuthError('Enter your staff role or official designation.');
      return;
    }
    if (cleanedAffiliation.length < 2) {
      setAuthError('Enter your hospital or health authority affiliation.');
      return;
    }

    const nextSession: StaffSession = {
      staffName: cleanedName,
      role: cleanedRole,
      facilityAffiliation: cleanedAffiliation,
      signedInAt: new Date().toISOString(),
    };
    saveStaffSession(nextSession);
    setSession(nextSession);
    setAuthError(null);
  };

  const handleSignOut = () => {
    saveStaffSession(null);
    setSession(null);
  };

  const handleStatusChange = (nextStatus: StaffConfirmedStockStatus) => {
    setStatus(nextStatus);
    if (nextStatus === 'Unavailable') {
      setQuantityInput('0');
    } else if (nextStatus === 'Unknown') {
      setQuantityInput('');
    }
    setStockFeedback(null);
  };

  const handleStampNow = () => {
    setLastUpdatedLocal(toDatetimeLocalValue(new Date().toISOString()));
    setStockErrors((prev) => ({ ...prev, lastUpdatedLocal: undefined }));
  };

  const handleSaveStock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedHospital) return;

    const errors = validateStockUpdateForm({
      status,
      quantityInput,
      updatedBy,
      lastUpdatedLocal,
      notes: stockNotes,
    });

    if (Object.keys(errors).length > 0) {
      setStockErrors(errors);
      setStockFeedback(null);
      return;
    }

    const parsedQty =
      status === 'Unknown'
        ? null
        : status === 'Unavailable'
        ? 0
        : Number(quantityInput.trim());

    const verifiedIso =
      status === 'Unknown' ? null : new Date(lastUpdatedLocal).toISOString();

    updateHospitalStock(
      {
        hospitalId: selectedHospital.id,
        rawStatus: status,
        quantityVials: parsedQty,
        antivenomType: 'Polyvalent Anti-Snake Venom (Staff Confirmed)',
        lastVerifiedAt: verifiedIso,
        verifiedByStaffName: updatedBy.trim(),
        verifiedByRole: session?.role,
        isStaffAuthenticatedPrototype: true,
        notes: stockNotes.trim() || undefined,
      },
      selectedHospital
    );

    setStockErrors({});
    setStockFeedback(
      status === 'Unknown'
        ? `Cleared antivenom confirmation for ${selectedHospital.name} (Status set to Unknown).`
        : `Saved local prototype staff stock update for ${selectedHospital.name}.`
    );
  };

  const handleSaveContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedHospital) return;

    const result = updateContactDetails(selectedHospital, {
      officialPhone: officialPhoneInput,
      emergencyPhone: emergencyPhoneInput || undefined,
      emergencyDepartment: emergencyDeptInput,
      emergencyDepartmentDetails: emergencyDetailsInput,
      verifiedBy: session?.staffName || 'Authorised Staff',
    });

    if (!result.ok) {
      setContactError(result.error ?? 'Unable to update hospital contact details.');
      setContactFeedback(null);
      return;
    }

    setContactError(null);
    setContactFeedback(
      `Updated verified contact and emergency department details for ${selectedHospital.name}.`
    );
  };

  const handleOfficialFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportError(null);
    setImportSummary(null);

    try {
      const text = await file.text();
      const format: 'json' | 'csv' = file.name.toLowerCase().endsWith('.json') ? 'json' : 'csv';
      const result = parseAndValidateOfficialImport(text, format);
      setImportSummary(result);

      if (result.validRecords.length > 0) {
        importVerifiedHospitals(
          result.validRecords,
          session?.staffName || 'Official Directory Import'
        );
      }
    } catch (err) {
      setImportError(
        err instanceof Error
          ? err.message
          : 'Failed to parse official directory file. Check JSON or CSV formatting.'
      );
    } finally {
      if (importInputRef.current) {
        importInputRef.current.value = '';
      }
    }
  };

  const downloadTextFile = (filename: string, content: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleRegisterHospital = (e: React.FormEvent) => {
    e.preventDefault();
    setRegFeedback(null);

    const { record, errors } = validateVerifiedHospitalRecord({
      name: regName,
      facilityType: regFacilityType,
      address: regAddress,
      state: regState,
      district: regDistrict,
      city: regCity,
      lat: regLat,
      lng: regLng,
      officialPhone: regOfficialPhone,
      emergencyPhone: regEmergencyPhone,
      emergencyDepartment: regEmergencyDept,
      emergencyDepartmentDetails: regEmergencyDetails,
      dataSource: regDataSource,
      dataSourceUrl: regDataSourceUrl,
      verificationDate: regVerificationDate,
      verifiedBy: session?.staffName || 'Authorised Staff',
    });

    if (!record || errors.length > 0) {
      setRegErrors(errors);
      return;
    }

    registerVerifiedHospital(record, 'REGISTRY_ENTRY');
    setRegErrors([]);
    setRegFeedback(
      `Registered verified hospital "${record.name}" (${record.city}, ${record.state}). Antivenom stock defaults to "Unknown" until confirmed by staff.`
    );
    setSelectedHospitalId(record.id);

    setRegName('');
    setRegFacilityType('');
    setRegAddress('');
    setRegDistrict('');
    setRegCity('');
    setRegLat('');
    setRegLng('');
    setRegOfficialPhone('');
    setRegEmergencyPhone('');
    setRegEmergencyDetails('');
    setRegDataSource('');
    setRegDataSourceUrl('');
  };

  const handleClearStorage = () => {
    clearAllLocalData();
    setImportSummary(null);
    setStockFeedback(null);
    setContactFeedback(null);
    setRegFeedback('All locally stored hospital and stock records have been cleared.');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900 tracking-tight">
            Hospital Staff &amp; Verified Registry Portal
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Import source-verified Indian hospital directories and record staff-confirmed antivenom
            availability, stock quantities, and contact updates.
          </p>
        </div>

        {session && (
          <div className="flex items-center gap-3">
            <span className="text-xs sm:text-sm text-slate-600">
              Prototype session: <strong className="text-navy-900">{session.staffName}</strong> (
              {session.role})
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs sm:text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>End Session</span>
            </button>
          </div>
        )}
      </div>

      {/* Mandatory Non-Production Authentication Disclaimer */}
      <div
        role="note"
        className="rounded-xl border border-amber-300 bg-amber-50 px-5 py-4 flex items-start gap-3 text-amber-950 text-sm"
      >
        <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
        <p className="leading-relaxed">
          <strong className="font-semibold">Not Production Authentication: </strong>
          {APP_CONFIG.staffAuthDisclaimer.replace('Prototype Staff Interface: ', '')}
        </p>
      </div>

      {/* Local Prototype Staff Identification Form */}
      {!session ? (
        <section className="max-w-xl mx-auto rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-navy-50 text-navy-900 flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-navy-900">
                Start Local Prototype Staff Session
              </h2>
              <p className="text-xs sm:text-sm text-slate-600">
                Enter your real staff details to attribute local stock updates and official imports.
                Production deployment requires institutional SSO/RBAC authentication.
              </p>
            </div>
          </div>

          <form onSubmit={handleStartStaffSession} className="space-y-4">
            <div>
              <label
                htmlFor="staff-name"
                className="block text-sm font-semibold text-navy-900 mb-1.5"
              >
                Staff Full Name
              </label>
              <input
                id="staff-name"
                type="text"
                value={staffNameInput}
                onChange={(e) => setStaffNameInput(e.target.value)}
                placeholder="Enter staff member full name"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-300 text-sm text-slate-900 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/15"
              />
            </div>

            <div>
              <label
                htmlFor="staff-role"
                className="block text-sm font-semibold text-navy-900 mb-1.5"
              >
                Role / Designation
              </label>
              <input
                id="staff-role"
                type="text"
                value={staffRoleInput}
                onChange={(e) => setStaffRoleInput(e.target.value)}
                placeholder="e.g., Medical Officer, Duty Pharmacist, District Health Officer"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-300 text-sm text-slate-900 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/15"
              />
            </div>

            <div>
              <label
                htmlFor="staff-affiliation"
                className="block text-sm font-semibold text-navy-900 mb-1.5"
              >
                Hospital or Health Authority
              </label>
              <input
                id="staff-affiliation"
                type="text"
                value={staffAffiliationInput}
                onChange={(e) => setStaffAffiliationInput(e.target.value)}
                placeholder="Enter hospital name or health department office"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-300 text-sm text-slate-900 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/15"
              />
            </div>

            {authError && (
              <p role="alert" className="text-sm font-medium text-red-700">
                {authError}
              </p>
            )}

            <button
              type="submit"
              className="w-full min-h-[46px] px-5 py-2.5 rounded-lg bg-navy-900 text-white text-sm font-semibold hover:bg-navy-800 transition-colors cursor-pointer"
            >
              Continue to Prototype Staff Workspace
            </button>
          </form>
        </section>
      ) : (
        <div className="space-y-6">
          {/* Workspace Segmented Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Staff workspace sections"
              className="inline-flex items-center gap-1.5 p-1 rounded-xl bg-slate-200/75"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'stock-contact'}
                onClick={() => setActiveTab('stock-contact')}
                className={`min-h-[40px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'stock-contact'
                    ? 'bg-white text-navy-900 shadow-sm'
                    : 'text-slate-600 hover:text-navy-900'
                }`}
              >
                Stock &amp; Contact Updates ({hospitals.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'official-import'}
                onClick={() => setActiveTab('official-import')}
                className={`min-h-[40px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'official-import'
                    ? 'bg-white text-navy-900 shadow-sm'
                    : 'text-slate-600 hover:text-navy-900'
                }`}
              >
                Import / Register Verified Hospitals
              </button>
            </div>

            {hospitals.length > 0 && (
              <button
                type="button"
                onClick={handleClearStorage}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs sm:text-sm font-semibold hover:bg-red-100 transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                <span>Clear Local Registry &amp; Stock</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Main Workspace Column */}
            <div className="lg:col-span-7 space-y-6">
              {activeTab === 'stock-contact' ? (
                hospitals.length === 0 ? (
                  <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-4">
                    <h2 className="text-lg font-bold text-navy-900">
                      No Verified Hospitals Imported Yet
                    </h2>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      Because VishPath contains zero fictional or sample hospital data, you must
                      first import verified hospital records from an official directory (JSON/CSV)
                      or register a source-verified hospital record before updating antivenom stock
                      or contact details.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('official-import')}
                      className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-navy-900 text-white text-sm font-semibold hover:bg-navy-800 transition-colors cursor-pointer"
                    >
                      <Database className="w-4 h-4" aria-hidden="true" />
                      <span>Open Official Import &amp; Registration</span>
                    </button>
                  </section>
                ) : (
                  <>
                    {/* Stock Verification Update Card */}
                    <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label
                            htmlFor="dashboard-state-filter"
                            className="block text-sm font-semibold text-navy-900 mb-1.5"
                          >
                            Filter State / UT
                          </label>
                          <select
                            id="dashboard-state-filter"
                            value={stateFilter}
                            onChange={(e) => setStateFilter(e.target.value)}
                            className="w-full min-h-[44px] px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900"
                          >
                            <option value="ALL">All States ({hospitals.length})</option>
                            {statesWithRecords.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="sm:col-span-2">
                          <label
                            htmlFor="dashboard-facility-select"
                            className="block text-sm font-semibold text-navy-900 mb-1.5"
                          >
                            Select Verified Hospital
                          </label>
                          <select
                            id="dashboard-facility-select"
                            value={selectedHospitalId}
                            onChange={(e) => setSelectedHospitalId(e.target.value)}
                            className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-900"
                          >
                            {visibleHospitals.map((h) => (
                              <option key={h.id} value={h.id}>
                                {h.name} — {h.city}, {h.state}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {selectedHospital && (
                        <div className="pt-4 border-t border-slate-100 space-y-2 text-sm">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h2 className="text-lg font-bold text-navy-900">
                              {selectedHospital.name}
                            </h2>
                            <Link
                              to={`/hospitals/${selectedHospital.id}`}
                              className="text-xs font-semibold text-navy-800 hover:underline"
                            >
                              View Public Listing
                            </Link>
                          </div>
                          <p className="text-xs text-slate-500">
                            {selectedHospital.city}, {selectedHospital.district},{' '}
                            {selectedHospital.state} · Source: {selectedHospital.dataSource}
                          </p>
                          <div className="pt-1">
                            <StockStatusIndicator
                              status={selectedHospital.stock.status}
                              quantityVials={selectedHospital.stock.quantityVials}
                            />
                          </div>
                        </div>
                      )}

                      <form
                        onSubmit={handleSaveStock}
                        noValidate
                        className="pt-5 border-t border-slate-200 space-y-5"
                      >
                        <fieldset>
                          <legend className="text-sm font-semibold text-navy-900 mb-2">
                            Antivenom Availability (Staff Confirmation)
                          </legend>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            {STOCK_STATUS_OPTIONS.map((option) => {
                              const active = status === option.value;
                              return (
                                <button
                                  key={option.value}
                                  type="button"
                                  onClick={() => handleStatusChange(option.value)}
                                  className={`min-h-[44px] px-3 py-2.5 rounded-lg border text-xs sm:text-sm font-semibold text-left transition-colors cursor-pointer ${
                                    active
                                      ? 'border-navy-900 bg-navy-900 text-white'
                                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                                  }`}
                                >
                                  {option.label}
                                </button>
                              );
                            })}
                          </div>
                          <p className="text-xs text-slate-500 mt-1.5">
                            Confirmations older than {APP_CONFIG.stockVerificationExpiryHours} hours
                            automatically change to <strong>Verification expired</strong>.
                          </p>
                        </fieldset>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label
                              htmlFor="stock-quantity-input"
                              className="block text-sm font-semibold text-navy-900 mb-1.5"
                            >
                              Confirmed Stock Quantity (Vials)
                            </label>
                            <input
                              id="stock-quantity-input"
                              type="number"
                              min={0}
                              max={10000}
                              step={1}
                              value={quantityInput}
                              onChange={(e) => setQuantityInput(e.target.value)}
                              disabled={status !== 'Available'}
                              placeholder={status === 'Available' ? 'Enter verified vial count' : 'N/A'}
                              className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono tabular-nums text-slate-900 disabled:bg-slate-100 disabled:text-slate-500"
                            />
                            {stockErrors.quantityInput && (
                              <p role="alert" className="mt-1 text-xs font-medium text-red-700">
                                {stockErrors.quantityInput}
                              </p>
                            )}
                          </div>

                          <div>
                            <label
                              htmlFor="updated-by-input"
                              className="block text-sm font-semibold text-navy-900 mb-1.5"
                            >
                              Confirmed By (Authorised Staff Name)
                            </label>
                            <input
                              id="updated-by-input"
                              type="text"
                              value={updatedBy}
                              onChange={(e) => setUpdatedBy(e.target.value)}
                              className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-300 text-sm text-slate-900"
                            />
                            {stockErrors.updatedBy && (
                              <p role="alert" className="mt-1 text-xs font-medium text-red-700">
                                {stockErrors.updatedBy}
                              </p>
                            )}
                          </div>
                        </div>

                        {status !== 'Unknown' && (
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <label
                                htmlFor="last-verified-input"
                                className="block text-sm font-semibold text-navy-900"
                              >
                                Last Verification Date &amp; Time
                              </label>
                              <button
                                type="button"
                                onClick={handleStampNow}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-navy-800 hover:underline cursor-pointer"
                              >
                                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Set to Current Time</span>
                              </button>
                            </div>
                            <input
                              id="last-verified-input"
                              type="datetime-local"
                              value={lastUpdatedLocal}
                              onChange={(e) => setLastUpdatedLocal(e.target.value)}
                              className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-300 font-mono text-sm text-slate-900"
                            />
                            {stockErrors.lastUpdatedLocal && (
                              <p role="alert" className="mt-1 text-xs font-medium text-red-700">
                                {stockErrors.lastUpdatedLocal}
                              </p>
                            )}
                          </div>
                        )}

                        <div>
                          <label
                            htmlFor="stock-notes-input"
                            className="block text-sm font-semibold text-navy-900 mb-1.5"
                          >
                            Verification Note (Optional)
                          </label>
                          <textarea
                            id="stock-notes-input"
                            rows={2}
                            value={stockNotes}
                            onChange={(e) => setStockNotes(e.target.value)}
                            placeholder="Optional shift note or storage location note"
                            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900"
                          />
                        </div>

                        {stockFeedback && (
                          <div
                            role="status"
                            className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 flex items-start gap-2.5 text-sm text-emerald-900"
                          >
                            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                            <span>{stockFeedback}</span>
                          </div>
                        )}

                        <button
                          type="submit"
                          className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-2.5 rounded-lg bg-navy-900 text-white text-sm font-semibold hover:bg-navy-800 transition-colors cursor-pointer"
                        >
                          <Save className="w-4 h-4" aria-hidden="true" />
                          <span>Save Antivenom Confirmation</span>
                        </button>
                      </form>
                    </section>

                    {/* Hospital Contact & Emergency Department Update Card */}
                    {selectedHospital && (
                      <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                        <div className="flex items-center gap-2">
                          <Phone className="w-4 h-4 text-navy-700" aria-hidden="true" />
                          <h2 className="text-lg font-bold text-navy-900">
                            Update Hospital Contact &amp; Emergency Details
                          </h2>
                        </div>

                        <form onSubmit={handleSaveContact} className="space-y-4">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <label
                                htmlFor="contact-official-phone"
                                className="block text-sm font-semibold text-navy-900 mb-1.5"
                              >
                                Official Contact Number
                              </label>
                              <input
                                id="contact-official-phone"
                                type="tel"
                                value={officialPhoneInput}
                                onChange={(e) => setOfficialPhoneInput(e.target.value)}
                                className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-300 font-mono text-sm text-slate-900"
                              />
                            </div>
                            <div>
                              <label
                                htmlFor="contact-emergency-phone"
                                className="block text-sm font-semibold text-navy-900 mb-1.5"
                              >
                                Direct Emergency Desk Number (Optional)
                              </label>
                              <input
                                id="contact-emergency-phone"
                                type="tel"
                                value={emergencyPhoneInput}
                                onChange={(e) => setEmergencyPhoneInput(e.target.value)}
                                className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-300 font-mono text-sm text-slate-900"
                              />
                            </div>
                          </div>

                          <div>
                            <label
                              htmlFor="contact-emergency-status"
                              className="block text-sm font-semibold text-navy-900 mb-1.5"
                            >
                              Emergency Department Information
                            </label>
                            <select
                              id="contact-emergency-status"
                              value={emergencyDeptInput}
                              onChange={(e) =>
                                setEmergencyDeptInput(e.target.value as EmergencyDepartmentStatus)
                              }
                              className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900"
                            >
                              {EMERGENCY_DEPT_OPTIONS.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label
                              htmlFor="contact-emergency-details"
                              className="block text-sm font-semibold text-navy-900 mb-1.5"
                            >
                              Emergency Department Details
                            </label>
                            <textarea
                              id="contact-emergency-details"
                              rows={2}
                              value={emergencyDetailsInput}
                              onChange={(e) => setEmergencyDetailsInput(e.target.value)}
                              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900"
                            />
                          </div>

                          {contactError && (
                            <p role="alert" className="text-sm font-medium text-red-700">
                              {contactError}
                            </p>
                          )}

                          {contactFeedback && (
                            <div
                              role="status"
                              className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 flex items-start gap-2.5 text-sm text-emerald-900"
                            >
                              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                              <span>{contactFeedback}</span>
                            </div>
                          )}

                          <button
                            type="submit"
                            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-navy-900 text-white text-sm font-semibold hover:bg-navy-800 transition-colors cursor-pointer"
                          >
                            <Save className="w-4 h-4" aria-hidden="true" />
                            <span>Save Contact Details</span>
                          </button>
                        </form>
                      </section>
                    )}
                  </>
                )
              ) : (
                <>
                  {/* Official Directory JSON / CSV Importer */}
                  <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
                    <div>
                      <h2 className="text-lg font-bold text-navy-900">
                        Import Verified Official Hospital Directory (JSON / CSV)
                      </h2>
                      <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                        Upload verified hospital datasets exported from official sources such as
                        ABDM Health Facility Registry (HFR), data.gov.in Hospital Directory, or
                        State Health Department antivenom centre lists. Every row is strictly
                        validated before display; rows missing source attribution, verified India
                        coordinates, or valid contact numbers are automatically rejected.
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2.5">
                      <input
                        ref={importInputRef}
                        type="file"
                        accept=".json,.csv,application/json,text/csv"
                        onChange={handleOfficialFileUpload}
                        className="sr-only"
                        id="official-directory-file"
                      />
                      <button
                        type="button"
                        onClick={() => importInputRef.current?.click()}
                        className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-navy-900 text-white text-sm font-semibold hover:bg-navy-800 transition-colors cursor-pointer"
                      >
                        <FileUp className="w-4 h-4" aria-hidden="true" />
                        <span>Upload Official CSV / JSON File</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          downloadTextFile(
                            'vishpath-official-hospital-template.csv',
                            buildEmptyOfficialCsvTemplate(),
                            'text/csv;charset=utf-8'
                          )
                        }
                        className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs sm:text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <Download className="w-4 h-4" aria-hidden="true" />
                        <span>Empty CSV Header Template</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          downloadTextFile(
                            'vishpath-official-hospital-template.json',
                            buildEmptyOfficialJsonTemplate(),
                            'application/json;charset=utf-8'
                          )
                        }
                        className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs sm:text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <Download className="w-4 h-4" aria-hidden="true" />
                        <span>Empty JSON Template</span>
                      </button>
                    </div>

                    {importError && (
                      <p role="alert" className="text-sm font-medium text-red-700">
                        {importError}
                      </p>
                    )}

                    {importSummary && (
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs sm:text-sm">
                        <p className="font-semibold text-navy-900">
                          Import Validation Summary: {importSummary.validRecords.length} verified
                          record(s) imported · {importSummary.rejectedRows.length} row(s) rejected
                        </p>
                        {importSummary.rejectedRows.length > 0 && (
                          <ul className="space-y-1 text-red-800 list-disc pl-5">
                            {importSummary.rejectedRows.slice(0, 8).map((rej) => (
                              <li key={rej.rowIndex}>
                                Row {rej.rowIndex}
                                {rej.hospitalName ? ` (${rej.hospitalName})` : ''}:{' '}
                                {rej.reasons.join(' ')}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </section>

                  {/* Manual Verified Hospital Registration Form */}
                  <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
                    <div className="flex items-center gap-2">
                      <PlusCircle className="w-5 h-5 text-navy-700" aria-hidden="true" />
                      <h2 className="text-lg font-bold text-navy-900">
                        Register a Single Source-Verified Hospital
                      </h2>
                    </div>

                    <form onSubmit={handleRegisterHospital} className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label
                            htmlFor="reg-name"
                            className="block text-xs font-semibold text-navy-900 mb-1"
                          >
                            Official Hospital Name *
                          </label>
                          <input
                            id="reg-name"
                            type="text"
                            value={regName}
                            onChange={(e) => setRegName(e.target.value)}
                            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="reg-type"
                            className="block text-xs font-semibold text-navy-900 mb-1"
                          >
                            Facility Type
                          </label>
                          <input
                            id="reg-type"
                            type="text"
                            value={regFacilityType}
                            onChange={(e) => setRegFacilityType(e.target.value)}
                            placeholder="e.g., Government Medical College, District Hospital, CHC"
                            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="reg-address"
                          className="block text-xs font-semibold text-navy-900 mb-1"
                        >
                          Full Official Address *
                        </label>
                        <input
                          id="reg-address"
                          type="text"
                          value={regAddress}
                          onChange={(e) => setRegAddress(e.target.value)}
                          className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label
                            htmlFor="reg-state"
                            className="block text-xs font-semibold text-navy-900 mb-1"
                          >
                            State / Union Territory *
                          </label>
                          <select
                            id="reg-state"
                            value={regState}
                            onChange={(e) => setRegState(e.target.value)}
                            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                          >
                            <option value="">Select State / UT</option>
                            {INDIA_STATES_AND_UTS.map((s) => (
                              <option key={s.code} value={s.name}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label
                            htmlFor="reg-district"
                            className="block text-xs font-semibold text-navy-900 mb-1"
                          >
                            District *
                          </label>
                          <input
                            id="reg-district"
                            type="text"
                            value={regDistrict}
                            onChange={(e) => setRegDistrict(e.target.value)}
                            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="reg-city"
                            className="block text-xs font-semibold text-navy-900 mb-1"
                          >
                            City / Town *
                          </label>
                          <input
                            id="reg-city"
                            type="text"
                            value={regCity}
                            onChange={(e) => setRegCity(e.target.value)}
                            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label
                            htmlFor="reg-lat"
                            className="block text-xs font-semibold text-navy-900 mb-1"
                          >
                            Verified Latitude (India: 6.4 to 37.6) *
                          </label>
                          <input
                            id="reg-lat"
                            type="text"
                            value={regLat}
                            onChange={(e) => setRegLat(e.target.value)}
                            placeholder="e.g., 9.931233"
                            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="reg-lng"
                            className="block text-xs font-semibold text-navy-900 mb-1"
                          >
                            Verified Longitude (India: 68.0 to 97.6) *
                          </label>
                          <input
                            id="reg-lng"
                            type="text"
                            value={regLng}
                            onChange={(e) => setRegLng(e.target.value)}
                            placeholder="e.g., 76.267304"
                            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label
                            htmlFor="reg-phone"
                            className="block text-xs font-semibold text-navy-900 mb-1"
                          >
                            Official Contact Number *
                          </label>
                          <input
                            id="reg-phone"
                            type="tel"
                            value={regOfficialPhone}
                            onChange={(e) => setRegOfficialPhone(e.target.value)}
                            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="reg-emergency-phone"
                            className="block text-xs font-semibold text-navy-900 mb-1"
                          >
                            Emergency Desk Phone (Optional)
                          </label>
                          <input
                            id="reg-emergency-phone"
                            type="tel"
                            value={regEmergencyPhone}
                            onChange={(e) => setRegEmergencyPhone(e.target.value)}
                            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label
                            htmlFor="reg-emergency-dept"
                            className="block text-xs font-semibold text-navy-900 mb-1"
                          >
                            Emergency Department Status *
                          </label>
                          <select
                            id="reg-emergency-dept"
                            value={regEmergencyDept}
                            onChange={(e) =>
                              setRegEmergencyDept(e.target.value as EmergencyDepartmentStatus)
                            }
                            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                          >
                            {EMERGENCY_DEPT_OPTIONS.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label
                            htmlFor="reg-verification-date"
                            className="block text-xs font-semibold text-navy-900 mb-1"
                          >
                            Directory Verification Date *
                          </label>
                          <input
                            id="reg-verification-date"
                            type="date"
                            value={regVerificationDate}
                            onChange={(e) => setRegVerificationDate(e.target.value)}
                            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 font-mono text-sm"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="reg-emergency-details"
                          className="block text-xs font-semibold text-navy-900 mb-1"
                        >
                          Emergency Department Information
                        </label>
                        <input
                          id="reg-emergency-details"
                          type="text"
                          value={regEmergencyDetails}
                          onChange={(e) => setRegEmergencyDetails(e.target.value)}
                          placeholder="e.g., 24-hour casualty ward and inpatient observation beds"
                          className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label
                            htmlFor="reg-source"
                            className="block text-xs font-semibold text-navy-900 mb-1"
                          >
                            Identifiable Official Data Source *
                          </label>
                          <input
                            id="reg-source"
                            type="text"
                            value={regDataSource}
                            onChange={(e) => setRegDataSource(e.target.value)}
                            placeholder="e.g., ABDM HFR ID / State Health Dept Directory"
                            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="reg-source-url"
                            className="block text-xs font-semibold text-navy-900 mb-1"
                          >
                            Official Source URL (Optional)
                          </label>
                          <input
                            id="reg-source-url"
                            type="url"
                            value={regDataSourceUrl}
                            onChange={(e) => setRegDataSourceUrl(e.target.value)}
                            placeholder="https://..."
                            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 text-sm"
                          />
                        </div>
                      </div>

                      {regErrors.length > 0 && (
                        <div
                          role="alert"
                          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs sm:text-sm text-red-800 space-y-1"
                        >
                          <p className="font-semibold">Record rejected by verification gate:</p>
                          <ul className="list-disc pl-5 space-y-0.5">
                            {regErrors.map((err) => (
                              <li key={err}>{err}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {regFeedback && (
                        <div
                          role="status"
                          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 flex items-start gap-2.5 text-sm text-emerald-900"
                        >
                          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                          <span>{regFeedback}</span>
                        </div>
                      )}

                      <button
                        type="submit"
                        className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-2.5 rounded-lg bg-navy-900 text-white text-sm font-semibold hover:bg-navy-800 transition-colors cursor-pointer"
                      >
                        <PlusCircle className="w-4 h-4" aria-hidden="true" />
                        <span>Register Verified Hospital Record</span>
                      </button>
                    </form>
                  </section>
                </>
              )}
            </div>

            {/* Right Sidebar: Verified Registry Summary, Audit Log & Required Integrations */}
            <div className="lg:col-span-5 space-y-6">
              <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200">
                  <h2 className="text-base font-bold text-navy-900">
                    Verified Registry ({hospitals.length})
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Only validated records with identifiable sources appear here
                  </p>
                </div>
                {hospitals.length === 0 ? (
                  <div className="p-5 text-sm text-slate-600">
                    {APP_CONFIG.noVerifiedRecordsMessage}
                  </div>
                ) : (
                  <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead className="sticky top-0 bg-slate-50">
                        <tr className="border-b border-slate-200 text-slate-600">
                          <th className="py-2.5 px-4 font-semibold">Facility</th>
                          <th className="py-2.5 px-3 font-semibold">Antivenom</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Vials</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {hospitals.map((hospital) => {
                          const active = hospital.id === selectedHospitalId;
                          return (
                            <tr
                              key={hospital.id}
                              onClick={() => {
                                setSelectedHospitalId(hospital.id);
                                setActiveTab('stock-contact');
                              }}
                              className={`cursor-pointer transition-colors ${
                                active ? 'bg-navy-50/80' : 'hover:bg-slate-50'
                              }`}
                            >
                              <td className="py-3 px-4 font-medium text-navy-900">
                                <span className="block leading-snug">{hospital.name}</span>
                                <span className="text-xs text-slate-500">
                                  {hospital.city}, {hospital.state}
                                </span>
                              </td>
                              <td className="py-3 px-3 text-xs font-semibold">
                                <span
                                  className={
                                    hospital.stock.status === 'Available'
                                      ? 'text-emerald-700'
                                      : hospital.stock.status === 'Unavailable'
                                      ? 'text-red-700'
                                      : hospital.stock.status === 'Verification expired'
                                      ? 'text-amber-800'
                                      : 'text-slate-600'
                                  }
                                >
                                  {hospital.stock.status}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800">
                                {hospital.stock.quantityVials ?? '—'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                <h2 className="text-base font-bold text-navy-900">Recent Local Audit Log</h2>
                {updateLog.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    No local staff imports or updates recorded yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100 text-xs sm:text-sm">
                    {updateLog.slice(0, 6).map((entry) => (
                      <li key={entry.id} className="py-2.5 space-y-0.5">
                        <p className="font-semibold text-navy-900">{entry.hospitalName}</p>
                        <p className="text-xs text-slate-500">
                          {entry.city}, {entry.state}
                        </p>
                        <p className="text-slate-700">{entry.summary}</p>
                        <p className="text-xs text-slate-500 font-mono tabular-nums">
                          {formatTimestamp(entry.timestamp)} · {entry.updatedBy}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2.5 text-xs sm:text-sm text-slate-700">
                <h2 className="text-base font-bold text-navy-900">
                  Official Integrations Still Required
                </h2>
                <ul className="list-disc pl-5 space-y-1.5 leading-relaxed">
                  <li>
                    <strong>Government Hospital Directory API:</strong> Backend sync with ABDM
                    Health Facility Registry (HFR), data.gov.in, or State Health Department APIs.
                  </li>
                  <li>
                    <strong>Production Staff Authentication (RBAC):</strong> Verified institutional
                    hospital logins (e.g., HFR-linked credentials) and signed audit logs.
                  </li>
                  <li>
                    <strong>Shared Cloud Database:</strong> Server-side persistence so staff updates
                    are visible to patients across all devices rather than local browser storage.
                  </li>
                </ul>
              </section>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
