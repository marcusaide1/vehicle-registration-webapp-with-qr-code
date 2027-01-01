import { SMS_PROVIDER } from '../config.js';
import { getStore } from '../store/index.js';

/**
 * Notification & SMS Outbox Service
 * Works identically on both SQLite (local) and Supabase (production/Netlify).
 */
export async function sendNotification({
  userId = null,
  registrationId = null,
  channel = 'SMS',
  recipient,
  eventType,
  message,
}) {
  const store = await getStore();
  const status = SMS_PROVIDER === 'outbox' ? 'QUEUED_OUTBOX' : 'SENT';
  await store.createNotification({
    user_id: userId,
    registration_id: registrationId,
    channel,
    recipient: recipient || 'N/A',
    event_type: eventType,
    message,
    status,
  });
}

export async function logAudit({
  actor = null,
  action,
  entityType,
  entityId = null,
  details = {},
  ipAddress = null,
}) {
  const store = await getStore();
  await store.createAuditLog({
    actor_user_id: actor?.id ?? null,
    actor_name: actor?.full_name ?? 'Public / System',
    actor_role: actor?.role ?? 'public',
    action,
    entity_type: entityType,
    entity_id: entityId != null ? String(entityId) : null,
    details_json: JSON.stringify(details),
    ip_address: ipAddress || null,
  });
}
