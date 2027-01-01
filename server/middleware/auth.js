import { getStore } from '../store/index.js';
import { verifySessionToken } from '../crypto.js';
import { logAudit } from '../services/notify.js';

export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

export async function attachUser(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    if (!token) {
      req.user = null;
      return next();
    }
    const payload = verifySessionToken(token);
    if (!payload) {
      req.user = null;
      return next();
    }
    const store = await getStore();
    // Always fetch authoritative user identity and role directly from the database.
    const user = await store.findUserById(payload.sub);
    if (!user || !user.is_active) {
      req.user = null;
      return next();
    }
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }
  next();
}

export function requireRole(...allowedRoles) {
  return async (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      try {
        await logAudit({
          actor: req.user,
          action: 'ACCESS_DENIED_RBAC',
          entityType: 'endpoint',
          entityId: `${req.method} ${req.originalUrl}`,
          details: { requiredRoles: allowedRoles, actualRole: req.user.role },
          ipAddress: req.ip,
        });
      } catch {
        // Never leak audit errors on 403 responses
      }
      return res.status(403).json({ error: 'You do not have permission to access this resource.' });
    }
    next();
  };
}
