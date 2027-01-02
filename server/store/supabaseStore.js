import path from 'node:path';
import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_SERVICE_ROLE_KEY, SUPABASE_STORAGE_BUCKET, SUPABASE_URL } from '../config.js';

function assertNoError(error, context) {
  if (error) {
    throw new Error(`[Supabase ${context}] ${error.message}`);
  }
}

export function createSupabaseStore() {
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return {
    engine: 'supabase',
    client: supabase,

    // --- Users ---
    async findUserById(id) {
      const { data, error } = await supabase
        .from('users')
        .select('id, full_name, email, phone, role, department, is_active, created_at')
        .eq('id', Number(id))
        .maybeSingle();
      assertNoError(error, 'findUserById');
      return data || null;
    },

    async findUserByEmail(email) {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .ilike('email', String(email).trim())
        .maybeSingle();
      assertNoError(error, 'findUserByEmail');
      return data || null;
    },

    async createUser({ full_name, email, phone, password_hash, role = 'owner', department = null }) {
      const { data, error } = await supabase
        .from('users')
        .insert({ full_name, email, phone, password_hash, role, department })
        .select('id, full_name, email, phone, role, department, is_active, created_at')
        .single();
      assertNoError(error, 'createUser');
      return data;
    },

    async listUsers() {
      const { data, error } = await supabase
        .from('users')
        .select('id, full_name, email, phone, role, department, is_active, created_at')
        .order('created_at', { ascending: false });
      assertNoError(error, 'listUsers');
      return data || [];
    },

    async updateUser(id, patch) {
      const { data, error } = await supabase
        .from('users')
        .update(patch)
        .eq('id', Number(id))
        .select('id, full_name, email, phone, role, department, is_active, created_at')
        .single();
      assertNoError(error, 'updateUser');
      return data;
    },

    async findUserByPasswordResetToken(tokenHash) {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('reset_token_hash', String(tokenHash))
        .maybeSingle();
      assertNoError(error, 'findUserByPasswordResetToken');
      if (!data || !data.is_active || !data.reset_token_expires) return null;
      if (new Date(data.reset_token_expires).getTime() <= Date.now()) return null;
      return data;
    },

    // --- Registrations ---
    async findRegistrationById(id) {
      const { data, error } = await supabase
        .from('registrations')
        .select('*')
        .eq('id', Number(id))
        .maybeSingle();
      assertNoError(error, 'findRegistrationById');
      return data || null;
    },

    async findRegistrationByRef(ref) {
      const { data, error } = await supabase
        .from('registrations')
        .select('*')
        .ilike('reg_ref', String(ref).trim())
        .maybeSingle();
      assertNoError(error, 'findRegistrationByRef');
      return data || null;
    },

    async findRegistrationByPlateNormalized(plateNormalized) {
      const { data, error } = await supabase
        .from('registrations')
        .select('id, reg_ref, plate_number')
        .eq('plate_normalized', plateNormalized)
        .maybeSingle();
      assertNoError(error, 'findRegistrationByPlateNormalized');
      return data || null;
    },

    async findRegistrationByIdentifier(upperId, plateNorm) {
      const { data, error } = await supabase
        .from('registrations')
        .select('*')
        .or(`reg_ref.ilike.${upperId},driver_code.ilike.${upperId},plate_normalized.eq.${plateNorm}`)
        .limit(1)
        .maybeSingle();
      assertNoError(error, 'findRegistrationByIdentifier');
      return data || null;
    },

    async findRegistrationByRefAndDriverCode(regRef, driverCode) {
      const { data, error } = await supabase
        .from('registrations')
        .select('*')
        .ilike('reg_ref', String(regRef).trim())
        .ilike('driver_code', String(driverCode).trim())
        .maybeSingle();
      assertNoError(error, 'findRegistrationByRefAndDriverCode');
      return data || null;
    },

    async createRegistration(payload) {
      const { data, error } = await supabase
        .from('registrations')
        .insert(payload)
        .select('*')
        .single();
      assertNoError(error, 'createRegistration');
      return data;
    },

    async updateRegistration(id, patch) {
      const { data, error } = await supabase
        .from('registrations')
        .update({ ...patch, updated_at: new Date().toISOString() })
        .eq('id', Number(id))
        .select('*')
        .single();
      assertNoError(error, 'updateRegistration');
      return data;
    },

    async listRegistrationsByOwner(userId, email) {
      const filter = email
        ? `owner_user_id.eq.${Number(userId)},email.ilike.${email}`
        : `owner_user_id.eq.${Number(userId)}`;
      const { data, error } = await supabase
        .from('registrations')
        .select('*')
        .or(filter)
        .order('created_at', { ascending: false });
      assertNoError(error, 'listRegistrationsByOwner');
      return data || [];
    },

    async listAdminRegistrations({ status, search }) {
      let query = supabase.from('registrations').select('*');
      if (status && status !== 'ALL') {
        query = query.eq('status', status);
      }
      if (search) {
        const s = search.trim();
        query = query.or(
          `full_name.ilike.%${s}%,plate_number.ilike.%${s}%,driver_code.ilike.%${s}%,reg_ref.ilike.%${s}%,state.ilike.%${s}%`
        );
      }
      const { data, error } = await query.order('created_at', { ascending: false });
      assertNoError(error, 'listAdminRegistrations');
      return data || [];
    },

    // --- Documents & Supabase Storage ---
    async listDocumentsByRegistration(regId) {
      const { data, error } = await supabase
        .from('documents')
        .select('id, doc_type, original_name, mime_type, file_size, uploaded_at')
        .eq('registration_id', Number(regId))
        .order('id', { ascending: false });
      assertNoError(error, 'listDocumentsByRegistration');
      return data || [];
    },

    async createDocument(payload) {
      const { data, error } = await supabase
        .from('documents')
        .insert(payload)
        .select('id, doc_type, original_name, mime_type, file_size, uploaded_at')
        .single();
      assertNoError(error, 'createDocument');
      return data;
    },

    async findDocumentWithRegistration(docId) {
      const { data, error } = await supabase
        .from('documents')
        .select('*, registrations(owner_user_id, reg_ref)')
        .eq('id', Number(docId))
        .maybeSingle();
      assertNoError(error, 'findDocumentWithRegistration');
      if (!data) return null;
      return {
        ...data,
        owner_user_id: data.registrations?.owner_user_id ?? null,
        reg_ref: data.registrations?.reg_ref ?? null,
      };
    },

    async saveUploadedFile(file, regRef = 'misc') {
      const ext = path.extname(file.originalname || '').toLowerCase();
      const safeExt = ['.pdf', '.png', '.jpg', '.jpeg', '.webp'].includes(ext) ? ext : '.bin';
      const storedName = `${regRef}/${crypto.randomUUID()}${safeExt}`;
      const { error } = await supabase.storage
        .from(SUPABASE_STORAGE_BUCKET)
        .upload(storedName, file.buffer, {
          contentType: file.mimetype,
          upsert: false,
        });
      assertNoError(error, 'storage.upload');
      return storedName;
    },

    async getUploadedFileBuffer(storedName) {
      const { data, error } = await supabase.storage
        .from(SUPABASE_STORAGE_BUCKET)
        .download(storedName);
      if (error || !data) return null;
      return Buffer.from(await data.arrayBuffer());
    },

    // --- Payments ---
    async listPaymentsByRegistration(regId) {
      const { data, error } = await supabase
        .from('payments')
        .select('*')
        .eq('registration_id', Number(regId))
        .order('created_at', { ascending: false });
      assertNoError(error, 'listPaymentsByRegistration');
      return data || [];
    },

    async findLatestPaymentByRegistration(regId) {
      const { data, error } = await supabase
        .from('payments')
        .select('payment_ref, gateway, gateway_ref, method, amount, status, receipt_number, paid_at, purpose')
        .eq('registration_id', Number(regId))
        .order('id', { ascending: false })
        .limit(1)
        .maybeSingle();
      assertNoError(error, 'findLatestPaymentByRegistration');
      return data || null;
    },

    async findLatestPaidPaymentByRegistration(regId) {
      const { data, error } = await supabase
        .from('payments')
        .select('*')
        .eq('registration_id', Number(regId))
        .eq('status', 'PAID')
        .order('paid_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      assertNoError(error, 'findLatestPaidPaymentByRegistration');
      return data || null;
    },

    async findPaymentByRef(paymentRef) {
      const { data, error } = await supabase
        .from('payments')
        .select('*')
        .eq('payment_ref', String(paymentRef).trim())
        .maybeSingle();
      assertNoError(error, 'findPaymentByRef');
      return data || null;
    },

    async findPaymentByRefOrReceipt(ref) {
      const u = String(ref).trim();
      const { data, error } = await supabase
        .from('payments')
        .select('*')
        .or(`payment_ref.ilike.${u},receipt_number.ilike.${u}`)
        .limit(1)
        .maybeSingle();
      assertNoError(error, 'findPaymentByRefOrReceipt');
      return data || null;
    },

    async createPayment(payload) {
      const { data, error } = await supabase
        .from('payments')
        .insert(payload)
        .select('*')
        .single();
      assertNoError(error, 'createPayment');
      return data;
    },

    async updatePayment(id, patch) {
      const { data, error } = await supabase
        .from('payments')
        .update(patch)
        .eq('id', Number(id))
        .select('*')
        .single();
      assertNoError(error, 'updatePayment');
      return data;
    },

    async listAdminPayments() {
      const { data, error } = await supabase
        .from('payments')
        .select('*, registrations(reg_ref, plate_number, full_name, driver_code)')
        .order('created_at', { ascending: false });
      assertNoError(error, 'listAdminPayments');
      return (data || []).map((p) => ({
        ...p,
        reg_ref: p.registrations?.reg_ref,
        plate_number: p.registrations?.plate_number,
        full_name: p.registrations?.full_name,
        driver_code: p.registrations?.driver_code,
      }));
    },

    // --- Overview Stats ---
    async getOverviewStats() {
      const [regsRes, paysRes, scansRes, usersRes] = await Promise.all([
        supabase.from('registrations').select('status'),
        supabase.from('payments').select('amount').eq('status', 'PAID'),
        supabase
          .from('audit_logs')
          .select('id', { count: 'exact', head: true })
          .in('action', ['OFFICER_VERIFICATION_SCAN', 'PUBLIC_VERIFICATION_LOOKUP', 'QR_VERIFICATION_SCAN', 'QR_TAMPER_DETECTED']),
        supabase.from('users').select('id', { count: 'exact', head: true }),
      ]);

      const regs = regsRes.data || [];
      const pays = paysRes.data || [];
      const countStatus = (s) => regs.filter((r) => r.status === s).length;

      return {
        totalRegistrations: regs.length,
        activeRegistrations: countStatus('ACTIVE'),
        pendingApproval: countStatus('PAYMENT_CONFIRMED'),
        pendingPayment: countStatus('PENDING_PAYMENT'),
        expiredRegistrations: countStatus('EXPIRED'),
        suspendedRegistrations: countStatus('SUSPENDED'),
        totalRevenue: pays.reduce((sum, p) => sum + Number(p.amount || 0), 0),
        paidTransactions: pays.length,
        totalVerifications: scansRes.count || 0,
        totalUsers: usersRes.count || 0,
      };
    },

    // --- Audit Logs & Notifications ---
    async createAuditLog(entry) {
      const { error } = await supabase.from('audit_logs').insert(entry);
      if (error) console.error('[Supabase audit_logs]', error.message);
    },

    async listAuditLogs(limit = 150) {
      const { data, error } = await supabase
        .from('audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(Number(limit));
      assertNoError(error, 'listAuditLogs');
      return data || [];
    },

    async createNotification(entry) {
      const { error } = await supabase.from('notifications').insert(entry);
      if (error) console.error('[Supabase notifications]', error.message);
    },

    async listNotificationsByUser(userId, limit = 20) {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', Number(userId))
        .order('created_at', { ascending: false })
        .limit(Number(limit));
      assertNoError(error, 'listNotificationsByUser');
      return data || [];
    },

    async listAdminNotifications(limit = 100) {
      const { data, error } = await supabase
        .from('notifications')
        .select('*, registrations(plate_number, reg_ref)')
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(Number(limit));
      assertNoError(error, 'listAdminNotifications');
      return (data || []).map((n) => ({
        ...n,
        plate_number: n.registrations?.plate_number,
        reg_ref: n.registrations?.reg_ref,
      }));
    },
  };
}
