import express from 'express';
import { getStore } from '../store/index.js';
import { REG_STATUS, calculateFeeBreakdown } from '../config.js';
import { generateNumericCode, signQrPayload } from '../crypto.js';
import { asyncHandler } from '../middleware/auth.js';
import { initializeGatewayTransaction, verifyGatewayTransaction } from '../services/payment.js';
import { logAudit, sendNotification } from '../services/notify.js';
import { serializeRegistration } from './vehicles.js';

const router = express.Router();

router.get(
  '/registration/:ref',
  asyncHandler(async (req, res) => {
    const ref = String(req.params.ref || '').trim().toUpperCase();
    const store = await getStore();
    const reg = await store.findRegistrationByRef(ref);
    if (!reg) return res.status(404).json({ error: 'Registration reference not found.' });

    const purpose =
      String(req.query.purpose || '').toUpperCase() === 'RENEWAL' ||
      reg.status === REG_STATUS.EXPIRED
        ? 'RENEWAL'
        : 'REGISTRATION';

    const feeBreakdown = calculateFeeBreakdown(reg.vehicle_type, reg.ownership_status, purpose);
    const payments = (await store.listPaymentsByRegistration(reg.id)).map((p) => ({
      ...p,
      fee_breakdown: JSON.parse(p.fee_breakdown_json || '{}'),
    }));

    res.json({
      registration: await serializeRegistration(reg, req.user, false),
      feeBreakdown,
      payments,
    });
  })
);

router.post(
  '/initialize',
  asyncHandler(async (req, res) => {
    const { regRef, gateway = 'paystack', purpose = 'REGISTRATION' } = req.body || {};
    const store = await getStore();
    const reg = await store.findRegistrationByRef(String(regRef || '').trim().toUpperCase());
    if (!reg) return res.status(404).json({ error: 'Registration reference not found.' });

    const resolvedPurpose = purpose === 'RENEWAL' ? 'RENEWAL' : 'REGISTRATION';
    const breakdown = calculateFeeBreakdown(reg.vehicle_type, reg.ownership_status, resolvedPurpose);
    const paymentRef = `PAY-${new Date().getFullYear()}-${generateNumericCode(6)}`;

    const gw = initializeGatewayTransaction({
      gateway,
      paymentRef,
      amount: breakdown.total,
      email: reg.email || req.user?.email || 'owner@vreg-portal.ng',
      fullName: reg.full_name,
    });

    await store.createPayment({
      payment_ref: paymentRef,
      registration_id: reg.id,
      user_id: req.user?.id ?? reg.owner_user_id ?? null,
      purpose: resolvedPurpose,
      gateway: gw.gateway,
      gateway_ref: gw.gatewayRef,
      amount: breakdown.total,
      fee_breakdown_json: JSON.stringify(breakdown),
      status: 'INITIALIZED',
    });

    await logAudit({
      actor: req.user,
      action: 'PAYMENT_INITIALIZED',
      entityType: 'payment',
      entityId: paymentRef,
      details: { regRef: reg.reg_ref, gateway: gw.gateway, amount: breakdown.total, purpose: resolvedPurpose },
      ipAddress: req.ip,
    });

    res.status(201).json({
      paymentRef,
      gateway: gw,
      feeBreakdown: breakdown,
    });
  })
);

