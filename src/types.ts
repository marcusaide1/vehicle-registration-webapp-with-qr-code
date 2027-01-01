export type UserRole = 'owner' | 'enforcement_officer' | 'registration_officer' | 'admin';

export type RegistrationStatus =
  | 'PENDING_PAYMENT'
  | 'PAYMENT_CONFIRMED'
  | 'ACTIVE'
  | 'EXPIRED'
  | 'SUSPENDED'
  | 'REJECTED';

export interface User {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  role: UserRole;
  department?: string | null;
  is_active?: number;
  created_at?: string;
}

export interface DocumentRecord {
  id: number;
  doc_type: string;
  original_name: string;
  mime_type: string;
  file_size: number;
  uploaded_at: string;
}

export interface FeeBreakdownItem {
  label: string;
  amount: number;
}

export interface FeeBreakdown {
  purpose: 'REGISTRATION' | 'RENEWAL';
  items: FeeBreakdownItem[];
  total: number;
  currency: string;
}

export interface PaymentRecord {
  id?: number;
  payment_ref: string;
  registration_id?: number;
  purpose: 'REGISTRATION' | 'RENEWAL';
  gateway: string;
  gateway_ref: string;
  method: string | null;
  amount: number;
  fee_breakdown?: FeeBreakdown;
  status: string;
  receipt_number: string | null;
  paid_at: string | null;
  created_at?: string;
  reg_ref?: string;
  plate_number?: string;
  full_name?: string;
  driver_code?: string;
}

export interface Registration {
  id: number;
  reg_ref: string;
  driver_code: string;
  owner_user_id: number | null;
  full_name: string;
  gender: string;
  nin_masked: string;
  nin_verified: boolean;
  nin_verification_ref?: string | null;
  phone: string;
  email: string | null;
  state: string;
  lga: string;
  address: string;
  marital_status: string;
  vehicle_type: string;
  vehicle_make: string;
  vehicle_model: string;
  vehicle_colour: string;
  year_of_manufacture: number;
  plate_number: string;
  chassis_number: string;
  driving_route: string;
  ownership_status: string;
  status: RegistrationStatus;
  fee_amount: number;
  qr_payload: string | null;
  issued_at: string | null;
  expires_at: string | null;
  approved_at: string | null;
  status_note: string | null;
  sensitive_visible: boolean;
  documents?: DocumentRecord[];
  latest_payment?: PaymentRecord | null;
  created_at: string;
  updated_at: string;
}

export interface RegistrationDraft {
  fullName: string;
  gender: string;
  nin: string;
  phone: string;
  email: string;
  state: string;
  lga: string;
  address: string;
  maritalStatus: string;
  vehicleType: string;
  vehicleMake: string;
  vehicleModel: string;
  vehicleColour: string;
  yearOfManufacture: string;
  plateNumber: string;
  chassisNumber: string;
  drivingRoute: string;
  ownershipStatus: string;
  pendingFiles?: { docType: string; file: File }[];
}

export interface AuditLog {
  id: number;
  actor_user_id: number | null;
  actor_name: string;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: Record<string, unknown>;
  ip_address: string | null;
  created_at: string;
}

export interface NotificationLog {
  id: number;
  user_id: number | null;
  registration_id: number | null;
  channel: string;
  recipient: string;
  event_type: string;
  message: string;
  status: string;
  plate_number?: string;
  reg_ref?: string;
  created_at: string;
}

export interface VerifyResult {
  found: boolean;
  verdict: RegistrationStatus | 'INVALID';
  signatureValid: boolean | null;
  isAuthorizedOfficer?: boolean;
  message: string;
  verifiedAt?: string;
  registration?: Registration;
}
