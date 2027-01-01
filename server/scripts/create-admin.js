import 'dotenv/config';
import { getStore } from '../store/index.js';
import { ROLES } from '../config.js';
import { hashPassword } from '../crypto.js';
import { logAudit } from '../services/notify.js';

/**
 * Bootstrap or update an authorised System Admin account without hardcoding credentials.
 *
 * Usage:
 *   ADMIN_EMAIL=you@vreg.gov.ng ADMIN_PASSWORD=StrongPassword! ADMIN_NAME="Your Name" npm run create-admin
 */
async function main() {
  const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = String(process.env.ADMIN_PASSWORD || '');
  const fullName = String(process.env.ADMIN_NAME || 'System Administrator').trim();
  const phone = String(process.env.ADMIN_PHONE || '08000000000').trim();
  const department = String(process.env.ADMIN_DEPARTMENT || 'System Administration').trim();

  if (!email || password.length < 8) {
    console.error(
      'Usage: ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD=<8+ chars> npm run create-admin'
    );
    process.exit(1);
  }

  const store = await getStore();
  const existing = await store.findUserByEmail(email);

  if (existing) {
    const updated = await store.updateUser(existing.id, {
      role: ROLES.ADMIN,
      is_active: 1,
      password_hash: hashPassword(password),
    });
    await logAudit({
      actor: null,
      action: 'ADMIN_BOOTSTRAPPED_PROMOTION',
      entityType: 'user',
      entityId: updated.id,
      details: { email: updated.email, previousRole: existing.role, newRole: ROLES.ADMIN, passwordReset: true },
    });
    console.log(`Updated System Admin account ${updated.email} (db: ${store.engine}).`);
    return;
  }

  const created = await store.createUser({
    full_name: fullName,
    email,
    phone,
    password_hash: hashPassword(password),
    role: ROLES.ADMIN,
    department,
  });

  await logAudit({
    actor: null,
    action: 'ADMIN_BOOTSTRAPPED_CREATED',
    entityType: 'user',
    entityId: created.id,
    details: { email: created.email, role: ROLES.ADMIN },
  });

  console.log(`Created System Admin account ${created.email} (db: ${store.engine}).`);
}

main().catch((err) => {
  console.error('Failed to bootstrap admin account:', err.message);
  process.exit(1);
});
