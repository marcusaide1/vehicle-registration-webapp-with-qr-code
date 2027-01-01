import express from 'express';
import { getStore } from '../store/index.js';
import { PRIVILEGED_ROLES, REG_STATUS } from '../config.js';
import { normalizePlate, parseAndVerifyQrPayload } from '../crypto.js';
import { asyncHandler } from '../middleware/auth.js';
import { logAudit } from '../services/notify.js';
import { serializeRegistration } from './vehicles.js';

const router = express.Router();

router.get(
  '/lookup',
  asyncHandler(async (req, res) => {
    const rawQuery = String(req.query.q || '').trim();
    if (!rawQuery) {
      return res.status(400).json({
        error: 'Provide a QR payload, Driver ID Code, Plate Number, or Registration Reference.',
      });
    }

    const store = await getStore();
    const parsed = parseAndVerifyQrPayload(rawQuery);
    let row = null;
    let signatureValid = null;

    if (parsed.isQrPayload) {
      signatureValid = parsed.validSignature;
      if (!parsed.validSignature) {
        await logAudit({
          actor: req.user,
          action: 'QR_TAMPER_DETECTED',
          entityType: 'verification',
          entityId: rawQuery.slice(0, 60),
          details: { validSignature: false },
          ipAddress: req.ip,
        });
        return res.json({
          found: false,
          verdict: 'INVALID',
          signatureValid: false,
          message:
            'INVALID QR CODE — Cryptographic signature verification failed. This code may be forged or tampered with.',
        });
      }
      row = await store.findRegistrationByRefAndDriverCode(parsed.regRef, parsed.driverCode);
    } else {
      const clean = (parsed.value || rawQuery).trim().toUpperCase();
      row = await store.findRegistrationByIdentifier(clean, normalizePlate(clean));
    }

    if (!row) {
      await logAudit({
        actor: req.user,
        action: 'QR_VERIFICATION_MISS',
        entityType: 'verification',
        entityId: rawQuery.slice(0, 60),
        details: { query: rawQuery },
        ipAddress: req.ip,
      });
      return res.json({
        found: false,
        verdict: 'INVALID',
        signatureValid,
        message: 'No matching vehicle registration record found in the central registry.',
      });
    }

    const isAuthorizedOfficer = Boolean(req.user && PRIVILEGED_ROLES.includes(req.user.role));
    const serialized = await serializeRegistration(row, req.user, isAuthorizedOfficer);

    let verdict = serialized.status;
    let message = 'Record verified.';
    if (serialized.status === REG_STATUS.ACTIVE) {
      message = 'VALID & ACTIVE — Vehicle registration and driver identification are in good standing.';
    } else if (serialized.status === REG_STATUS.PAYMENT_CONFIRMED) {
      message = 'PAYMENT CONFIRMED — Fee paid and QR issued; awaiting final officer document approval.';
    } else if (serialized.status === REG_STATUS.EXPIRED) {
      message = 'EXPIRED — Annual registration validity has lapsed. Owner must complete renewal.';
    } else if (serialized.status === REG_STATUS.SUSPENDED) {
      message = 'SUSPENDED — Vehicle registration is currently suspended by regulatory authority.';
    } else if (serialized.status === REG_STATUS.PENDING_PAYMENT) {
      message = 'UNPAID — Registration fee has not been confirmed. Identification is not yet active.';
    } else if (serialized.status === REG_STATUS.REJECTED) {
      message = 'INVALID / REJECTED — Registration application was declined.';
    }

    await logAudit({
      actor: req.user,
      action: isAuthorizedOfficer ? 'OFFICER_VERIFICATION_SCAN' : 'PUBLIC_VERIFICATION_LOOKUP',
      entityType: 'registration',
      entityId: row.reg_ref,
      details: {
        plate: row.plate_number,
        driverCode: row.driver_code,
        verdict,
        viaSignedQr: parsed.isQrPayload,
        signatureValid,
      },
      ipAddress: req.ip,
    });

    res.json({
      found: true,
      verdict,
      signatureValid,
      isAuthorizedOfficer,
      message,
      verifiedAt: new Date().toISOString(),
      registration: serialized,
    });
  })
);

export default router;
