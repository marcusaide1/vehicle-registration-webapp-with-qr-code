import express from 'express';
import multer from 'multer';
import { getStore } from '../store/index.js';
import {
  PRIVILEGED_ROLES,
  REG_STATUS,
  calculateFeeBreakdown,
} from '../config.js';
import {
  encryptNin,
  generateNumericCode,
  hashNinForLookup,
  maskAddress,
  maskNin,
  maskPhone,
  normalizePlate,
} from '../crypto.js';
import { asyncHandler, requireAuth } from '../middleware/auth.js';
import { verifyNinWithAuthorizedChannel } from '../services/nin.js';
import { logAudit, sendNotification } from '../services/notify.js';

const router = express.Router();

// Memory storage works seamlessly both locally (saved to disk by sqliteStore)
// and on Netlify serverless functions (uploaded directly to Supabase Storage).
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Only PDF, PNG, JPG, or WEBP documents up to 5MB are allowed.'));
  },
});

export async function serializeRegistration(row, user = null, includeDocs = false) {
  if (!row) return null;
  const store = await getStore();
  const isPrivileged = user && PRIVILEGED_ROLES.includes(user.role);
  const isOwner = user && row.owner_user_id && Number(user.id) === Number(row.owner_user_id);
  const canViewSensitive = Boolean(isPrivileged || isOwner);

  const [docs, latestPayment] = await Promise.all([
    includeDocs ? store.listDocumentsByRegistration(row.id) : Promise.resolve([]),
    store.findLatestPaymentByRegistration(row.id),
  ]);

  let effectiveStatus = row.status;
  if (
    (effectiveStatus === REG_STATUS.ACTIVE || effectiveStatus === REG_STATUS.PAYMENT_CONFIRMED) &&
    row.expires_at &&
    new Date(row.expires_at).getTime() < Date.now()
  ) {
    effectiveStatus = REG_STATUS.EXPIRED;
  }

  return {
    id: row.id,
    reg_ref: row.reg_ref,
    driver_code: row.driver_code,
    owner_user_id: row.owner_user_id,
    full_name: row.full_name,
    gender: row.gender,
    nin_masked: maskNin(row.nin_last4),
    nin_verified: Boolean(row.nin_verified),
    nin_verification_ref: row.nin_verification_ref,
    phone: canViewSensitive ? row.phone : maskPhone(row.phone),
    email: canViewSensitive ? row.email : null,
    state: row.state,
    lga: row.lga,
    address: canViewSensitive ? row.address : maskAddress(row.state, row.lga),
    marital_status: canViewSensitive ? row.marital_status : 'Restricted',
    vehicle_type: row.vehicle_type,
    vehicle_make: row.vehicle_make,
    vehicle_model: row.vehicle_model,
    vehicle_colour: row.vehicle_colour,
    year_of_manufacture: row.year_of_manufacture,
    plate_number: row.plate_number,
    chassis_number: canViewSensitive
      ? row.chassis_number
      : `${row.chassis_number.slice(0, 5)}******${row.chassis_number.slice(-4)}`,
    driving_route: row.driving_route,
    ownership_status: row.ownership_status,
    status: effectiveStatus,
    fee_amount: row.fee_amount,
    qr_payload: row.qr_payload,
    issued_at: row.issued_at,
    expires_at: row.expires_at,
    approved_at: row.approved_at,
    status_note: row.status_note,
    sensitive_visible: canViewSensitive,
    documents: docs,
    latest_payment: latestPayment || null,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

router.get(
  '/check-plate',
  asyncHandler(async (req, res) => {
    const plate = String(req.query.plate || '').trim();
    if (!plate || plate.length < 3) {
      return res.json({ available: false, reason: 'Enter at least 3 characters.' });
    }
    const normalized = normalizePlate(plate);
    const store = await getStore();
    const existing = await store.findRegistrationByPlateNormalized(normalized);
    if (existing) {
      return res.json({
        available: false,
        normalized,
        reason: `Plate number ${existing.plate_number} is already registered in the system.`,
      });
    }
    res.json({ available: true, normalized, reason: 'Plate number is available.' });
  })
);

router.get('/fee-quote', (req, res) => {
  const vehicleType = String(req.query.vehicleType || 'Private Car');
  const ownershipStatus = String(req.query.ownershipStatus || 'Private');
  const purpose =
    String(req.query.purpose || 'REGISTRATION').toUpperCase() === 'RENEWAL'
      ? 'RENEWAL'
      : 'REGISTRATION';
  res.json(calculateFeeBreakdown(vehicleType, ownershipStatus, purpose));
});

router.post(
  '/verify-nin',
  asyncHandler(async (req, res) => {
    const { nin, fullName } = req.body || {};
    const result = await verifyNinWithAuthorizedChannel(nin, fullName);
    res.json(result);
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const b = req.body || {};
    const required = [
      'fullName', 'gender', 'nin', 'phone', 'state', 'lga', 'address', 'maritalStatus',
      'vehicleType', 'vehicleMake', 'vehicleModel', 'vehicleColour', 'yearOfManufacture',
      'plateNumber', 'chassisNumber', 'drivingRoute', 'ownershipStatus',
    ];

    const missing = required.filter((field) => !b[field] || String(b[field]).trim() === '');
    if (missing.length > 0) {
      return res.status(400).json({ error: `Missing required fields: ${missing.join(', ')}` });
    }
    if (!b.accuracyConfirmed || !b.ndpaConsent) {
      return res.status(400).json({
        error: 'You must confirm the accuracy of your details and consent to NDPA data processing.',
      });
    }

    const cleanNin = String(b.nin).replace(/\D/g, '');
    if (!/^\d{11}$/.test(cleanNin)) {
      return res.status(400).json({ error: 'National Identification Number (NIN) must be 11 digits.' });
    }

    const store = await getStore();
    const plateRaw = String(b.plateNumber).trim().toUpperCase();
    const plateNormalized = normalizePlate(plateRaw);
    const dup = await store.findRegistrationByPlateNormalized(plateNormalized);
    if (dup) {
      return res.status(409).json({
        error: `Duplicate plate number: ${dup.plate_number} is already registered.`,
      });
    }

    const year = Number(b.yearOfManufacture);
    if (!Number.isInteger(year) || year < 1960 || year > new Date().getFullYear() + 1) {
      return res.status(400).json({ error: 'Enter a valid year of manufacture.' });
    }

    const ninCheck = await verifyNinWithAuthorizedChannel(cleanNin, String(b.fullName).trim());
    const feeBreakdown = calculateFeeBreakdown(b.vehicleType, b.ownershipStatus, 'REGISTRATION');

    let regRef = `VRG-${new Date().getFullYear()}-${generateNumericCode(6)}`;
    while (await store.findRegistrationByRef(regRef)) {
      regRef = `VRG-${new Date().getFullYear()}-${generateNumericCode(6)}`;
    }

    let driverCode = `DRV-NG-${generateNumericCode(6)}`;
    while (await store.findRegistrationByIdentifier(driverCode, normalizePlate(driverCode))) {
      driverCode = `DRV-NG-${generateNumericCode(6)}`;
    }

    const created = await store.createRegistration({
      reg_ref: regRef,
      driver_code: driverCode,
      owner_user_id: req.user?.id ?? null,
      full_name: String(b.fullName).trim(),
      gender: String(b.gender).trim(),
      nin_encrypted: encryptNin(cleanNin),
      nin_last4: cleanNin.slice(-4),
      nin_hash: hashNinForLookup(cleanNin),
      nin_verified: ninCheck.verified ? 1 : 0,
      nin_verification_ref: ninCheck.reference || null,
      phone: String(b.phone).trim(),
      email: b.email ? String(b.email).trim().toLowerCase() : req.user?.email ?? null,
      state: String(b.state).trim(),
      lga: String(b.lga).trim(),
      address: String(b.address).trim(),
      marital_status: String(b.maritalStatus).trim(),
      vehicle_type: String(b.vehicleType).trim(),
      vehicle_make: String(b.vehicleMake).trim(),
      vehicle_model: String(b.vehicleModel).trim(),
      vehicle_colour: String(b.vehicleColour).trim(),
      year_of_manufacture: year,
      plate_number: plateRaw,
      plate_normalized: plateNormalized,
      chassis_number: String(b.chassisNumber).trim().toUpperCase(),
      driving_route: String(b.drivingRoute).trim(),
      ownership_status: String(b.ownershipStatus).trim(),
      status: REG_STATUS.PENDING_PAYMENT,
      fee_amount: feeBreakdown.total,
      status_note: 'Registration submitted. Complete payment to generate your QR identification profile.',
      accuracy_confirmed: 1,
      ndpa_consent: 1,
    });

    await logAudit({
      actor: req.user,
      action: 'REGISTRATION_CREATED',
      entityType: 'registration',
      entityId: regRef,
      details: { plate: plateRaw, vehicleType: b.vehicleType, fee: feeBreakdown.total, ninMode: ninCheck.mode },
      ipAddress: req.ip,
    });

    await sendNotification({
      userId: req.user?.id ?? null,
      registrationId: created.id,
      channel: 'SMS',
      recipient: String(b.phone).trim(),
      eventType: 'REGISTRATION_SUBMITTED',
      message: `VREG ID: Registration ${regRef} for ${plateRaw} received. Total fee: NGN ${feeBreakdown.total.toLocaleString()}. Proceed to payment to activate your QR ID.`,
    });

    res.status(201).json({
      registration: await serializeRegistration(created, req.user, true),
      feeBreakdown,
      ninVerification: ninCheck,
    });
  })
);

router.post(
  '/:ref/documents',
  upload.single('file'),
  asyncHandler(async (req, res) => {
    const store = await getStore();
    const row = await store.findRegistrationByRef(req.params.ref);
    if (!row) return res.status(404).json({ error: 'Registration not found.' });
    if (!req.file) return res.status(400).json({ error: 'No document file provided.' });

    const docType = String(req.body.docType || 'Supporting Document').trim().slice(0, 80);
    const storedName = await store.saveUploadedFile(req.file, row.reg_ref);

    const doc = await store.createDocument({
      registration_id: row.id,
      doc_type: docType,
      original_name: req.file.originalname,
      stored_name: storedName,
      mime_type: req.file.mimetype,
      file_size: req.file.size,
    });

    await logAudit({
      actor: req.user,
      action: 'DOCUMENT_UPLOADED',
      entityType: 'registration',
      entityId: row.reg_ref,
      details: { docType, fileName: req.file.originalname },
      ipAddress: req.ip,
    });

    res.status(201).json({ document: doc });
  })
);

router.get(
  '/documents/:docId/download',
  requireAuth,
  asyncHandler(async (req, res) => {
    const store = await getStore();
    const doc = await store.findDocumentWithRegistration(Number(req.params.docId));
    if (!doc) return res.status(404).json({ error: 'Document not found.' });

    const isStaff = PRIVILEGED_ROLES.includes(req.user.role);
    const isOwner = Number(doc.owner_user_id) === Number(req.user.id);
    if (!isStaff && !isOwner) {
      return res.status(403).json({ error: 'Not authorized to download this document.' });
    }

    const buffer = await store.getUploadedFileBuffer(doc.stored_name);
    if (!buffer) return res.status(404).json({ error: 'Stored file missing.' });

    await logAudit({
      actor: req.user,
      action: 'DOCUMENT_DOWNLOADED',
      entityType: 'document',
      entityId: doc.id,
      details: { regRef: doc.reg_ref, docType: doc.doc_type },
      ipAddress: req.ip,
    });

    res.setHeader('Content-Type', doc.mime_type || 'application/octet-stream');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${encodeURIComponent(doc.original_name || 'document')}"`
    );
    res.send(buffer);
  })
);

router.get(
  '/mine',
  requireAuth,
  asyncHandler(async (req, res) => {
    const store = await getStore();
    const [rows, notifications] = await Promise.all([
      store.listRegistrationsByOwner(req.user.id, req.user.email),
      store.listNotificationsByUser(req.user.id, 20),
    ]);
    const registrations = await Promise.all(
      rows.map((r) => serializeRegistration(r, req.user, true))
    );
    res.json({ registrations, notifications });
  })
);

router.get(
  '/:identifier',
  asyncHandler(async (req, res) => {
    const id = String(req.params.identifier || '').trim().toUpperCase();
    const store = await getStore();
    const row = await store.findRegistrationByIdentifier(id, normalizePlate(id));
    if (!row) return res.status(404).json({ error: 'Registration record not found.' });
    res.json({ registration: await serializeRegistration(row, req.user, true) });
  })
);

export default router;
