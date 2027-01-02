import crypto from 'node:crypto';
import { NIN_ENCRYPTION_KEY, QR_SIGNING_SECRET, SESSION_SECRET } from './config.js';

function deriveKey32(secret) {
  return crypto.createHash('sha256').update(secret).digest();
}

const NIN_KEY = deriveKey32(NIN_ENCRYPTION_KEY);

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, hexHash] = stored.split(':');
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(hexHash, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export function hashResetToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

export function encryptNin(nin) {
  const clean = String(nin || '').replace(/\D/g, '');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', NIN_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(clean, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptNin(payload) {
  if (!payload) return '';
  try {
    const [ivHex, tagHex, dataHex] = payload.split(':');
    const iv = Buffer.from(ivHex, 'hex');
    const tag = Buffer.from(tagHex, 'hex');
    const data = Buffer.from(dataHex, 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', NIN_KEY, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  } catch {
    return '';
  }
}

export function hashNinForLookup(nin) {
  const clean = String(nin || '').replace(/\D/g, '');
  return crypto.createHmac('sha256', NIN_KEY).update(clean).digest('hex');
}

export function maskNin(last4OrNin) {
  const clean = String(last4OrNin || '').replace(/\D/g, '');
  const last4 = clean.slice(-4).padStart(4, '*');
  return `*******${last4}`;
}

export function maskPhone(phone) {
  const p = String(phone || '').trim();
  if (p.length < 7) return '***-****';
  return `${p.slice(0, 4)}****${p.slice(-3)}`;
}

export function maskAddress(state, lga) {
  return `${lga}, ${state} State (Full address restricted)`;
}

export function createSessionToken(user) {
  // Store only the user ID and expiry in the signed token.
  // Role and permissions are ALWAYS looked up freshly from the database server-side.
  const payload = {
    sub: user.id,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  const expected = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

export function signQrPayload(regRef, driverCode) {
  const message = `VREG1.${regRef}.${driverCode}`;
  const sig = crypto
    .createHmac('sha256', QR_SIGNING_SECRET)
    .update(message)
    .digest('hex')
    .slice(0, 16)
    .toUpperCase();
  return `${message}.${sig}`;
}

export function parseAndVerifyQrPayload(input) {
  if (!input || typeof input !== 'string') return { isQrPayload: false };
  const trimmed = input.trim();
  // Support URL containing ?code=... or direct VREG1 payload
  let candidate = trimmed;
  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      const url = new URL(trimmed);
      const q = url.searchParams.get('code') || url.searchParams.get('q');
      if (q) candidate = q;
      else {
        const parts = url.pathname.split('/').filter(Boolean);
        const last = parts[parts.length - 1];
        if (last) candidate = decodeURIComponent(last);
      }
    }
  } catch {
    // not a URL
  }

  if (!candidate.startsWith('VREG1.')) {
    return { isQrPayload: false, value: candidate };
  }
  const parts = candidate.split('.');
  if (parts.length !== 4) {
    return { isQrPayload: true, validSignature: false, regRef: null, driverCode: null };
  }
  const [, regRef, driverCode, providedSig] = parts;
  const expected = crypto
    .createHmac('sha256', QR_SIGNING_SECRET)
    .update(`VREG1.${regRef}.${driverCode}`)
    .digest('hex')
    .slice(0, 16)
    .toUpperCase();
  const a = Buffer.from(providedSig.toUpperCase());
  const b = Buffer.from(expected);
  const validSignature = a.length === b.length && crypto.timingSafeEqual(a, b);
  return { isQrPayload: true, validSignature, regRef, driverCode, raw: candidate };
}

export function generateCode(prefix, length = 6) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return `${prefix}-${out}`;
}

export function generateNumericCode(length = 6) {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += String(crypto.randomInt(0, 10));
  }
  return out;
}

export function normalizePlate(plate) {
  return String(plate || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}
