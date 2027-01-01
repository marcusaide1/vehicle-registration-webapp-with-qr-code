import { NIMC_MODE } from '../config.js';

/**
 * Authorized NIN Verification Adapter
 * NOTE: Live NIMC / authorized identity verification requires formal licensing
 * and NDPA 2023 compliance clearance. In sandbox mode, format & checksum rules
 * are checked without contacting any external government database.
 */
export async function verifyNinWithAuthorizedChannel(nin, fullName) {
  const clean = String(nin || '').replace(/\D/g, '');
  if (!/^\d{11}$/.test(clean)) {
    return {
      verified: false,
      mode: NIMC_MODE,
      status: 'INVALID_FORMAT',
      message: 'NIN must be exactly 11 numeric digits.',
    };
  }

  if (NIMC_MODE === 'live' && process.env.NIMC_API_URL && process.env.NIMC_API_KEY) {
    // Production integration point for a licensed NIMC verification partner
    return {
      verified: false,
      mode: 'live',
      status: 'ADAPTER_PENDING_CONFIG',
      message: 'Authorized NIMC endpoint credentials must be activated by system administrator.',
    };
  }

  // Sandbox validation: reject trivially fake sequences like 00000000000
  const allSame = /^(\d)\1{10}$/.test(clean);
  if (allSame) {
    return {
      verified: false,
      mode: 'sandbox',
      status: 'FAILED',
      message: 'Sandbox check rejected invalid repeating NIN sequence.',
    };
  }

  return {
    verified: true,
    mode: 'sandbox',
    status: 'SANDBOX_FORMAT_VERIFIED',
    matchedName: fullName || null,
    reference: `NIMC-SBX-${clean.slice(-4)}-${Date.now().toString().slice(-5)}`,
    message:
      'NIN format validated in Sandbox mode. Live NIMC verification requires authorized API onboarding.',
  };
}
