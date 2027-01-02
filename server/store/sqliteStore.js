import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { UPLOAD_DIR } from '../config.js';
import { db } from '../db.js';

export function createSqliteStore() {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });

  return {
    engine: 'sqlite',

    // --- Users ---
    async findUserById(id) {
      return db
        .prepare('SELECT id, full_name, email, phone, role, department, is_active, created_at FROM users WHERE id = ?')
        .get(Number(id)) || null;
    },

    async findUserByEmail(email) {
      return db.prepare('SELECT * FROM users WHERE lower(email) = lower(?)').get(String(email).trim()) || null;
    },

    async createUser({ full_name, email, phone, password_hash, role = 'owner', department = null }) {
      const info = db
        .prepare(
          'INSERT INTO users (full_name, email, phone, password_hash, role, department) VALUES (?, ?, ?, ?, ?, ?)'
        )
        .run(full_name, email, phone, password_hash, role, department);
      return db
        .prepare('SELECT id, full_name, email, phone, role, department, is_active, created_at FROM users WHERE id = ?')
        .get(Number(info.lastInsertRowid));
    },

    async listUsers() {
      return db
        .prepare('SELECT id, full_name, email, phone, role, department, is_active, created_at FROM users ORDER BY created_at DESC')
        .all();
    },

    async updateUser(id, patch) {
      const keys = Object.keys(patch);
      const setSql = keys.map((k) => `${k} = ?`).join(', ');
      db.prepare(`UPDATE users SET ${setSql} WHERE id = ?`).run(...keys.map((k) => patch[k]), Number(id));
      return db
        .prepare('SELECT id, full_name, email, phone, role, department, is_active, created_at FROM users WHERE id = ?')
        .get(Number(id));
    },

    async findUserByPasswordResetToken(tokenHash) {
      return db
        .prepare(
          `SELECT id, full_name, email, phone, role, department, is_active, created_at,
                  reset_token_hash, reset_token_expires
           FROM users
           WHERE reset_token_hash = ? AND reset_token_expires > datetime('now')`
        )
        .get(String(tokenHash)) || null;
    },

    // --- Registrations ---
    async findRegistrationById(id) {
      return db.prepare('SELECT * FROM registrations WHERE id = ?').get(Number(id)) || null;
    },

    async findRegistrationByRef(ref) {
      return db.prepare('SELECT * FROM registrations WHERE upper(reg_ref) = ?').get(String(ref).toUpperCase()) || null;
    },

    async findRegistrationByPlateNormalized(plateNormalized) {
      return db
        .prepare('SELECT id, reg_ref, plate_number FROM registrations WHERE plate_normalized = ?')
        .get(plateNormalized) || null;
    },

    async findRegistrationByIdentifier(upperId, plateNorm) {
      return db
        .prepare(
          `SELECT * FROM registrations
           WHERE upper(reg_ref) = ? OR upper(driver_code) = ? OR plate_normalized = ?`
        )
        .get(upperId, upperId, plateNorm) || null;
    },

    async findRegistrationByRefAndDriverCode(regRef, driverCode) {
      return db
        .prepare('SELECT * FROM registrations WHERE upper(reg_ref) = ? AND upper(driver_code) = ?')
        .get(String(regRef).toUpperCase(), String(driverCode).toUpperCase()) || null;
    },

    async createRegistration(data) {
      const info = db
        .prepare(
          `INSERT INTO registrations (
            reg_ref, driver_code, owner_user_id, full_name, gender,
            nin_encrypted, nin_last4, nin_hash, nin_verified, nin_verification_ref,
            phone, email, state, lga, address, marital_status,
            vehicle_type, vehicle_make, vehicle_model, vehicle_colour,
            year_of_manufacture, plate_number, plate_normalized, chassis_number,
            driving_route, ownership_status, status, fee_amount,
            status_note, accuracy_confirmed, ndpa_consent
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          data.reg_ref,
          data.driver_code,
          data.owner_user_id,
          data.full_name,
          data.gender,
          data.nin_encrypted,
          data.nin_last4,
          data.nin_hash,
          data.nin_verified,
          data.nin_verification_ref,
          data.phone,
          data.email,
          data.state,
          data.lga,
          data.address,
          data.marital_status,
          data.vehicle_type,
          data.vehicle_make,
          data.vehicle_model,
          data.vehicle_colour,
          data.year_of_manufacture,
          data.plate_number,
          data.plate_normalized,
          data.chassis_number,
          data.driving_route,
          data.ownership_status,
          data.status,
          data.fee_amount,
          data.status_note,
          data.accuracy_confirmed,
          data.ndpa_consent
        );
      return db.prepare('SELECT * FROM registrations WHERE id = ?').get(Number(info.lastInsertRowid));
    },

    async updateRegistration(id, patch) {
      const keys = Object.keys(patch);
      const setSql = [...keys.map((k) => `${k} = ?`), "updated_at = datetime('now')"].join(', ');
      const values = [...keys.map((k) => patch[k]), Number(id)];
      db.prepare(`UPDATE registrations SET ${setSql} WHERE id = ?`).run(...values);
      return db.prepare('SELECT * FROM registrations WHERE id = ?').get(Number(id));
    },

    async listRegistrationsByOwner(userId, email) {
      return db
        .prepare('SELECT * FROM registrations WHERE owner_user_id = ? OR lower(email) = lower(?) ORDER BY created_at DESC')
        .all(Number(userId), String(email || ''));
    },

    async listAdminRegistrations({ status, search }) {
      let sql = 'SELECT * FROM registrations WHERE 1=1';
      const params = [];
      if (status && status !== 'ALL') {
        sql += ' AND status = ?';
        params.push(status);
      }
      if (search) {
        sql += ` AND (
          lower(full_name) LIKE ? OR
          lower(plate_number) LIKE ? OR
          lower(driver_code) LIKE ? OR
          lower(reg_ref) LIKE ? OR
          lower(state) LIKE ?
        )`;
        const like = `%${search.toLowerCase()}%`;
        params.push(like, like, like, like, like);
      }
      sql += ' ORDER BY created_at DESC';
      return db.prepare(sql).all(...params);
    },

    // --- Documents & Local File Storage ---
    async listDocumentsByRegistration(regId) {
      return db
        .prepare('SELECT id, doc_type, original_name, mime_type, file_size, uploaded_at FROM documents WHERE registration_id = ? ORDER BY id DESC')
        .all(Number(regId));
    },

    async createDocument({ registration_id, doc_type, original_name, stored_name, mime_type, file_size }) {
      const info = db
        .prepare(
          'INSERT INTO documents (registration_id, doc_type, original_name, stored_name, mime_type, file_size) VALUES (?, ?, ?, ?, ?, ?)'
        )
        .run(registration_id, doc_type, original_name, stored_name, mime_type, file_size);
      return db
        .prepare('SELECT id, doc_type, original_name, mime_type, file_size, uploaded_at FROM documents WHERE id = ?')
        .get(Number(info.lastInsertRowid));
    },

    async findDocumentWithRegistration(docId) {
      return db
        .prepare(
          `SELECT d.*, r.owner_user_id, r.reg_ref
           FROM documents d
           JOIN registrations r ON r.id = d.registration_id
           WHERE d.id = ?`
        )
        .get(Number(docId)) || null;
    },

    async saveUploadedFile(file) {
      const ext = path.extname(file.originalname || '').toLowerCase();
      const safeExt = ['.pdf', '.png', '.jpg', '.jpeg', '.webp'].includes(ext) ? ext : '.bin';
      const storedName = `${crypto.randomUUID()}${safeExt}`;
      fs.writeFileSync(path.join(UPLOAD_DIR, storedName), file.buffer);
      return storedName;
    },

    async getUploadedFileBuffer(storedName) {
      const filePath = path.resolve(UPLOAD_DIR, path.basename(storedName));
      if (!fs.existsSync(filePath)) return null;
      return fs.readFileSync(filePath);
    },

    // --- Payments ---
    async listPaymentsByRegistration(regId) {
      return db
        .prepare('SELECT * FROM payments WHERE registration_id = ? ORDER BY created_at DESC')
        .all(Number(regId));
    },

    async findLatestPaymentByRegistration(regId) {
      return db
        .prepare('SELECT payment_ref, gateway, gateway_ref, method, amount, status, receipt_number, paid_at, purpose FROM payments WHERE registration_id = ? ORDER BY id DESC LIMIT 1')
        .get(Number(regId)) || null;
    },

    async findLatestPaidPaymentByRegistration(regId) {
      return db
        .prepare("SELECT * FROM payments WHERE registration_id = ? AND status = 'PAID' ORDER BY paid_at DESC LIMIT 1")
        .get(Number(regId)) || null;
    },

    async findPaymentByRef(paymentRef) {
      return db.prepare('SELECT * FROM payments WHERE payment_ref = ?').get(String(paymentRef).trim()) || null;
    },

    async findPaymentByRefOrReceipt(ref) {
      const u = String(ref).trim().toUpperCase();
      return db
        .prepare('SELECT * FROM payments WHERE upper(payment_ref) = ? OR upper(receipt_number) = ?')
        .get(u, u) || null;
    },

    async createPayment(data) {
      const info = db
        .prepare(
          `INSERT INTO payments (
            payment_ref, registration_id, user_id, purpose, gateway, gateway_ref,
            amount, fee_breakdown_json, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          data.payment_ref,
          data.registration_id,
          data.user_id,
          data.purpose,
          data.gateway,
          data.gateway_ref,
          data.amount,
          data.fee_breakdown_json,
          data.status
        );
      return db.prepare('SELECT * FROM payments WHERE id = ?').get(Number(info.lastInsertRowid));
    },

    async updatePayment(id, patch) {
      const keys = Object.keys(patch);
      const setSql = keys.map((k) => `${k} = ?`).join(', ');
      db.prepare(`UPDATE payments SET ${setSql} WHERE id = ?`).run(...keys.map((k) => patch[k]), Number(id));
      return db.prepare('SELECT * FROM payments WHERE id = ?').get(Number(id));
    },

    async listAdminPayments() {
      return db
        .prepare(
          `SELECT p.*, r.reg_ref, r.plate_number, r.full_name, r.driver_code
           FROM payments p
           JOIN registrations r ON r.id = p.registration_id
           ORDER BY p.created_at DESC`
        )
        .all();
    },

    // --- Overview Stats ---
    async getOverviewStats() {
      const counts = db
        .prepare(
          `SELECT
            COUNT(*) AS total,
            SUM(CASE WHEN status = 'ACTIVE' THEN 1 ELSE 0 END) AS active,
            SUM(CASE WHEN status = 'PAYMENT_CONFIRMED' THEN 1 ELSE 0 END) AS pendingApproval,
            SUM(CASE WHEN status = 'PENDING_PAYMENT' THEN 1 ELSE 0 END) AS pendingPayment,
            SUM(CASE WHEN status = 'EXPIRED' THEN 1 ELSE 0 END) AS expired,
            SUM(CASE WHEN status = 'SUSPENDED' THEN 1 ELSE 0 END) AS suspended
           FROM registrations`
        )
        .get();
      const revenue = db
        .prepare("SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*) AS count FROM payments WHERE status = 'PAID'")
        .get();
      const scans = db
        .prepare(
          "SELECT COUNT(*) AS count FROM audit_logs WHERE action IN ('OFFICER_VERIFICATION_SCAN', 'PUBLIC_VERIFICATION_LOOKUP', 'QR_VERIFICATION_SCAN', 'QR_TAMPER_DETECTED')"
        )
        .get();
      const usersCount = db.prepare('SELECT COUNT(*) AS count FROM users').get();

      return {
        totalRegistrations: counts.total || 0,
        activeRegistrations: counts.active || 0,
        pendingApproval: counts.pendingApproval || 0,
        pendingPayment: counts.pendingPayment || 0,
        expiredRegistrations: counts.expired || 0,
        suspendedRegistrations: counts.suspended || 0,
        totalRevenue: revenue.total || 0,
        paidTransactions: revenue.count || 0,
        totalVerifications: scans.count || 0,
        totalUsers: usersCount.count || 0,
      };
    },

    // --- Audit Logs & Notifications ---
    async createAuditLog({ actor_user_id, actor_name, actor_role, action, entity_type, entity_id, details_json, ip_address }) {
      db.prepare(
        `INSERT INTO audit_logs (actor_user_id, actor_name, actor_role, action, entity_type, entity_id, details_json, ip_address)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(actor_user_id, actor_name, actor_role, action, entity_type, entity_id, details_json, ip_address);
    },

    async listAuditLogs(limit = 150) {
      return db
        .prepare('SELECT * FROM audit_logs ORDER BY created_at DESC, id DESC LIMIT ?')
        .all(Number(limit));
    },

    async createNotification({ user_id, registration_id, channel, recipient, event_type, message, status }) {
      db.prepare(
        `INSERT INTO notifications (user_id, registration_id, channel, recipient, event_type, message, status)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(user_id, registration_id, channel, recipient, event_type, message, status);
    },

    async listNotificationsByUser(userId, limit = 20) {
      return db
        .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT ?')
        .all(Number(userId), Number(limit));
    },

    async listAdminNotifications(limit = 100) {
      return db
        .prepare(
          `SELECT n.*, r.plate_number, r.reg_ref
           FROM notifications n
           LEFT JOIN registrations r ON r.id = n.registration_id
           ORDER BY n.created_at DESC, n.id DESC LIMIT ?`
        )
        .all(Number(limit));
    },
  };
}
