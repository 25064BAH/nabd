export type Role =
  | 'admin'
  | 'secretary'
  | 'nurse'
  | 'doctor'
  | 'pharmacist'
  | 'storekeeper';

export type SyncStatus =
  | 'synced'
  | 'pending'
  | 'syncing'
  | 'failed'
  | 'conflict';

export interface User {
  id: string;
  email?: string | null;
  phone?: string | null;
  full_name: string;
  role: Role;
  permissions: string[];
  department_id?: string | null;
}

export interface Patient {
  id: string;
  code: string;
  first_name: string;
  last_name: string;
  gender: 'M' | 'F';
  birth_date?: string | null;
  phone?: string | null;
  address?: string | null;
  allergies?: string | null;
  medical_history?: string | null;
  notes?: string | null;
  created_at?: string;
  updated_at?: string;
  is_archived?: number;
  _sync_status?: SyncStatus;
}

export interface Consultation {
  id: string;
  patient_id: string;
  doctor_id: string;
  department_id?: string | null;
  reason: string;
  clinical_notes?: string | null;
  diagnosis?: string | null;
  status: 'open' | 'closed';
  consulted_at?: string;
  created_at?: string;
  updated_at?: string;
  _sync_status?: SyncStatus;
}

export interface PrescriptionItem {
  id: string;
  prescription_id: string;
  medication_id: string;
  dosage?: string | null;
  frequency?: string | null;
  duration?: string | null;
  instructions?: string | null;
  quantity: number;
  delivered_qty?: number;
  medication_name?: string;
}

export interface Prescription {
  id: string;
  number: string;
  patient_id: string;
  doctor_id: string;
  consultation_id?: string | null;
  status:
    | 'draft'
    | 'pending'
    | 'partially_delivered'
    | 'delivered'
    | 'cancelled';
  notes?: string | null;
  prescribed_at?: string;
  created_at?: string;
  updated_at?: string;
  items?: PrescriptionItem[];
  _sync_status?: SyncStatus;
}

export interface Medication {
  id: string;
  name: string;
  dci?: string | null;
  form?: string | null;
  dosage?: string | null;
  category_id?: string | null;
  description?: string | null;
  min_stock: number;
  unit: string;
  is_active?: number;
}

export interface MedicationBatch {
  id: string;
  medication_id: string;
  batch_number: string;
  quantity_received: number;
  quantity_available: number;
  received_at: string;
  expiry_date: string;
  supplier_id?: string | null;
  purchase_price?: number | null;
}

export interface Department {
  id: string;
  name: string;
  name_ar?: string | null;
  is_active?: number;
}

export interface SyncOperation {
  id: string;
  idempotency_key: string;
  entity: string;
  operation: 'create' | 'update' | 'delete';
  payload: any;
  client_created_at: string;
  status: SyncStatus;
  error_message?: string | null;
}

export interface DashboardStats {
  patients: number;
  consultations: number;
  consultations_today: number;
  medications: number;
  stock_rupture: number;
  stock_low: number;
  expiring: number;
  pending_prescriptions: number;
  active_users: number;
  charts: {
    consult_trend: { date: string; total: number }[];
    by_department: { name: string; value: number }[];
    med_consumption: { name: string; total: number }[];
  };
}