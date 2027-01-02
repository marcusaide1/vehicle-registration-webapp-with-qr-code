import express from 'express';
import crypto from 'node:crypto';
import { getStore } from '../store/index.js';
import { APP_ORIGIN, IS_PROD, PRIVILEGED_ROLES, ROLES } from '../config.js';
import { createSessionToken, hashPassword, hashResetToken, verifyPassword } from '../crypto.js';
import { asyncHandler, requireAuth } from '../middleware/auth.js';
import { logAudit, sendNotification } from '../services/notify.js';

const router = express.Router();

// Public registration ALWAYS creates a Vehicle Owner account only.
// Any role, isAdmin, or department field supplied by the client is ignored and audited.
router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const { fullName, email, phone, password, role: requestedRole } = req.body || {};
    if (!fullName || !email || !phone || !password) {
      return res.status(400).json({ error: 'Full name, email, phone number, and password are required.' });
    }
    if (String(password).length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    }
    const cleanEmail = String(email).trim().toLowerCase();
    const store = await getStore();
    const existing = await store.findUserByEmail(cleanEmail);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    if (requestedRole && String(requestedRole).trim().toLowerCase() !== ROLES.OWNER) {
      await logAudit({
        actor: null,
        action: 'ROLE_TAMPER_ATTEMPT',
        entityType: 'user',
        entityId: cleanEmail,
        details: { attemptedRole: String(requestedRole).slice(0, 40), enforcedRole: ROLES.OWNER },
        ipAddress: req.ip,
      });
    }

    const user = await store.createUser({
      full_name: String(fullName).trim(),
      email: cleanEmail,
      phone: String(phone).trim(),
      password_hash: hashPassword(String(password)),
      role: ROLES.OWNER,
      department: null,
    });

    const token = createSessionToken(user);
    await logAudit({
      actor: user,
      action: 'USER_REGISTERED',
      entityType: 'user',
      entityId: user.id,
      details: { email: user.email, role: ROLES.OWNER },
      ipAddress: req.ip,
    });

    res.status(201).json({ token, user });
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }
    const cleanEmail = String(email).trim().toLowerCase();
    const store = await getStore();
    const row = await store.findUserByEmail(cleanEmail);

    if (!row || !row.is_active || !verifyPassword(String(password), row.password_hash)) {
      await logAudit({
        actor: row ? { id: row.id, full_name: row.full_name, role: row.role } : null,
        action: 'LOGIN_FAILED',
        entityType: 'user',
        entityId: cleanEmail,
        details: { reason: !row ? 'unknown_email' : !row.is_active ? 'account_disabled' : 'invalid_password' },
        ipAddress: req.ip,
      });
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const user = {
      id: row.id,
      full_name: row.full_name,
      email: row.email,
      phone: row.phone,
      role: row.role,
      department: row.department,
      created_at: row.created_at,
    };
    const token = createSessionToken(user);
    const isPrivileged = PRIVILEGED_ROLES.includes(user.role);

    await logAudit({
      actor: user,
      action: isPrivileged ? 'PRIVILEGED_LOGIN' : 'USER_LOGIN',
      entityType: 'user',
      entityId: user.id,
      details: { role: user.role },
      ipAddress: req.ip,
    });

    res.json({ token, user });
  })
);

// Always returns authoritative user record and role from the database
router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

router.post(
  '/forgot-password',
  asyncHandler(async (req, res) => {
    const cleanEmail = String(req.body?.email || '').trim().toLowerCase();
    const store = await getStore();
    const row = cleanEmail ? await store.findUserByEmail(cleanEmail) : null;

    if (row && row.is_active) {
      const token = crypto.randomBytes(32).toString('base64url');
      const expires = new Date(Date.now() + 30 * 60 * 1000);
      await store.updateUser(row.id, {
        reset_token_hash: hashResetToken(token),
        reset_token_expires: IS_PROD ? expires.toISOString() : expires.toISOString().replace('T', ' ').slice(0, 19),
      });

      const resetUrl = `${APP_ORIGIN}/reset-password?token=${encodeURIComponent(token)}`;
      await sendNotification({
        userId: row.id,
        channel: 'EMAIL',
        recipient: row.email,
        eventType: 'PASSWORD_RESET',
        message: `Reset your VREG ID password using this link (valid for 30 minutes): ${resetUrl}`,
      });
      await logAudit({
        actor: null,
        action: 'PASSWORD_RESET_REQUESTED',
        entityType: 'user',
        entityId: row.id,
        details: { email: row.email },
        ipAddress: req.ip,
      });

      if (!IS_PROD) {
        return res.json({
          message: 'If an active account exists for this email, password reset instructions have been sent.',
          resetToken: token,
          resetUrl,
        });
      }
    }

    res.json({
      message: 'If an active account exists for this email, password reset instructions have been sent.',
    });
  })
);

router.post(
  '/reset-password',
  asyncHandler(async (req, res) => {
    const token = String(req.body?.token || '').trim();
    const password = String(req.body?.password || '');
    if (!token || password.length < 8) {
      return res.status(400).json({ error: 'A valid reset token and a password of at least 8 characters are required.' });
    }

    const store = await getStore();
    const row = await store.findUserByPasswordResetToken(hashResetToken(token));
    if (!row) {
      return res.status(400).json({ error: 'The password reset link is invalid or has expired.' });
    }

    await store.updateUser(row.id, {
      password_hash: hashPassword(password),
      reset_token_hash: null,
      reset_token_expires: null,
    });
    await logAudit({
      actor: row,
      action: 'PASSWORD_RESET_COMPLETED',
      entityType: 'user',
      entityId: row.id,
      details: { role: row.role },
      ipAddress: req.ip,
    });

    res.json({ message: 'Your password has been reset successfully. You can now sign in.' });
  })
);

export default router;
