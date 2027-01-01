import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Shield,
  Users,
  ReceiptText,
  History,
  Bell,
  Search,
  CheckCircle2,
  Ban,
  Eye,
  Download,
  Loader2,
  Lock,
  X,
  RefreshCw,
} from 'lucide-react';
import { apiRequest, downloadAuthenticatedFile } from '../lib/api';
import { useAuth } from '../lib/auth';
import { formatDate, formatDateTime, formatFileSize, formatNaira, roleLabel } from '../lib/format';
import { StatusBadge } from '../components/StatusBadge';
import type { AuditLog, NotificationLog, PaymentRecord, Registration, User, UserRole } from '../types';

type Tab = 'registrations' | 'payments' | 'users' | 'audit' | 'notifications';

interface OverviewStats {
  totalRegistrations: number;
  activeRegistrations: number;
  pendingApproval: number;
  pendingPayment: number;
  expiredRegistrations: number;
  suspendedRegistrations: number;
  totalRevenue: number;
  paidTransactions: number;
  totalVerifications: number;
  totalUsers: number;
}

export function AdminDashboardPage() {
  const { user, isPrivileged, isStaff, isAdmin, openAuthModal } = useAuth();
  const [tab, setTab] = useState<Tab>('registrations');
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [notifications, setNotifications] = useState<NotificationLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showCreateUser, setShowCreateUser] = useState(false);
  const [newUser, setNewUser] = useState({
    fullName: '',
    email: '',
    phone: '',
    department: '',
    role: 'registration_officer' as UserRole,
    password: '',
  });
  const [createUserMsg, setCreateUserMsg] = useState('');

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Registration | null>(null);
  const [statusNote, setStatusNote] = useState('');
  const [revealedNin, setRevealedNin] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const loadData = useCallback(async () => {
    if (!isPrivileged) return;
    setLoading(true);
    setError('');
    try {
      const [ov, regs] = await Promise.all([
        apiRequest<{ stats: OverviewStats }>('/api/admin/overview'),
        apiRequest<{ registrations: Registration[] }>(
          `/api/admin/registrations?status=${encodeURIComponent(statusFilter)}&search=${encodeURIComponent(search)}`
        ),
      ]);
      setStats(ov.stats);
      setRegistrations(regs.registrations);

      if (tab === 'payments' && isStaff) {
        const p = await apiRequest<{ payments: PaymentRecord[] }>('/api/admin/payments');
        setPayments(p.payments);
      } else if (tab === 'users' && isAdmin) {
        const u = await apiRequest<{ users: User[] }>('/api/admin/users');
        setUsers(u.users);
      } else if (tab === 'audit' && isStaff) {
        const a = await apiRequest<{ logs: AuditLog[] }>('/api/admin/audit-logs');
        setAuditLogs(a.logs);
      } else if (tab === 'notifications' && isStaff) {
        const n = await apiRequest<{ notifications: NotificationLog[] }>('/api/admin/notifications');
        setNotifications(n.notifications);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load portal data.');
    } finally {
      setLoading(false);
    }
  }, [isPrivileged, isStaff, isAdmin, statusFilter, search, tab]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleStatusChange = async (regRef: string, nextStatus: string) => {
    setActionBusy(true);
    setError('');
    try {
      const res = await apiRequest<{ registration: Registration }>(
        `/api/admin/registrations/${encodeURIComponent(regRef)}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status: nextStatus, note: statusNote || undefined }),
        }
      );
      setSelected(res.registration);
      setStatusNote('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleRevealNin = async (regRef: string) => {
    setActionBusy(true);
    try {
      const res = await apiRequest<{ nin: string }>(
        `/api/admin/registrations/${encodeURIComponent(regRef)}/reveal-nin`,
        {
          method: 'POST',
          body: JSON.stringify({ reason: 'Authorized officer review in Admin Portal' }),
        }
      );
      setRevealedNin(res.nin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reveal NIN.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleRoleChange = async (userId: number, role: UserRole) => {
    try {
      await apiRequest(`/api/admin/users/${userId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Role update failed.');
    }
  };

  const handleToggleUserActive = async (target: User) => {
    try {
      await apiRequest(`/api/admin/users/${target.id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !Boolean(target.is_active) }),
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Account status update failed.');
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setCreateUserMsg('');
    setActionBusy(true);
    try {
      const res = await apiRequest<{ user: User }>('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify(newUser),
      });
      setCreateUserMsg(`Provisioned ${roleLabel(res.user.role)} account for ${res.user.email}.`);
      setNewUser({
        fullName: '',
        email: '',
        phone: '',
        department: '',
        role: 'registration_officer',
        password: '',
      });
      setShowCreateUser(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create account.');
    } finally {
      setActionBusy(false);
    }
  };

  if (!user || !isPrivileged) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-5">
        <div className="w-14 h-14 rounded-2xl bg-[#0b4f3a]/10 text-[#0b4f3a] flex items-center justify-center mx-auto">
          <Lock className="w-7 h-7" />
        </div>
        <h1 className="text-2xl font-extrabold text-[#111d18]">Authorized Personnel Only</h1>
        <p className="text-sm text-slate-600">
          The Admin &amp; Officer Portal requires a System Admin, Registration Officer, or Enforcement Officer account.
        </p>
        <button
          type="button"
          onClick={openAuthModal}
          className="rounded-xl bg-[#0b4f3a] hover:bg-[#073628] text-white px-6 py-3 text-sm font-bold transition cursor-pointer"
        >
          Sign In with Officer / Admin Role
        </button>
      </div>
    );
  }

  const tabs: { id: Tab; label: string; Icon: typeof Shield; show: boolean }[] = [
    { id: 'registrations', label: 'Registrations', Icon: Shield, show: true },
    { id: 'payments', label: 'Payments', Icon: ReceiptText, show: isStaff },
    { id: 'users', label: 'Users & Roles', Icon: Users, show: isAdmin },
    { id: 'audit', label: 'Audit Trail', Icon: History, show: isStaff },
    { id: 'notifications', label: 'SMS Outbox', Icon: Bell, show: isStaff },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#0b4f3a]">
            {roleLabel(user.role)} · Governance Portal
          </p>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#111d18] mt-1">
            Administration &amp; Verification Dashboard
          </h1>
        </div>
        <button
          type="button"
          onClick={loadData}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#dfe5e0] bg-white hover:border-[#0b4f3a] px-3.5 py-2 text-xs font-bold text-slate-700 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {/* KPI Cards */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
          {[
            ['Total Vehicles', stats.totalRegistrations, 'text-[#111d18]'],
            ['Active & Verified', stats.activeRegistrations, 'text-emerald-700'],
            ['Awaiting Approval', stats.pendingApproval, 'text-sky-700'],
            ['Expired / Suspended', stats.expiredRegistrations + stats.suspendedRegistrations, 'text-rose-700'],
            ['Total Revenue', formatNaira(stats.totalRevenue), 'text-[#0b4f3a]'],
            ['QR Verifications', stats.totalVerifications, 'text-[#b47b1e]'],
          ].map(([label, val, color]) => (
            <div key={String(label)} className="bg-white rounded-2xl border border-[#dfe5e0] p-4">
              <p className="text-[11px] font-semibold text-slate-500">{label}</p>
              <p className={`text-xl font-extrabold font-mono-id mt-1 truncate ${color}`}>{val}</p>
            </div>
          ))}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#dfe5e0] pb-2">
        {tabs
          .filter((t) => t.show)
          .map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition cursor-pointer ${
                tab === id
                  ? 'bg-[#0b4f3a] text-white shadow-xs'
                  : 'bg-white border border-[#dfe5e0] text-slate-600 hover:text-[#0b4f3a]'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-medium text-rose-800">
          {error}
        </div>
      )}

      {/* Tab: Registrations */}
      {tab === 'registrations' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by owner name, plate, Driver ID, reference, or state…"
                className="w-full rounded-xl border border-[#d0d8d2] bg-white pl-10 pr-4 py-2.5 text-sm focus:border-[#0b4f3a] focus:outline-none"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-[#d0d8d2] bg-white px-4 py-2.5 text-sm font-semibold text-slate-700"
            >
              <option value="ALL">All Statuses</option>
              <option value="PAYMENT_CONFIRMED">Pending Approval</option>
              <option value="ACTIVE">Active</option>
              <option value="PENDING_PAYMENT">Pending Payment</option>
              <option value="EXPIRED">Expired</option>
              <option value="SUSPENDED">Suspended</option>
            </select>
          </div>

          <div className="bg-white rounded-2xl border border-[#dfe5e0] overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#f5f7f5] text-xs uppercase tracking-wider text-slate-500 border-b border-[#dfe5e0]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Plate / Driver ID</th>
                  <th className="px-4 py-3 font-semibold">Owner / State</th>
                  <th className="px-4 py-3 font-semibold">Vehicle</th>
                  <th className="px-4 py-3 font-semibold">Fee</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf1ee]">
                {loading && registrations.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-500">
                      <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-[#0b4f3a]" /> Loading…
                    </td>
                  </tr>
                ) : registrations.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500 text-sm">
                      No matching vehicle registrations found.
                    </td>
                  </tr>
                ) : (
                  registrations.map((reg) => (
                    <tr key={reg.id} className="hover:bg-[#fafbfa]">
                      <td className="px-4 py-3">
                        <p className="font-mono-id font-bold text-[#0b4f3a]">{reg.plate_number}</p>
                        <p className="font-mono-id text-[11px] text-slate-500">{reg.driver_code}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#111d18]">{reg.full_name}</p>
                        <p className="text-xs text-slate-500">{reg.lga}, {reg.state}</p>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <p className="font-semibold text-[#111d18]">
                          {reg.year_of_manufacture} {reg.vehicle_make} {reg.vehicle_model}
                        </p>
                        <p className="text-slate-500">{reg.vehicle_type} · {reg.ownership_status}</p>
                      </td>
                      <td className="px-4 py-3 font-mono-id text-xs font-semibold">
                        {formatNaira(reg.fee_amount)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={reg.status} size="sm" />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => { setSelected(reg); setRevealedNin(null); setStatusNote(''); }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#dfe5e0] hover:border-[#0b4f3a] hover:text-[#0b4f3a] px-3 py-1.5 text-xs font-bold cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" /> Inspect
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: Payments */}
      {tab === 'payments' && isStaff && (
        <div className="bg-white rounded-2xl border border-[#dfe5e0] overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#f5f7f5] text-xs uppercase tracking-wider text-slate-500 border-b border-[#dfe5e0]">
              <tr>
                <th className="px-4 py-3 font-semibold">Receipt / Ref</th>
                <th className="px-4 py-3 font-semibold">Plate / Owner</th>
                <th className="px-4 py-3 font-semibold">Purpose</th>
                <th className="px-4 py-3 font-semibold">Gateway</th>
                <th className="px-4 py-3 font-semibold">Amount</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Paid At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edf1ee]">
              {payments.map((p) => (
                <tr key={p.payment_ref} className="hover:bg-[#fafbfa]">
                  <td className="px-4 py-3 font-mono-id text-xs">
                    <p className="font-bold text-[#0b4f3a]">{p.receipt_number || '—'}</p>
                    <p className="text-slate-500">{p.payment_ref}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <p className="font-mono-id font-bold">{p.plate_number}</p>
                    <p className="text-slate-600">{p.full_name}</p>
                  </td>
                  <td className="px-4 py-3 text-xs font-medium">{p.purpose}</td>
                  <td className="px-4 py-3 text-xs uppercase font-semibold">{p.gateway} · {p.method || '—'}</td>
                  <td className="px-4 py-3 font-mono-id text-xs font-bold">{formatNaira(p.amount)}</td>
                  <td className="px-4 py-3"><StatusBadge status={p.status} size="sm" /></td>
                  <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(p.paid_at || p.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab: Users */}
      {tab === 'users' && isAdmin && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#111d18]">Account Provisioning &amp; RBAC</h2>
              <p className="text-xs text-slate-500">
                Only authorised System Administrators can create or modify officer and administrator accounts.
              </p>
            </div>
            <button
              type="button"
              onClick={() => { setShowCreateUser((v) => !v); setCreateUserMsg(''); setError(''); }}
              className="rounded-xl bg-[#0b4f3a] hover:bg-[#073628] text-white px-4 py-2 text-xs font-bold transition cursor-pointer"
            >
              {showCreateUser ? 'Close Form' : '+ Provision Staff / Officer Account'}
            </button>
          </div>

          {createUserMsg && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-semibold text-emerald-800">
              {createUserMsg}
            </div>
          )}

          {showCreateUser && (
            <form
              onSubmit={handleCreateUser}
              className="bg-white rounded-2xl border border-[#dfe5e0] p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
                <input
                  required
                  value={newUser.fullName}
                  onChange={(e) => setNewUser((p) => ({ ...p, fullName: e.target.value }))}
                  placeholder="Officer / Admin Name"
                  className="w-full rounded-lg border border-[#d0d8d2] px-3 py-2 text-sm focus:border-[#0b4f3a] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Official Email *</label>
                <input
                  required
                  type="email"
                  value={newUser.email}
                  onChange={(e) => setNewUser((p) => ({ ...p, email: e.target.value }))}
                  placeholder="name@vreg.gov.ng"
                  className="w-full rounded-lg border border-[#d0d8d2] px-3 py-2 text-sm focus:border-[#0b4f3a] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number *</label>
                <input
                  required
                  type="tel"
                  value={newUser.phone}
                  onChange={(e) => setNewUser((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="08030001000"
                  className="w-full rounded-lg border border-[#d0d8d2] px-3 py-2 text-sm focus:border-[#0b4f3a] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Role *</label>
                <select
                  value={newUser.role}
                  onChange={(e) => setNewUser((p) => ({ ...p, role: e.target.value as UserRole }))}
                  className="w-full rounded-lg border border-[#d0d8d2] bg-white px-3 py-2 text-sm font-semibold focus:border-[#0b4f3a] focus:outline-none"
                >
                  <option value="registration_officer">Registration Officer</option>
                  <option value="enforcement_officer">Enforcement Officer</option>
                  <option value="admin">System Admin</option>
                  <option value="owner">Vehicle Owner</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Department / Unit</label>
                <input
                  value={newUser.department}
                  onChange={(e) => setNewUser((p) => ({ ...p, department: e.target.value }))}
                  placeholder="e.g. Licensing Unit"
                  className="w-full rounded-lg border border-[#d0d8d2] px-3 py-2 text-sm focus:border-[#0b4f3a] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Temporary Password * (min 8 chars)</label>
                <input
                  required
                  minLength={8}
                  type="password"
                  value={newUser.password}
                  onChange={(e) => setNewUser((p) => ({ ...p, password: e.target.value }))}
                  placeholder="Strong temporary password"
                  className="w-full rounded-lg border border-[#d0d8d2] px-3 py-2 text-sm focus:border-[#0b4f3a] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateUser(false)}
                  className="rounded-lg border border-[#dfe5e0] px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionBusy}
                  className="rounded-lg bg-[#0b4f3a] hover:bg-[#073628] text-white px-5 py-2 text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  Create Authorised Account
                </button>
              </div>
            </form>
          )}

          <div className="bg-white rounded-2xl border border-[#dfe5e0] overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#f5f7f5] text-xs uppercase tracking-wider text-slate-500 border-b border-[#dfe5e0]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Name</th>
                  <th className="px-4 py-3 font-semibold">Email / Phone</th>
                  <th className="px-4 py-3 font-semibold">Department</th>
                  <th className="px-4 py-3 font-semibold">Role</th>
                  <th className="px-4 py-3 font-semibold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf1ee]">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3 font-semibold text-[#111d18]">{u.full_name}</td>
                    <td className="px-4 py-3 text-xs">
                      <p>{u.email}</p>
                      <p className="font-mono-id text-slate-500">{u.phone}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{u.department || 'External Owner'}</td>
                    <td className="px-4 py-3">
                      <select
                        value={u.role}
                        disabled={u.id === user.id}
                        onChange={(e) => handleRoleChange(u.id, e.target.value as UserRole)}
                        className="rounded-lg border border-[#d0d8d2] bg-white px-2.5 py-1.5 text-xs font-semibold disabled:opacity-60"
                      >
                        <option value="owner">Vehicle Owner</option>
                        <option value="enforcement_officer">Enforcement Officer</option>
                        <option value="registration_officer">Registration Officer</option>
                        <option value="admin">System Admin</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        disabled={u.id === user.id}
                        onClick={() => handleToggleUserActive(u)}
                        className={`rounded-full border px-3 py-1 text-[11px] font-bold cursor-pointer disabled:opacity-50 ${
                          u.is_active
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200'
                            : 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-emerald-50 hover:text-emerald-800'
                        }`}
                      >
                        {u.is_active ? 'Active' : 'Disabled'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: Audit Trail */}
      {tab === 'audit' && (
        <div className="bg-white rounded-2xl border border-[#dfe5e0] overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#f5f7f5] text-xs uppercase tracking-wider text-slate-500 border-b border-[#dfe5e0]">
              <tr>
                <th className="px-4 py-3 font-semibold">Timestamp</th>
                <th className="px-4 py-3 font-semibold">Actor</th>
                <th className="px-4 py-3 font-semibold">Action</th>
                <th className="px-4 py-3 font-semibold">Entity</th>
                <th className="px-4 py-3 font-semibold">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edf1ee] text-xs">
              {auditLogs.map((l) => (
                <tr key={l.id} className="hover:bg-[#fafbfa]">
                  <td className="px-4 py-3 font-mono-id text-slate-500 whitespace-nowrap">
                    {formatDateTime(l.created_at)}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#111d18]">{l.actor_name}</p>
                    <p className="text-[10px] uppercase text-slate-500">{l.actor_role}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-mono-id font-bold text-[#0b4f3a]">{l.action}</span>
                  </td>
                  <td className="px-4 py-3 font-mono-id">{l.entity_id || '—'}</td>
                  <td className="px-4 py-3 text-slate-600 max-w-xs truncate">
                    {JSON.stringify(l.details)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab: SMS Outbox */}
      {tab === 'notifications' && (
        <div className="bg-white rounded-2xl border border-[#dfe5e0] divide-y divide-[#edf1ee]">
          {notifications.map((n) => (
            <div key={n.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-50 text-[#0b4f3a] border border-emerald-200">
                    {n.event_type}
                  </span>
                  <span className="font-mono-id text-xs font-semibold text-slate-700">{n.recipient}</span>
                  {n.plate_number && (
                    <span className="font-mono-id text-xs text-slate-500">({n.plate_number})</span>
                  )}
                </div>
                <p className="text-xs text-slate-700">{n.message}</p>
              </div>
              <div className="text-right shrink-0">
                <span className="text-[10px] font-mono-id font-semibold text-slate-500 block">{n.status}</span>
                <span className="text-[10px] text-slate-400">{formatDateTime(n.created_at)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Record Inspection & Approval Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-[#dfe5e0] w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="bg-[#0b4f3a] text-white px-6 py-4 flex items-center justify-between sticky top-0">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-emerald-200 font-bold">
                  Registration Record Review
                </p>
                <h2 className="text-lg font-extrabold font-mono-id">
                  {selected.plate_number} · {selected.reg_ref}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="text-white/80 hover:text-white p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <StatusBadge status={selected.status} size="lg" />
                <div className="flex gap-2">
                  <Link
                    to={`/driver-id/${encodeURIComponent(selected.driver_code)}`}
                    className="rounded-lg border border-[#dfe5e0] px-3 py-1.5 text-xs font-bold text-[#0b4f3a] hover:bg-emerald-50"
                  >
                    Open ID Card
                  </Link>
                  <Link
                    to={`/print/${encodeURIComponent(selected.reg_ref)}`}
                    className="rounded-lg border border-[#dfe5e0] px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    Print View
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl bg-[#f5f7f5] p-4 border border-[#e6ebe7] text-xs">
                <div><span className="text-slate-500">Full Name:</span> <strong className="block text-[#111d18]">{selected.full_name}</strong></div>
                <div><span className="text-slate-500">Driver ID:</span> <strong className="block font-mono-id text-[#0b4f3a]">{selected.driver_code}</strong></div>
                <div><span className="text-slate-500">Phone:</span> <strong className="block font-mono-id">{selected.phone}</strong></div>
                <div><span className="text-slate-500">Gender / Marital:</span> <strong className="block">{selected.gender} · {selected.marital_status}</strong></div>
                <div className="sm:col-span-2"><span className="text-slate-500">Residential Address:</span> <strong className="block">{selected.address} ({selected.lga}, {selected.state})</strong></div>
                <div><span className="text-slate-500">Vehicle:</span> <strong className="block">{selected.year_of_manufacture} {selected.vehicle_make} {selected.vehicle_model} ({selected.vehicle_colour})</strong></div>
                <div><span className="text-slate-500">Chassis / VIN:</span> <strong className="block font-mono-id">{selected.chassis_number}</strong></div>
                <div className="sm:col-span-2"><span className="text-slate-500">Route:</span> <strong className="block">{selected.driving_route}</strong></div>
                <div><span className="text-slate-500">Issued / Expires:</span> <strong className="block font-mono-id">{formatDate(selected.issued_at)} → {formatDate(selected.expires_at)}</strong></div>
                <div>
                  <span className="text-slate-500">NIN (AES-256 Encrypted):</span>
                  <div className="flex items-center gap-2 mt-0.5">
                    <strong className="font-mono-id text-[#111d18]">
                      {revealedNin || selected.nin_masked}
                    </strong>
                    {isStaff && !revealedNin && (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => handleRevealNin(selected.reg_ref)}
                        className="text-[10px] font-bold text-[#0b4f3a] underline cursor-pointer"
                      >
                        Reveal (Audited)
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Supporting Documents */}
              {selected.documents && selected.documents.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Uploaded Documents
                  </p>
                  <div className="divide-y divide-[#edf1ee] rounded-xl border border-[#dfe5e0]">
                    {selected.documents.map((d) => (
                      <div key={d.id} className="px-4 py-2.5 flex items-center justify-between text-xs gap-3">
                        <div>
                          <span className="font-bold text-[#111d18]">{d.doc_type}</span>
                          <span className="text-slate-500 ml-2">{d.original_name} ({formatFileSize(d.file_size)})</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => downloadAuthenticatedFile(`/api/vehicles/documents/${d.id}/download`, d.original_name)}
                          className="inline-flex items-center gap-1 font-bold text-[#0b4f3a] hover:underline cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" /> Download
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Approval / Enforcement Actions */}
              {isStaff && (
                <div className="pt-4 border-t border-[#dfe5e0] space-y-3">
                  <label className="block text-xs font-bold text-slate-700">
                    Status Update Note (sent via SMS &amp; logged in Audit Trail)
                  </label>
                  <input
                    value={statusNote}
                    onChange={(e) => setStatusNote(e.target.value)}
                    placeholder="e.g. Documents verified / Missing roadworthiness certificate"
                    className="w-full rounded-lg border border-[#d0d8d2] px-3.5 py-2 text-sm focus:border-[#0b4f3a] focus:outline-none"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => handleStatusChange(selected.reg_ref, 'ACTIVE')}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 text-xs font-bold cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve / Activate
                    </button>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => handleStatusChange(selected.reg_ref, 'SUSPENDED')}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white px-4 py-2 text-xs font-bold cursor-pointer"
                    >
                      <Ban className="w-3.5 h-3.5" /> Suspend
                    </button>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => handleStatusChange(selected.reg_ref, 'EXPIRED')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-orange-300 bg-orange-50 text-orange-800 px-4 py-2 text-xs font-bold cursor-pointer"
                    >
                      Mark Expired
                    </button>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => handleStatusChange(selected.reg_ref, 'REJECTED')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 text-red-800 px-4 py-2 text-xs font-bold cursor-pointer"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
