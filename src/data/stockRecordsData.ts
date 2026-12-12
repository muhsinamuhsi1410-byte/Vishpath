import type { HospitalStockRecord } from '../types';

/**
 * Verified Antivenom Stock seed store.
 *
 * STRICT REAL-DATA-ONLY POLICY:
 * All previous simulated antivenom stock records have been permanently removed.
 * Antivenom availability is never invented, simulated, or inferred from hospital records.
 * Every hospital defaults to "Unknown" until confirmed by authorised hospital staff.
 */
export const INITIAL_VERIFIED_STOCK_RECORDS: HospitalStockRecord[] = [];
