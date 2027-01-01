import 'dotenv/config';
import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import {
  REG_STATUS,
  ROLES,
  SUPABASE_SERVICE_ROLE_KEY,
  SUPABASE_URL,
  calculateFeeBreakdown,
} from '../config.js';
import {
  encryptNin,
  hashNinForLookup,
  hashPassword,
  normalizePlate,
  signQrPayload,
} from '../crypto.js';

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Error: Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in your .env file first.');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function seed() {
  console.log('Checking existing users in Supabase…');
  const { count, error: countErr } = await supabase
    .from('users')
    .select('id', { count: 'exact', head: true });

  if (countErr) {
    throw new Error(`Could not query public.users. Did you run supabase/schema.sql first? (${countErr.message})`);
  }
  if ((count || 0) > 0) {
    console.log(`Supabase already has ${count} user(s). Skipping duplicate seed.`);
    return;
  }

  // Never hardcode plaintext credentials in source control.
  const randomPassword = () => hashPassword(crypto.randomBytes(24).toString('base64url'));
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@vreg.gov.ng').trim().toLowerCase();
  const adminPasswordHash = process.env.SEED_ADMIN_PASSWORD
    ? hashPassword(process.env.SEED_ADMIN_PASSWORD)
    : randomPassword();

  const seededUsers = [
    { full_name: 'Dr. Amina Bello', email: adminEmail, phone: '08030001001', password_hash: adminPasswordHash, role: ROLES.ADMIN, department: 'Directorate of Digital Identity' },
    { full_name: 'Chukwudi Okafor', email: 'officer@vreg.gov.ng', phone: '08030001002', password_hash: randomPassword(), role: ROLES.OFFICER, department: 'Motor Vehicle Licensing Unit' },
    { full_name: 'Inspector Yusuf Ibrahim', email: 'verify@vreg.gov.ng', phone: '08030001003', password_hash: randomPassword(), role: ROLES.ENFORCEMENT, department: 'Field Traffic Verification Corps' },
    { full_name: 'Adebayo Ogunleye', email: 'owner@example.com', phone: '08091234567', password_hash: randomPassword(), role: ROLES.OWNER, department: null },
    { full_name: 'Ngozi Eze', email: 'ngozi.eze@example.com', phone: '08023456789', password_hash: randomPassword(), role: ROLES.OWNER, department: null },
  ];

  const { data: users, error: userErr } = await supabase
    .from('users')
    .insert(seededUsers)
    .select('id, email, role');
  if (userErr) throw userErr;

  const byEmail = Object.fromEntries(users.map((u) => [u.email, u.id]));
  const adminId = byEmail[adminEmail];
  const officerId = byEmail['officer@vreg.gov.ng'];
  const enforcementId = byEmail['verify@vreg.gov.ng'];
  const owner1Id = byEmail['owner@example.com'];
  const owner2Id = byEmail['ngozi.eze@example.com'];

  const now = Date.now();
  const daysFromNow = (days) => new Date(now + days * 86400000).toISOString();

  const samples = [
    {
      reg_ref: 'VRG-2027-104219', driver_code: 'DRV-NG-840219', owner_user_id: owner1Id,
      full_name: 'Adebayo Ogunleye', gender: 'Male', nin: '41289034512', phone: '08091234567',
      email: 'owner@example.com', state: 'Lagos', lga: 'Ikeja', address: '24 Allen Avenue, Ikeja, Lagos',
      marital_status: 'Married', vehicle_type: 'SUV / Jeep', vehicle_make: 'Toyota',
      vehicle_model: 'Highlander Limited', vehicle_colour: 'Silver Metallic', year_of_manufacture: 2022,
      plate_number: 'KJA-482-GZ', chassis_number: '5TDGZRBH8NS219401',
      driving_route: 'Ikeja – Victoria Island – Lekki Corridor', ownership_status: 'Private',
      status: REG_STATUS.ACTIVE, issued_at: daysFromNow(-45), expires_at: daysFromNow(320),
      approved_by: adminId, approved_at: daysFromNow(-44),
      status_note: 'Verified and cleared for active circulation.', paid: true, gateway: 'paystack', method: 'Card',
    },
    {
      reg_ref: 'VRG-2027-104388', driver_code: 'DRV-NG-840388', owner_user_id: owner1Id,
      full_name: 'Adebayo Ogunleye', gender: 'Male', nin: '41289034512', phone: '08091234567',
      email: 'owner@example.com', state: 'Lagos', lga: 'Surulere', address: '11 Adeniran Ogunsanya Street, Surulere, Lagos',
      marital_status: 'Married', vehicle_type: 'Commercial Bus', vehicle_make: 'Toyota',
      vehicle_model: 'Hiace Commuter', vehicle_colour: 'Yellow / Black', year_of_manufacture: 2020,
      plate_number: 'MUS-719-XA', chassis_number: 'JTFSS22P400182934',
      driving_route: 'Oshodi – CMS – Ajah Expressway', ownership_status: 'Commercial',
      status: REG_STATUS.PAYMENT_CONFIRMED, issued_at: daysFromNow(-2), expires_at: daysFromNow(363),
      approved_by: null, approved_at: null,
      status_note: 'Payment verified. Pending officer document inspection.', paid: true, gateway: 'flutterwave', method: 'Bank Transfer',
    },
    {
      reg_ref: 'VRG-2027-104512', driver_code: 'DRV-NG-840512', owner_user_id: owner2Id,
      full_name: 'Ngozi Eze', gender: 'Female', nin: '73920184621', phone: '08023456789',
      email: 'ngozi.eze@example.com', state: 'FCT', lga: 'Abuja Municipal', address: 'Plot 18 Aminu Kano Crescent, Wuse II, Abuja',
      marital_status: 'Single', vehicle_type: 'Private Car', vehicle_make: 'Honda',
      vehicle_model: 'Accord Sport', vehicle_colour: 'Pearl White', year_of_manufacture: 2021,
      plate_number: 'ABJ-902-KR', chassis_number: '1HGCV1F3XMA094512',
      driving_route: 'Wuse II – Central Business District – Airport Road', ownership_status: 'Private',
      status: REG_STATUS.ACTIVE, issued_at: daysFromNow(-120), expires_at: daysFromNow(245),
      approved_by: officerId, approved_at: daysFromNow(-119),
      status_note: 'All documents authenticated.', paid: true, gateway: 'paystack', method: 'USSD',
    },
    {
      reg_ref: 'VRG-2026-091204', driver_code: 'DRV-NG-711204', owner_user_id: owner2Id,
      full_name: 'Ngozi Eze', gender: 'Female', nin: '73920184621', phone: '08023456789',
      email: 'ngozi.eze@example.com', state: 'Enugu', lga: 'Enugu North', address: '42 Ogui Road, Enugu',
      marital_status: 'Single', vehicle_type: 'Taxi / Cab', vehicle_make: 'Hyundai',
      vehicle_model: 'Elantra GLS', vehicle_colour: 'Deep Blue', year_of_manufacture: 2018,
      plate_number: 'ENU-314-BC', chassis_number: '5NPD84LF8JH331204',
      driving_route: 'Enugu Metropolis – Independence Layout', ownership_status: 'Commercial',
      status: REG_STATUS.EXPIRED, issued_at: daysFromNow(-410), expires_at: daysFromNow(-45),
      approved_by: officerId, approved_at: daysFromNow(-409),
      status_note: 'Annual registration expired. Renewal required.', paid: true, gateway: 'paystack', method: 'Card',
    },
    {
      reg_ref: 'VRG-2027-102875', driver_code: 'DRV-NG-822875', owner_user_id: owner1Id,
      full_name: 'Emeka Nwosu', gender: 'Male', nin: '55410928374', phone: '08145567890',
      email: 'owner@example.com', state: 'Rivers', lga: 'Port Harcourt', address: '8 Aba Road, GRA Phase II, Port Harcourt',
      marital_status: 'Married', vehicle_type: 'Truck / Lorry', vehicle_make: 'Mack',
      vehicle_model: 'Granite Haulage', vehicle_colour: 'Crimson Red', year_of_manufacture: 2019,
      plate_number: 'PHC-558-TR', chassis_number: '1M2GR4GC0KM018875',
      driving_route: 'Port Harcourt – Aba – Onitsha Freight Highway', ownership_status: 'Company-Owned',
      status: REG_STATUS.SUSPENDED, issued_at: daysFromNow(-200), expires_at: daysFromNow(165),
      approved_by: adminId, approved_at: daysFromNow(-199),
      status_note: 'Suspended pending updated roadworthiness certificate.', paid: true, gateway: 'flutterwave', method: 'Bank Transfer',
    },
    {
      reg_ref: 'VRG-2027-105003', driver_code: 'DRV-NG-850003', owner_user_id: owner2Id,
      full_name: 'Fatima Abdullahi', gender: 'Female', nin: '62184930215', phone: '08059876543',
      email: 'ngozi.eze@example.com', state: 'Kano', lga: 'Nassarawa', address: '15 Bompai Road, Nassarawa, Kano',
      marital_status: 'Married', vehicle_type: 'Tricycle (Keke)', vehicle_make: 'TVS',
      vehicle_model: 'King Deluxe', vehicle_colour: 'Green / Yellow', year_of_manufacture: 2024,
      plate_number: 'KNO-114-KK', chassis_number: 'MD6M14PA9R2005003',
      driving_route: 'Sabon Gari – Zoo Road – Tarauni', ownership_status: 'Commercial',
      status: REG_STATUS.PENDING_PAYMENT, issued_at: null, expires_at: null,
      approved_by: null, approved_at: null,
      status_note: 'Awaiting registration fee payment.', paid: false, gateway: 'paystack', method: null,
    },
  ];

  for (let idx = 0; idx < samples.length; idx++) {
    const s = samples[idx];
    const breakdown = calculateFeeBreakdown(s.vehicle_type, s.ownership_status, 'REGISTRATION');
    const qrPayload = s.paid ? signQrPayload(s.reg_ref, s.driver_code) : null;
    const createdAt = s.issued_at || daysFromNow(-1);

    const { data: reg, error: regErr } = await supabase
      .from('registrations')
      .insert({
        reg_ref: s.reg_ref, driver_code: s.driver_code, owner_user_id: s.owner_user_id,
        full_name: s.full_name, gender: s.gender,
        nin_encrypted: encryptNin(s.nin), nin_last4: s.nin.slice(-4),
        nin_hash: hashNinForLookup(s.nin), nin_verified: 1,
        nin_verification_ref: `NIMC-SBX-${s.nin.slice(-4)}-100${idx}`,
        phone: s.phone, email: s.email, state: s.state, lga: s.lga,
        address: s.address, marital_status: s.marital_status,
        vehicle_type: s.vehicle_type, vehicle_make: s.vehicle_make,
        vehicle_model: s.vehicle_model, vehicle_colour: s.vehicle_colour,
        year_of_manufacture: s.year_of_manufacture,
        plate_number: s.plate_number, plate_normalized: normalizePlate(s.plate_number),
        chassis_number: s.chassis_number, driving_route: s.driving_route,
        ownership_status: s.ownership_status, status: s.status,
        fee_amount: breakdown.total, qr_payload: qrPayload,
        issued_at: s.issued_at, expires_at: s.expires_at,
        approved_by: s.approved_by, approved_at: s.approved_at,
        status_note: s.status_note, accuracy_confirmed: 1, ndpa_consent: 1,
        created_at: createdAt, updated_at: s.approved_at || createdAt,
      })
      .select('id')
      .single();
    if (regErr) throw regErr;

    if (s.paid) {
      await supabase.from('payments').insert({
        payment_ref: `PAY-2027-90${idx + 1}42`,
        registration_id: reg.id,
        user_id: s.owner_user_id,
        purpose: 'REGISTRATION',
        gateway: s.gateway,
        gateway_ref: `${s.gateway === 'flutterwave' ? 'FLW' : 'PSK'}-SEED${idx + 1}8A9`,
        method: s.method,
        amount: breakdown.total,
        fee_breakdown_json: JSON.stringify(breakdown),
        status: 'PAID',
        receipt_number: `RCP-VRG-2027-00${idx + 1}42`,
        paid_at: s.issued_at,
        created_at: createdAt,
      });

      await supabase.from('notifications').insert({
        user_id: s.owner_user_id,
        registration_id: reg.id,
        channel: 'SMS',
        recipient: s.phone,
        event_type: 'PAYMENT_CONFIRMED',
        message: `VREG ID: Payment of NGN ${breakdown.total.toLocaleString()} confirmed for ${s.plate_number} (Ref: ${s.reg_ref}). Driver ID: ${s.driver_code}.`,
        status: 'QUEUED_OUTBOX',
        created_at: s.issued_at,
      });
    }
  }

  await supabase.from('audit_logs').insert({
    actor_user_id: enforcementId,
    actor_name: 'Inspector Yusuf Ibrahim',
    actor_role: ROLES.ENFORCEMENT,
    action: 'QR_VERIFICATION_SCAN',
    entity_type: 'registration',
    entity_id: 'VRG-2027-104219',
    details_json: JSON.stringify({ plate: 'KJA-482-GZ', driverCode: 'DRV-NG-840219', result: 'ACTIVE', validSignature: true }),
    ip_address: '10.42.8.19',
  });

  console.log('Successfully seeded Supabase sample records (use `npm run create-admin` or SEED_ADMIN_PASSWORD in .env to set administrator credentials).');
}

seed().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
