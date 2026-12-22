import Dexie, { type Table } from 'dexie';
import type {
  Patient,
  Consultation,
  Prescription,
  PrescriptionItem,
  Medication,
  MedicationBatch,
  Department,
  SyncOperation,
} from '../types';

export class NabdDatabase extends Dexie {
  patients!: Table<Patient, string>;
  consultations!: Table<Consultation, string>;
  prescriptions!: Table<Prescription, string>;
  prescription_items!: Table<PrescriptionItem, string>;
  medications!: Table<Medication, string>;
  medication_batches!: Table<MedicationBatch, string>;
  departments!: Table<Department, string>;
  sync_queue!: Table<SyncOperation, string>;

  constructor() {
    super('nabd_db');
    this.version(1).stores({
      patients: 'id, code, last_name, first_name, phone, _sync_status',
      consultations: 'id, patient_id, doctor_id, consulted_at, _sync_status',
      prescriptions: 'id, number, patient_id, status, _sync_status',
      prescription_items: 'id, prescription_id, medication_id',
      medications: 'id, name, dci',
      medication_batches: 'id, medication_id, expiry_date',
      departments: 'id, name',
      sync_queue: 'id, idempotency_key, entity, status',
    });
  }
}

export const db = new NabdDatabase();

/**
 * Initialise la base locale. AUCUNE donnée de démo.
 * Les données réelles proviennent uniquement de MongoDB via la synchronisation.
 */
export async function initLocalData(): Promise<void> {
  // Rien à injecter : tout vient du backend (pull).
  return;
}