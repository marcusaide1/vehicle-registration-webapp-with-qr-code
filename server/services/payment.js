import crypto from 'node:crypto';
import { PAYMENT_MODE } from '../config.js';

/**
 * Payment Gateway Adapter (Paystack & Flutterwave ready)
 * Runs in sandbox mode locally so the entire end-to-end payment workflow,
 * verification step, and receipt generation work without live API keys.
 */
export function initializeGatewayTransaction({ gateway, paymentRef, amount, email, fullName }) {
  const selected = gateway === 'flutterwave' ? 'flutterwave' : 'paystack';
  const gatewayPrefix = selected === 'flutterwave' ? 'FLW' : 'PSK';
  const gatewayRef = `${gatewayPrefix}-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;

  return {
    mode: PAYMENT_MODE,
    gateway: selected,
    gatewayRef,
    paymentRef,
    amount,
    currency: 'NGN',
    customer: { email, fullName },
    checkoutUrl: null, // In live mode this returns Paystack authorization_url / Flutterwave link
    message:
      PAYMENT_MODE === 'sandbox'
        ? `Initialized in ${selected.toUpperCase()} Sandbox Mode (no real charge).`
        : `Ready for live ${selected.toUpperCase()} checkout.`,
  };
}

export function verifyGatewayTransaction({ gateway, gatewayRef, paymentRef, simulateOutcome = 'success' }) {
  if (PAYMENT_MODE === 'sandbox') {
    const ok = simulateOutcome !== 'failed';
    return {
      verified: ok,
      status: ok ? 'PAID' : 'FAILED',
      gateway,
      gatewayRef,
      paymentRef,
      channelMessage: ok
        ? `Transaction ${gatewayRef} verified via ${gateway.toUpperCase()} Sandbox API.`
        : `Transaction ${gatewayRef} was declined in Sandbox simulation.`,
      verifiedAt: new Date().toISOString(),
    };
  }

  return {
    verified: false,
    status: 'PENDING_LIVE_VERIFICATION',
    gateway,
    gatewayRef,
    paymentRef,
    channelMessage: 'Live gateway verification requires configured secret keys.',
    verifiedAt: new Date().toISOString(),
  };
}
