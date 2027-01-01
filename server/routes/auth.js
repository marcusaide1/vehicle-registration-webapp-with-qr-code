import express from 'express';
import { getStore } from '../store/index.js';
import { PRIVILEGED_ROLES, ROLES } from '../config.js';
import { createSessionToken, hashPassword, verifyPassword } from '../crypto.js';
import { asyncHandler, requireAuth } from '../middleware/auth.js';
import { logAudit } from '../services/notify.js';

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

export default router;
