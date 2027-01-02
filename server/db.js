import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { DATA_DIR, SQLITE_PATH, UPLOAD_DIR, ROLES, REG_STATUS, calculateFeeBreakdown } from './config.js';
import {
  encryptNin,
  hashNinForLookup,
  hashPassword,
  normalizePlate,
  signQrPayload,
} from './crypto.js';

fs.mkdirSync(path.dirname(SQLITE_PATH), { recursive: true });
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

export const db = new DatabaseSync(SQLITE_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'owner',
      department TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS registrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reg_ref TEXT NOT NULL UNIQUE,
      driver_code TEXT NOT NULL UNIQUE,
      owner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      full_name TEXT NOT NULL,
      gender TEXT NOT NULL,
      nin_encrypted TEXT NOT NULL,
      nin_last4 TEXT NOT NULL,
      nin_hash TEXT NOT NULL,
      nin_verified INTEGER NOT NULL DEFAULT 0,
      nin_verification_ref TEXT,
      phone TEXT NOT NULL,
      email TEXT,
      state TEXT NOT NULL,
      lga TEXT NOT NULL,
      address TEXT NOT NULL,
      marital_status TEXT NOT NULL,
      vehicle_type TEXT NOT NULL,
      vehicle_make TEXT NOT NULL,
      vehicle_model TEXT NOT NULL,
      vehicle_colour TEXT NOT NULL,
      year_of_manufacture INTEGER NOT NULL,
      plate_number TEXT NOT NULL,
      plate_normalized TEXT NOT NULL UNIQUE,
      chassis_number TEXT NOT NULL,
      driving_route TEXT NOT NULL,
      ownership_status TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING_PAYMENT',
      fee_amount INTEGER NOT NULL DEFAULT 0,
      qr_payload TEXT,
      issued_at TEXT,
      expires_at TEXT,
      approved_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      approved_at TEXT,
      status_note TEXT,
      accuracy_confirmed INTEGER NOT NULL DEFAULT 1,
      ndpa_consent INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      registration_id INTEGER NOT NULL REFERENCES registrations(id) ON DELETE CASCADE,
      doc_type TEXT NOT NULL,
      original_name TEXT NOT NULL,
      stored_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      uploaded_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      payment_ref TEXT NOT NULL UNIQUE,
      registration_id INTEGER NOT NULL REFERENCES registrations(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      purpose TEXT NOT NULL DEFAULT 'REGISTRATION',
      gateway TEXT NOT NULL DEFAULT 'paystack',
      gateway_ref TEXT,
      method TEXT,
      amount INTEGER NOT NULL,
      fee_breakdown_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'INITIALIZED',
      receipt_number TEXT UNIQUE,
      paid_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_user_id INTEGER,
      actor_name TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      details_json TEXT,
      ip_address TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      registration_id INTEGER,
      channel TEXT NOT NULL DEFAULT 'SMS',
      recipient TEXT NOT NULL,
      event_type TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'QUEUED_OUTBOX',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_reg_driver_code ON registrations(driver_code);
    CREATE INDEX IF NOT EXISTS idx_reg_plate_norm ON registrations(plate_normalized);
    CREATE INDEX IF NOT EXISTS idx_reg_owner ON registrations(owner_user_id);
    CREATE INDEX IF NOT EXISTS idx_reg_status ON registrations(status);
    CREATE INDEX IF NOT EXISTS idx_payments_reg ON payments(registration_id);
    CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);
  `);
}

function seedDatabase() {
  const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  if (userCount > 0) return;

  const insertUser = db.prepare(`
    INSERT INTO users (full_name, email, phone, password_hash, role, department)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  // Passwords are never hardcoded in source control.
  // Use SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD in .env, or run `npm run create-admin`.
  const randomPassword = () => hashPassword(crypto.randomBytes(24).toString('base64url'));
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@vreg.gov.ng').trim().toLowerCase();
  const adminPasswordHash = process.env.SEED_ADMIN_PASSWORD
    ? hashPassword(process.env.SEED_ADMIN_PASSWORD)
    : randomPassword();

  const adminId = Number(
    insertUser.run(
      'Dr. Amina Bello',
      adminEmail,
      '08030001001',
      adminPasswordHash,
      ROLES.ADMIN,
      'Directorate of Digital Identity'
    ).lastInsertRowid
  );

  const officerId = Number(
    insertUser.run(
      'Chukwudi Okafor',
      'officer@vreg.gov.ng',
      '08030001002',
      randomPassword(),
      ROLES.OFFICER,
      'Motor Vehicle Licensing Unit'
    ).lastInsertRowid
  );

  const enforcementId = Number(
    insertUser.run(
      'Inspector Yusuf Ibrahim',
      'verify@vreg.gov.ng',
      '08030001003',
      randomPassword(),
      ROLES.ENFORCEMENT,
      'Field Traffic Verification Corps'
    ).lastInsertRowid
  );

  const owner1Id = Number(
    insertUser.run(
      'Adebayo Ogunleye',
      'owner@example.com',
      '08091234567',
      randomPassword(),
      ROLES.OWNER,
      null
    ).lastInsertRowid
  );

  const owner2Id = Number(
    insertUser.run(
      'Ngozi Eze',
      'ngozi.eze@example.com',
      '08023456789',
      randomPassword(),
      ROLES.OWNER,
      null
    ).lastInsertRowid
  );

  const now = new Date();
  const daysFromNow = (days) => new Date(now.getTime() + days * 86400000).toISOString();

  const samples = [
    {
      reg_ref: 'VRG-2027-104219',
      driver_code: 'DRV-NG-840219',
      owner_user_id: owner1Id,
      full_name: 'Adebayo Ogunleye',
      gender: 'Male',
      nin: '41289034512',
      phone: '08091234567',
      email: 'owner@example.com',
      state: 'Lagos',
      lga: 'Ikeja',
      address: '24 Allen Avenue, Ikeja, Lagos',
      marital_status: 'Married',
      vehicle_type: 'SUV / Jeep',
      vehicle_make: 'Toyota',
      vehicle_model: 'Highlander Limited',
      vehicle_colour: 'Silver Metallic',
      year_of_manufacture: 2022,
      plate_number: 'KJA-482-GZ',
      chassis_number: '5TDGZRBH8NS219401',
      driving_route: 'Ikeja – Victoria Island – Lekki Corridor',
      ownership_status: 'Private',
      status: REG_STATUS.ACTIVE,
      issued_at: daysFromNow(-45),
      expires_at: daysFromNow(320),
      approved_by: adminId,
      approved_at: daysFromNow(-44),
      status_note: 'Verified and cleared for active circulation.',
      paid: true,
      gateway: 'paystack',
      method: 'Card',
    },
    {
      reg_ref: 'VRG-2027-104388',
      driver_code: 'DRV-NG-840388',
      owner_user_id: owner1Id,
      full_name: 'Adebayo Ogunleye',
      gender: 'Male',
      nin: '41289034512',
      phone: '08091234567',
      email: 'owner@example.com',
      state: 'Lagos',
      lga: 'Surulere',
      address: '11 Adeniran Ogunsanya Street, Surulere, Lagos',
      marital_status: 'Married',
      vehicle_type: 'Commercial Bus',
      vehicle_make: 'Toyota',
      vehicle_model: 'Hiace Commuter',
      vehicle_colour: 'Yellow / Black',
      year_of_manufacture: 2020,
      plate_number: 'MUS-719-XA',
      chassis_number: 'JTFSS22P400182934',
      driving_route: 'Oshodi – CMS – Ajah Expressway',
      ownership_status: 'Commercial',
      status: REG_STATUS.PAYMENT_CONFIRMED,
      issued_at: daysFromNow(-2),
      expires_at: daysFromNow(363),
      approved_by: null,
      approved_at: null,
      status_note: 'Payment verified. Pending officer document inspection.',
      paid: true,
      gateway: 'flutterwave',
      method: 'Bank Transfer',
    },
    {
      reg_ref: 'VRG-2027-104512',
      driver_code: 'DRV-NG-840512',
      owner_user_id: owner2Id,
      full_name: 'Ngozi Eze',
      gender: 'Female',
      nin: '73920184621',
      phone: '08023456789',
      email: 'ngozi.eze@example.com',
      state: 'FCT',
      lga: 'Abuja Municipal',
      address: 'Plot 18 Aminu Kano Crescent, Wuse II, Abuja',
      marital_status: 'Single',
      vehicle_type: 'Private Car',
      vehicle_make: 'Honda',
      vehicle_model: 'Accord Sport',
      vehicle_colour: 'Pearl White',
      year_of_manufacture: 2021,
      plate_number: 'ABJ-902-KR',
      chassis_number: '1HGCV1F3XMA094512',
      driving_route: 'Wuse II – Central Business District – Airport Road',
      ownership_status: 'Private',
      status: REG_STATUS.ACTIVE,
      issued_at: daysFromNow(-120),
      expires_at: daysFromNow(245),
      approved_by: officerId,
      approved_at: daysFromNow(-119),
      status_note: 'All documents authenticated.',
      paid: true,
      gateway: 'paystack',
      method: 'USSD',
    },
    {
      reg_ref: 'VRG-2026-091204',
      driver_code: 'DRV-NG-711204',
      owner_user_id: owner2Id,
      full_name: 'Ngozi Eze',
      gender: 'Female',
      nin: '73920184621',
      phone: '08023456789',
      email: 'ngozi.eze@example.com',
      state: 'Enugu',
      lga: 'Enugu North',
      address: '42 Ogui Road, Enugu',
      marital_status: 'Single',
      vehicle_type: 'Taxi / Cab',
      vehicle_make: 'Hyundai',
      vehicle_model: 'Elantra GLS',
      vehicle_colour: 'Deep Blue',
      year_of_manufacture: 2018,
      plate_number: 'ENU-314-BC',
      chassis_number: '5NPD84LF8JH331204',
      driving_route: 'Enugu Metropolis – Independence Layout',
      ownership_status: 'Commercial',
      status: REG_STATUS.EXPIRED,
      issued_at: daysFromNow(-410),
      expires_at: daysFromNow(-45),
      approved_by: officerId,
      approved_at: daysFromNow(-409),
      status_note: 'Annual registration expired. Renewal required.',
      paid: true,
      gateway: 'paystack',
      method: 'Card',
    },
    {
      reg_ref: 'VRG-2027-102875',
      driver_code: 'DRV-NG-822875',
      owner_user_id: owner1Id,
      full_name: 'Emeka Nwosu',
      gender: 'Male',
      nin: '55410928374',
      phone: '08145567890',
      email: 'owner@example.com',
      state: 'Rivers',
      lga: 'Port Harcourt',
      address: '8 Aba Road, GRA Phase II, Port Harcourt',
      marital_status: 'Married',
      vehicle_type: 'Truck / Lorry',
      vehicle_make: 'Mack',
      vehicle_model: 'Granite Haulage',
      vehicle_colour: 'Crimson Red',
      year_of_manufacture: 2019,
      plate_number: 'PHC-558-TR',
      chassis_number: '1M2GR4GC0KM018875',
      driving_route: 'Port Harcourt – Aba – Onitsha Freight Highway',
      ownership_status: 'Company-Owned',
      status: REG_STATUS.SUSPENDED,
      issued_at: daysFromNow(-200),
      expires_at: daysFromNow(165),
      approved_by: adminId,
      approved_at: daysFromNow(-199),
      status_note: 'Suspended pending updated roadworthiness & axle inspection certificate.',
      paid: true,
      gateway: 'flutterwave',
      method: 'Bank Transfer',
    },
    {
      reg_ref: 'VRG-2027-105003',
      driver_code: 'DRV-NG-850003',
      owner_user_id: owner2Id,
      full_name: 'Fatima Abdullahi',
      gender: 'Female',
      nin: '62184930215',
      phone: '08059876543',
      email: 'ngozi.eze@example.com',
      state: 'Kano',
      lga: 'Nassarawa',
      address: '15 Bompai Road, Nassarawa, Kano',
      marital_status: 'Married',
      vehicle_type: 'Tricycle (Keke)',
      vehicle_make: 'TVS',
      vehicle_model: 'King Deluxe',
      vehicle_colour: 'Green / Yellow',
      year_of_manufacture: 2024,
      plate_number: 'KNO-114-KK',
      chassis_number: 'MD6M14PA9R2005003',
      driving_route: 'Sabon Gari – Zoo Road – Tarauni',
      ownership_status: 'Commercial',
      status: REG_STATUS.PENDING_PAYMENT,
      issued_at: null,
      expires_at: null,
      approved_by: null,
      approved_at: null,
      status_note: 'Awaiting registration fee payment.',
      paid: false,
      gateway: 'paystack',
      method: null,
    },
  ];

  const insertReg = db.prepare(`
    INSERT INTO registrations (
      reg_ref, driver_code, owner_user_id, full_name, gender,
      nin_encrypted, nin_last4, nin_hash, nin_verified, nin_verification_ref,
      phone, email, state, lga, address, marital_status,
      vehicle_type, vehicle_make, vehicle_model, vehicle_colour,
      year_of_manufacture, plate_number, plate_normalized, chassis_number,
      driving_route, ownership_status, status, fee_amount, qr_payload,
      issued_at, expires_at, approved_by, approved_at, status_note,
      accuracy_confirmed, ndpa_consent, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?)
  `);

  const insertPay = db.prepare(`
    INSERT INTO payments (
      payment_ref, registration_id, user_id, purpose, gateway, gateway_ref,
      method, amount, fee_breakdown_json, status, receipt_number, paid_at, created_at
    ) VALUES (?, ?, ?, 'REGISTRATION', ?, ?, ?, ?, ?, 'PAID', ?, ?, ?)
  `);

  const insertAudit = db.prepare(`
    INSERT INTO audit_logs (actor_user_id, actor_name, actor_role, action, entity_type, entity_id, details_json, ip_address, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertNotif = db.prepare(`
    INSERT INTO notifications (user_id, registration_id, channel, recipient, event_type, message, status, created_at)
    VALUES (?, ?, 'SMS', ?, ?, ?, 'QUEUED_OUTBOX', ?)
  `);

  samples.forEach((s, idx) => {
    const breakdown = calculateFeeBreakdown(s.vehicle_type, s.ownership_status, 'REGISTRATION');
    const qrPayload = s.paid ? signQrPayload(s.reg_ref, s.driver_code) : null;
    const createdAt = s.issued_at || daysFromNow(-1);

    const regId = Number(
      insertReg.run(
        s.reg_ref,
        s.driver_code,
        s.owner_user_id,
        s.full_name,
        s.gender,
        encryptNin(s.nin),
        s.nin.slice(-4),
        hashNinForLookup(s.nin),
        1,
        `NIMC-SBX-${s.nin.slice(-4)}-100${idx}`,
        s.phone,
        s.email,
        s.state,
        s.lga,
        s.address,
        s.marital_status,
        s.vehicle_type,
        s.vehicle_make,
        s.vehicle_model,
        s.vehicle_colour,
        s.year_of_manufacture,
        s.plate_number,
        normalizePlate(s.plate_number),
        s.chassis_number,
        s.driving_route,
        s.ownership_status,
        s.status,
        breakdown.total,
        qrPayload,
        s.issued_at,
        s.expires_at,
        s.approved_by,
        s.approved_at,
        s.status_note,
        createdAt,
        s.approved_at || createdAt
      ).lastInsertRowid
    );

    if (s.paid) {
      const payRef = `PAY-2027-90${idx + 1}42`;
      const gwRef = `${s.gateway === 'flutterwave' ? 'FLW' : 'PSK'}-SEED${idx + 1}8A9`;
      const receipt = `RCP-VRG-2027-00${idx + 1}42`;
      insertPay.run(
        payRef,
        regId,
        s.owner_user_id,
        s.gateway,
        gwRef,
        s.method,
        breakdown.total,
        JSON.stringify(breakdown),
        receipt,
        s.issued_at,
        createdAt
      );
      insertNotif.run(
        s.owner_user_id,
        regId,
        s.phone,
        'PAYMENT_CONFIRMED',
        `VREG ID: Payment of NGN ${breakdown.total.toLocaleString()} confirmed for ${s.plate_number} (Ref: ${s.reg_ref}). Driver ID: ${s.driver_code}.`,
        s.issued_at
      );
    }

    if (s.status === REG_STATUS.ACTIVE) {
      insertAudit.run(
        s.approved_by,
        s.approved_by === adminId ? 'Dr. Amina Bello' : 'Chukwudi Okafor',
        s.approved_by === adminId ? ROLES.ADMIN : ROLES.OFFICER,
        'REGISTRATION_APPROVED',
        'registration',
        s.reg_ref,
        JSON.stringify({ plate: s.plate_number, driverCode: s.driver_code }),
        '10.20.4.12',
        s.approved_at
      );
    } else if (s.status === REG_STATUS.SUSPENDED) {
      insertAudit.run(
        adminId,
        'Dr. Amina Bello',
        ROLES.ADMIN,
        'REGISTRATION_SUSPENDED',
        'registration',
        s.reg_ref,
        JSON.stringify({ plate: s.plate_number, reason: s.status_note }),
        '10.20.4.12',
        daysFromNow(-5)
      );
    } else if (s.status === REG_STATUS.EXPIRED) {
      insertNotif.run(
        s.owner_user_id,
        regId,
        s.phone,
        'RENEWAL_REMINDER',
        `VREG ID Reminder: Registration for ${s.plate_number} (${s.driver_code}) has expired. Renew online to restore active verification status.`,
        daysFromNow(-10)
      );
    }
  });

  // Seed one officer verification scan event
  insertAudit.run(
    enforcementId,
    'Inspector Yusuf Ibrahim',
    ROLES.ENFORCEMENT,
    'QR_VERIFICATION_SCAN',
    'registration',
    'VRG-2027-104219',
    JSON.stringify({ plate: 'KJA-482-GZ', driverCode: 'DRV-NG-840219', result: 'ACTIVE', validSignature: true }),
    '10.42.8.19',
    daysFromNow(-1)
  );
}

initSchema();
try {
  db.exec('ALTER TABLE users ADD COLUMN reset_token_hash TEXT');
} catch {}
try {
  db.exec('ALTER TABLE users ADD COLUMN reset_token_expires TEXT');
} catch {}
seedDatabase();
