import express from 'express';
import { getStore } from '../store/index.js';
import { PRIVILEGED_ROLES, REG_STATUS, ROLES, STAFF_ROLES } from '../config.js';
import { decryptNin, hashPassword, signQrPayload } from '../crypto.js';
import { asyncHandler, requireRole } from '../middleware/auth.js';
import { logAudit, sendNotification } from '../services/notify.js';
import { serializeRegistration } from './vehicles.js';

const router = express.Router();

// Every administrative endpoint requires an authenticated account with a privileged DB role
router.use(requireRole(...PRIVILEGED_ROLES));

router.get(
  '/overview',
  asyncHandler(async (_req, res) => {
    const store = await getStore();
    const stats = await store.getOverviewStats();
    res.json({ stats });
  })
);

router.get(
  '/registrations',
  asyncHandler(async (req, res) => {
    const status = String(req.query.status || '').trim().toUpperCase();
    const search = String(req.query.search || '').trim();
    const store = await getStore();
    const rows = await store.listAdminRegistrations({ status, search });
    const registrations = await Promise.all(
      rows.map((r) => serializeRegistration(r, req.user, true))
    );
    res.json({ registrations });
  })
);

router.patch(
  '/registrations/:ref/status',
  requireRole(...STAFF_ROLES),
  asyncHandler(async (req, res) => {
    const { status, note } = req.body || {};
    const allowed = Object.values(REG_STATUS);
    if (!allowed.includes(status)) {
      return res.status(400).json({ error: `Invalid status. Allowed: ${allowed.join(', ')}` });
    }

    const store = await getStore();
    const row = await store.findRegistrationByRef(String(req.params.ref).toUpperCase());
    if (!row) return res.status(404).json({ error: 'Registration not found.' });

    const qrPayload =
      status === REG_STATUS.ACTIVE || status === REG_STATUS.PAYMENT_CONFIRMED
        ? row.qr_payload || signQrPayload(row.reg_ref, row.driver_code)
        : row.qr_payload;

    const issuedAt = row.issued_at || (status === REG_STATUS.ACTIVE ? new Date().toISOString() : null);
    const expiresAt =
      row.expires_at ||
      (status === REG_STATUS.ACTIVE ? new Date(Date.now() + 365 * 86400000).toISOString() : null);

    const updated = await store.updateRegistration(row.id, {
      status,
      status_note: note || `Status updated to ${status} by ${req.user.full_name}.`,
      qr_payload: qrPayload,
      issued_at: issuedAt,
      expires_at: expiresAt,
      approved_by: status === REG_STATUS.ACTIVE ? req.user.id : row.approved_by,
      approved_at: status === REG_STATUS.ACTIVE ? new Date().toISOString() : row.approved_at,
    });

    await logAudit({
      actor: req.user,
      action: `REGISTRATION_${status}`,
      entityType: 'registration',
      entityId: row.reg_ref,
      details: { previousStatus: row.status, newStatus: status, note: note || null, plate: row.plate_number },
      ipAddress: req.ip,
    });

    await sendNotification({
      userId: row.owner_user_id,
      registrationId: row.id,
      channel: 'SMS',
      recipient: row.phone,
      eventType: `STATUS_${status}`,
      message: `VREG ID Alert: Your registration for ${row.plate_number} (${row.driver_code}) is now ${status.replace('_', ' ')}. ${note || ''}`.trim(),
    });

    res.json({ registration: await serializeRegistration(updated, req.user, true) });
  })
);

router.post(
  '/registrations/:ref/reveal-nin',
  requireRole(...STAFF_ROLES),
  asyncHandler(async (req, res) => {
    const store = await getStore();
    const row = await store.findRegistrationByRef(String(req.params.ref).toUpperCase());
    if (!row) return res.status(404).json({ error: 'Registration not found.' });

    const nin = decryptNin(row.nin_encrypted);

    await logAudit({
      actor: req.user,
      action: 'SENSITIVE_NIN_REVEALED',
      entityType: 'registration',
      entityId: row.reg_ref,
      details: { plate: row.plate_number, reason: req.body?.reason || 'Authorized verification review' },
      ipAddress: req.ip,
    });

    res.json({ regRef: row.reg_ref, nin });
  })
);