router.post(
  '/verify',
  asyncHandler(async (req, res) => {
    const { paymentRef, method = 'Card', simulateOutcome = 'success' } = req.body || {};
    const store = await getStore();
    const payment = await store.findPaymentByRef(String(paymentRef || '').trim());
    if (!payment) return res.status(404).json({ error: 'Payment transaction not found.' });

    const reg = await store.findRegistrationById(payment.registration_id);
    if (!reg) return res.status(404).json({ error: 'Associated registration not found.' });

    const check = verifyGatewayTransaction({
      gateway: payment.gateway,
      gatewayRef: payment.gateway_ref,
      paymentRef: payment.payment_ref,
      simulateOutcome,
    });

    if (!check.verified) {
      const failedPay = await store.updatePayment(payment.id, { status: 'FAILED', method });
      await logAudit({
        actor: req.user,
        action: 'PAYMENT_FAILED',
        entityType: 'payment',
        entityId: payment.payment_ref,
        details: { regRef: reg.reg_ref, gateway: payment.gateway },
        ipAddress: req.ip,
      });
      return res.status(402).json({
        verified: false,
        error: check.channelMessage,
        payment: failedPay,
      });
    }

    const paidAt = new Date().toISOString();
    const receiptNumber =
      payment.receipt_number || `RCP-VRG-${new Date().getFullYear()}-${generateNumericCode(6)}`;

    const updatedPay = await store.updatePayment(payment.id, {
      status: 'PAID',
      method,
      receipt_number: receiptNumber,
      paid_at: paidAt,
    });

    const qrPayload = reg.qr_payload || signQrPayload(reg.reg_ref, reg.driver_code);
    const expiresAt = new Date(Date.now() + 365 * 86400000).toISOString();
    const nextStatus =
      payment.purpose === 'RENEWAL' && reg.approved_at
        ? REG_STATUS.ACTIVE
        : REG_STATUS.PAYMENT_CONFIRMED;

    const statusNote =
      payment.purpose === 'RENEWAL'
        ? `Annual renewal paid (Receipt: ${receiptNumber}). Valid until ${expiresAt.slice(0, 10)}.`
        : `Payment confirmed (Receipt: ${receiptNumber}). QR Identification generated; awaiting final officer verification.`;

    const updatedReg = await store.updateRegistration(reg.id, {
      status: nextStatus,
      qr_payload: qrPayload,
      issued_at: reg.issued_at || paidAt,
      expires_at: expiresAt,
      status_note: statusNote,
    });

    await logAudit({
      actor: req.user,
      action: payment.purpose === 'RENEWAL' ? 'REGISTRATION_RENEWED' : 'PAYMENT_CONFIRMED',
      entityType: 'payment',
      entityId: payment.payment_ref,
      details: {
        regRef: reg.reg_ref,
        receiptNumber,
        amount: payment.amount,
        gateway: payment.gateway,
        method,
      },
      ipAddress: req.ip,
    });

    await sendNotification({
      userId: reg.owner_user_id,
      registrationId: reg.id,
      channel: 'SMS',
      recipient: reg.phone,
      eventType: payment.purpose === 'RENEWAL' ? 'RENEWAL_CONFIRMED' : 'PAYMENT_CONFIRMED',
      message: `VREG ID: ${payment.purpose === 'RENEWAL' ? 'Renewal' : 'Payment'} of NGN ${payment.amount.toLocaleString()} confirmed for ${reg.plate_number}. Receipt: ${receiptNumber}. Driver ID: ${reg.driver_code}.`,
    });

    res.json({
      verified: true,
      message: check.channelMessage,
      payment: {
        ...updatedPay,
        fee_breakdown: JSON.parse(updatedPay.fee_breakdown_json || '{}'),
      },
      registration: await serializeRegistration(updatedReg, req.user, true),
    });
  })
);

router.get(
  '/receipt/:ref',
  asyncHandler(async (req, res) => {
    const ref = String(req.params.ref || '').trim().toUpperCase();
    const store = await getStore();
    let payment = await store.findPaymentByRefOrReceipt(ref);

    if (!payment) {
      const reg = await store.findRegistrationByRef(ref);
      if (reg) payment = await store.findLatestPaidPaymentByRegistration(reg.id);
    }
    if (!payment) return res.status(404).json({ error: 'Receipt not found.' });

    const reg = await store.findRegistrationById(payment.registration_id);
    res.json({
      payment: {
        ...payment,
        fee_breakdown: JSON.parse(payment.fee_breakdown_json || '{}'),
      },
      registration: await serializeRegistration(reg, req.user, false),
    });
  })
);

export default router;
