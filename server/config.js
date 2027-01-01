import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const ROOT_DIR = path.resolve(__dirname, '..');
export const DATA_DIR = path.resolve(__dirname, 'data');
export const UPLOAD_DIR = path.resolve(__dirname, 'uploads');

export const PORT = Number(process.env.PORT || 4000);
export const NODE_ENV = process.env.NODE_ENV || 'development';
export const IS_PROD = NODE_ENV === 'production';

// Persistent fallback keys for local development only (override via .env / Netlify Env Vars in production)
export const SESSION_SECRET =
  process.env.SESSION_SECRET || 'vreg-dev-session-secret-change-in-production-9f8a7b6c';
export const NIN_ENCRYPTION_KEY =
  process.env.NIN_ENCRYPTION_KEY || 'vreg-dev-nin-aes-256-key-32bytes!!';
export const QR_SIGNING_SECRET =
  process.env.QR_SIGNING_SECRET || 'vreg-dev-qr-hmac-signing-key-2027-secret';

// Supabase configuration (automatically used when both URL & Service Role Key are set)
export const SUPABASE_URL = (process.env.SUPABASE_URL || '').trim();
export const SUPABASE_SERVICE_ROLE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
export const SUPABASE_STORAGE_BUCKET =
  (process.env.SUPABASE_STORAGE_BUCKET || 'vreg-documents').trim();
export const USE_SUPABASE = Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY);

export const SQLITE_PATH = process.env.SQLITE_PATH
  ? path.resolve(ROOT_DIR, process.env.SQLITE_PATH)
  : path.join(DATA_DIR, 'vreg.sqlite');

export const APP_ORIGIN = process.env.APP_ORIGIN || 'http://localhost:5173';
export const PAYMENT_MODE = process.env.PAYMENT_MODE || 'sandbox';
export const NIMC_MODE = process.env.NIMC_MODE || 'sandbox';
export const SMS_PROVIDER = process.env.SMS_PROVIDER || 'outbox';

export const ROLES = {
  OWNER: 'owner',
  ENFORCEMENT: 'enforcement_officer',
  OFFICER: 'registration_officer',
  ADMIN: 'admin',
};

export const PRIVILEGED_ROLES = [ROLES.ENFORCEMENT, ROLES.OFFICER, ROLES.ADMIN];
export const STAFF_ROLES = [ROLES.OFFICER, ROLES.ADMIN];

export const REG_STATUS = {
  PENDING_PAYMENT: 'PENDING_PAYMENT',
  PAYMENT_CONFIRMED: 'PAYMENT_CONFIRMED',
  ACTIVE: 'ACTIVE',
  EXPIRED: 'EXPIRED',
  SUSPENDED: 'SUSPENDED',
  REJECTED: 'REJECTED',
};

export const BASE_FEES = {
  'Private Car': 25000,
  'SUV / Jeep': 32000,
  'Commercial Bus': 40000,
  'Taxi / Cab': 28000,
  'Minibus / Shuttle': 35000,
  'Van / Delivery': 38000,
  'Truck / Lorry': 65000,
  'Tricycle (Keke)': 15000,
  'Motorcycle (Okada)': 10000,
};

export const OWNERSHIP_MULTIPLIERS = {
  Private: 1.0,
  'Company-Owned': 1.35,
  Commercial: 1.2,
  Government: 0.75,
  'Fleet / Leased': 1.3,
};

export function calculateFeeBreakdown(vehicleType, ownershipStatus, purpose = 'REGISTRATION') {
  const base = BASE_FEES[vehicleType] ?? 25000;
  const multiplier = OWNERSHIP_MULTIPLIERS[ownershipStatus] ?? 1.0;

  if (purpose === 'RENEWAL') {
    const renewalBase = Math.round((base * 0.65 * multiplier) / 100) * 100;
    const verificationFee = 1500;
    const total = renewalBase + verificationFee;
    return {
      purpose: 'RENEWAL',
      items: [
        { label: `Annual Registration Renewal (${vehicleType})`, amount: renewalBase },
        { label: 'Digital QR & Verification Revalidation', amount: verificationFee },
      ],
      total,
      currency: 'NGN',
    };
  }

  const registrationFee = Math.round((base * multiplier) / 100) * 100;
  const plateVerification = 2500;
  const idCardIssuance = 3000;
  const portalCharge = 500;
  const total = registrationFee + plateVerification + idCardIssuance + portalCharge;

  return {
    purpose: 'REGISTRATION',
    items: [
      { label: `Base Registration Fee (${vehicleType} — ${ownershipStatus})`, amount: registrationFee },
      { label: 'Plate & Chassis Verification Fee', amount: plateVerification },
      { label: 'Driver ID Card, QR & Barcode Issuance', amount: idCardIssuance },
      { label: 'Statutory Portal Processing Fee', amount: portalCharge },
    ],
    total,
    currency: 'NGN',
  };
}