router.get(
  '/payments',
  requireRole(...STAFF_ROLES),
  asyncHandler(async (_req, res) => {
    const store = await getStore();
    const rows = await store.listAdminPayments();
    res.json({
      payments: rows.map((p) => ({
        ...p,
        fee_breakdown: JSON.parse(p.fee_breakdown_json || '{}'),
      })),
    });
  })
);

router.get(
  '/users',
  requireRole(ROLES.ADMIN),
  asyncHandler(async (_req, res) => {
    const store = await getStore();
    res.json({ users: await store.listUsers() });
  })
);

// Authorised System Admin endpoint for creating/provisioning staff, officer, admin, or owner accounts
router.post(
  '/users',
  requireRole(ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const { fullName, email, phone, password, role, department } = req.body || {};
    if (!fullName || !email || !phone || !password || !role) {
      return res.status(400).json({
        error: 'Full name, email, phone, temporary password, and role are required.',
      });
    }
    if (!Object.values(ROLES).includes(role)) {
      return res.status(400).json({ error: 'Invalid role selected.' });
    }
    if (String(password).length < 8) {
      return res.status(400).json({ error: 'Temporary password must be at least 8 characters long.' });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const store = await getStore();
    const existing = await store.findUserByEmail(cleanEmail);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const created = await store.createUser({
      full_name: String(fullName).trim(),
      email: cleanEmail,
      phone: String(phone).trim(),
      password_hash: hashPassword(String(password)),
      role,
      department: department ? String(department).trim() : null,
    });

    const isPrivileged = PRIVILEGED_ROLES.includes(role);
    await logAudit({
      actor: req.user,
      action: isPrivileged ? 'PRIVILEGED_ACCOUNT_CREATED' : 'USER_ACCOUNT_CREATED',
      entityType: 'user',
      entityId: created.id,
      details: { email: created.email, role: created.role, department: created.department },
      ipAddress: req.ip,
    });

    await sendNotification({
      userId: created.id,
      channel: 'SMS',
      recipient: created.phone,
      eventType: 'ACCOUNT_PROVISIONED',
      message: `VREG ID: Your ${role.replace('_', ' ')} account (${created.email}) has been provisioned by an authorised administrator.`,
    });

    res.status(201).json({ user: created });
  })
);

router.patch(
  '/users/:id/role',
  requireRole(ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const { role, isActive } = req.body || {};
    const userId = Number(req.params.id);
    const store = await getStore();
    const existing = await store.findUserById(userId);
    if (!existing) return res.status(404).json({ error: 'User not found.' });

    if (role && !Object.values(ROLES).includes(role)) {
      return res.status(400).json({ error: 'Invalid role.' });
    }

    // Prevent administrator self-demotion or self-lockout
    if (Number(userId) === Number(req.user.id)) {
      if (role && role !== ROLES.ADMIN) {
        return res.status(400).json({ error: 'You cannot remove your own System Admin role.' });
      }
      if (isActive === false) {
        return res.status(400).json({ error: 'You cannot deactivate your own account.' });
      }
    }

    const nextRole = role || existing.role;
    const nextActive = typeof isActive === 'boolean' ? (isActive ? 1 : 0) : existing.is_active;

    const updated = await store.updateUser(userId, { role: nextRole, is_active: nextActive });

    await logAudit({
      actor: req.user,
      action: 'USER_ROLE_UPDATED',
      entityType: 'user',
      entityId: userId,
      details: {
        email: existing.email,
        previousRole: existing.role,
        newRole: nextRole,
        previousActive: Boolean(existing.is_active),
        newActive: Boolean(nextActive),
      },
      ipAddress: req.ip,
    });

    res.json({ user: updated });
  })
);

// Least privilege: audit trail is restricted to System Admin and Registration Officers
router.get(
  '/audit-logs',
  requireRole(...STAFF_ROLES),
  asyncHandler(async (_req, res) => {
    const store = await getStore();
    const rows = await store.listAuditLogs(150);
    res.json({
      logs: rows.map((l) => ({
        ...l,
        details: l.details_json ? JSON.parse(l.details_json) : {},
      })),
    });
  })
);

router.get(
  '/notifications',
  requireRole(...STAFF_ROLES),
  asyncHandler(async (_req, res) => {
    const store = await getStore();
    res.json({ notifications: await store.listAdminNotifications(100) });
  })
);

export default router;
