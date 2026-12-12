import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  clearVerifiedHospitals,
  loadVerifiedHospitals,
  mergeVerifiedHospitals,
  subscribeToRegistryUpdates,
  updateHospitalContactInfo,
  upsertVerifiedHospital,
} from '../services/hospitalRegistryService';
import {
  appendAuditLogEntry,
  clearAllLocalStockAndLogs,
  loadStockRecords,
  loadUpdateLog,
  resolveEffectiveStock,
  saveStockRecord,
  subscribeToStockUpdates,
} from '../services/stockStorageService';
import type {
  HospitalFacility,
  HospitalStockRecord,
  HospitalWithStock,
  StaffUpdateLogEntry,
  UserLocation,
} from '../types';
import { calculateStraightLineKm } from '../utils/distance';

export function useHospitals(userLocation: UserLocation) {
  const [facilities, setFacilities] = useState<HospitalFacility[]>(() =>
    loadVerifiedHospitals()
  );
  const [stockRecords, setStockRecords] = useState<HospitalStockRecord[]>(() =>
    loadStockRecords()
  );
  const [updateLog, setUpdateLog] = useState<StaffUpdateLogEntry[]>(() => loadUpdateLog());

  const refreshAll = useCallback(() => {
    setFacilities(loadVerifiedHospitals());
    setStockRecords(loadStockRecords());
    setUpdateLog(loadUpdateLog());
  }, []);

  useEffect(() => {
    const unsubRegistry = subscribeToRegistryUpdates(refreshAll);
    const unsubStock = subscribeToStockUpdates(refreshAll);
    return () => {
      unsubRegistry();
      unsubStock();
    };
  }, [refreshAll]);

  const hospitals = useMemo<HospitalWithStock[]>(() => {
    const stockMap = new Map(stockRecords.map((rec) => [rec.hospitalId, rec]));

    return facilities
      .map((hospital) => {
        const rawStock = stockMap.get(hospital.id);
        const effectiveStock = resolveEffectiveStock(rawStock);

        const straightLineDistanceKm =
          userLocation.isReliable && userLocation.coordinates
            ? calculateStraightLineKm(userLocation.coordinates, hospital.coordinates)
            : null;

        return {
          ...hospital,
          stock: effectiveStock,
          straightLineDistanceKm,
        };
      })
      .sort((a, b) => {
        if (a.straightLineDistanceKm !== null && b.straightLineDistanceKm !== null) {
          return a.straightLineDistanceKm - b.straightLineDistanceKm;
        }
        return `${a.state} ${a.district} ${a.city} ${a.name}`.localeCompare(
          `${b.state} ${b.district} ${b.city} ${b.name}`
        );
      });
  }, [facilities, stockRecords, userLocation]);

  const updateHospitalStock = useCallback(
    (record: HospitalStockRecord, hospital: Pick<HospitalFacility, 'name' | 'state' | 'city'>) => {
      const next = saveStockRecord(record, hospital);
      setStockRecords(next);
      setUpdateLog(loadUpdateLog());
    },
    []
  );

  const registerVerifiedHospital = useCallback(
    (record: HospitalFacility, sourceLabel: 'REGISTRY_ENTRY' | 'REGISTRY_IMPORT' = 'REGISTRY_ENTRY') => {
      const next = upsertVerifiedHospital(record);
      setFacilities(next);
      appendAuditLogEntry({
        hospitalId: record.id,
        hospitalName: record.name,
        state: record.state,
        city: record.city,
        updateType: sourceLabel,
        summary: `Verified record added (${record.facilityId}, Source: ${record.dataSource})`,
        updatedBy: record.verifiedBy,
        timestamp: new Date().toISOString(),
      });
      setUpdateLog(loadUpdateLog());
    },
    []
  );

  const importVerifiedHospitals = useCallback(
    (
      records: HospitalFacility[],
      importedBy: string
    ): { addedCount: number; duplicateCount: number } => {
      const { addedCount, duplicateCount } = mergeVerifiedHospitals(records);
      if (addedCount > 0) {
        const uniqueStates = Array.from(new Set(records.map((r) => r.state)));
        appendAuditLogEntry({
          hospitalId: records[0].id,
          hospitalName: `${addedCount} official hospital record${addedCount === 1 ? '' : 's'}`,
          state: uniqueStates.length === 1 ? uniqueStates[0] : `${uniqueStates.length} States/UTs`,
          city: addedCount === 1 ? records[0].city : 'Official Import',
          updateType: 'REGISTRY_IMPORT',
          summary: `Imported ${addedCount} validated record${addedCount === 1 ? '' : 's'}${
            duplicateCount > 0 ? ` (${duplicateCount} duplicate skipped)` : ''
          }`,
          updatedBy: importedBy,
          timestamp: new Date().toISOString(),
        });
      }
      refreshAll();
      return { addedCount, duplicateCount };
    },
    [refreshAll]
  );

  const updateContactDetails = useCallback(
    (
      hospital: HospitalFacility,
      updates: {
        officialPhone: string;
        emergencyPhone?: string;
        emergencyDepartment: HospitalFacility['emergencyDepartment'];
        emergencyDepartmentDetails: string;
        verifiedBy: string;
      }
    ) => {
      const res = updateHospitalContactInfo(hospital.id, updates);
      if (res.ok) {
        appendAuditLogEntry({
          hospitalId: hospital.id,
          hospitalName: hospital.name,
          state: hospital.state,
          city: hospital.city,
          updateType: 'CONTACT_UPDATE',
          summary: `Updated contact (${updates.officialPhone}) & ${updates.emergencyDepartment}`,
          updatedBy: updates.verifiedBy,
          timestamp: new Date().toISOString(),
        });
        refreshAll();
      }
      return res;
    },
    [refreshAll]
  );

  const clearAllLocalData = useCallback(() => {
    clearVerifiedHospitals();
    clearAllLocalStockAndLogs();
    refreshAll();
  }, [refreshAll]);

  return {
    hospitals,
    updateLog,
    updateHospitalStock,
    registerVerifiedHospital,
    importVerifiedHospitals,
    updateContactDetails,
    clearAllLocalData,
  };
}
