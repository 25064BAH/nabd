import { z } from 'zod';
import { isValidEmailSyntax } from '../utils/emailValidator';

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .refine((v) => isValidEmailSyntax(v), { message: 'INVALID_EMAIL_SYNTAX' });

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(6),
});

export const patientSchema = z.object({
  id: z.string().uuid().optional(),
  first_name: z.string().trim().min(1),
  last_name: z.string().trim().min(1),
  gender: z.enum(['M', 'F']),
  birth_date: z
    .string()
    .nullable()
    .optional()
    .refine((v) => {
      if (!v) return true;
      const d = new Date(v);
      if (Number.isNaN(d.getTime())) return false;
      return d.getTime() <= Date.now();
    }, { message: 'BIRTH_DATE_MUST_BE_REAL_PAST_DATE' }),
  phone: z.string().nullable().optional(),
  address: z.string().nullable().optional(),
  allergies: z.string().nullable().optional(),
  medical_history: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
});

export const consultationSchema = z.object({
  id: z.string().uuid().optional(),
  patient_id: z.string().uuid(),
  department_id: z.string().uuid().nullable().optional(),
  reason: z.string().trim().min(1),
  clinical_notes: z.string().nullable().optional(),
  diagnosis: z.string().nullable().optional(),
  status: z.enum(['open', 'closed']).optional(),
});

export const prescriptionSchema = z.object({
  id: z.string().uuid().optional(),
  patient_id: z.string().uuid(),
  consultation_id: z.string().uuid().nullable().optional(),
  notes: z.string().nullable().optional(),
  status: z.enum(['draft', 'pending', 'partially_delivered', 'delivered', 'cancelled']).optional(),
  items: z
    .array(
      z.object({
        id: z.string().uuid().optional(),
        medication_id: z.string().uuid(),
        dosage: z.string().nullable().optional(),
        frequency: z.string().nullable().optional(),
        duration: z.string().nullable().optional(),
        instructions: z.string().nullable().optional(),
        quantity: z.number().int().positive(),
      })
    )
    .min(1),
});

export const stockInSchema = z.object({
  idempotency_key: z.string().min(8),
  medication_id: z.string().uuid(),
  batch_number: z.string().trim().min(1),
  quantity: z.number().int().positive(),
  received_at: z.string().refine((v) => !Number.isNaN(new Date(v).getTime()), { message: 'INVALID_DATE' }),
  expiry_date: z
    .string()
    .refine((v) => !Number.isNaN(new Date(v).getTime()), { message: 'INVALID_DATE' })
    .refine((v) => new Date(v).getTime() > Date.now(), { message: 'EXPIRY_DATE_MUST_BE_FUTURE' }),
  supplier_id: z.string().uuid().nullable().optional(),
  purchase_price: z.number().nonnegative().nullable().optional(),
});

export const stockOutSchema = z.object({
  idempotency_key: z.string().min(8),
  medication_id: z.string().uuid(),
  quantity: z.number().int().positive(),
  prescription_id: z.string().uuid().nullable().optional(),
  movement_type: z.enum(['out_rx', 'out_exceptional', 'loss', 'adjustment']),
  reason: z.string().nullable().optional(),
});

export const syncBatchSchema = z.object({
  device_id: z.string().min(1),
  operations: z.array(
    z.object({
      idempotency_key: z.string().min(8),
      entity: z.string().min(1),
      operation: z.enum(['create', 'update', 'delete']),
      payload: z.any(),
      client_created_at: z.string(),
    })
  ),
});

export const createUserSchema = z.object({
  email: emailSchema,
  full_name: z.string().trim().min(2),
  password: z.string().min(8, 'PASSWORD_TOO_SHORT'),
  role: z.enum(['admin', 'secretary', 'nurse', 'doctor', 'pharmacist', 'storekeeper']),
  department_id: z.string().uuid().nullable().optional(),
  phone: z.string().nullable().optional(),
});

export const reportQuerySchema = z.object({
  start: z.string().optional(),
  end: z.string().optional(),
  format: z.enum(['json', 'csv']).optional(),
});