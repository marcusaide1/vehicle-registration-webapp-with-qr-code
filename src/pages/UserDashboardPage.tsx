import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FilePlus2,
  QrCode,
  Printer,
  CreditCard,
  RefreshCw,
  Bell,
  Loader2,
  Lock,
  ReceiptText,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../lib/auth';
import { formatDate, formatDateTime, formatNaira } from '../lib/format';
import { StatusBadge } from '../components/StatusBadge';
import { QrCodeDisplay } from '../components/QrCodeDisplay';
import type { NotificationLog, Registration } from '../types';

export function UserDashboardPage() {
  const { user, loading: authLoading, openAuthModal } = useAuth();
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [notifications, setNotifications] = useState<NotificationLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    apiRequest<{ registrations: Registration[]; notifications: NotificationLog[] }>('/api/vehicles/mine')
      .then((d) => {
        setRegistrations(d.registrations);
        setNotifications(d.notifications);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load dashboard.'))
      .finally(() => setLoading(false));
  }, [user]);

  if (authLoading) {
    return (
      <div className="py-24 flex items-center justify-center gap-2 text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin text-[#0b4f3a]" /> Loading account…
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-5">
        <div className="w-14 h-14 rounded-2xl bg-[#0b4f3a]/10 text-[#0b4f3a] flex items-center justify-center mx-auto">
          <Lock className="w-7 h-7" />
        </div>
        <h1 className="text-2xl font-extrabold text-[#111d18]">Sign in to access your Dashboard</h1>
        <p className="text-sm text-slate-600">
          Manage your registered vehicles, download QR identification cards, renew expired registrations, and review
          SMS payment alerts.
        </p>
        <button
          type="button"
          onClick={openAuthModal}
          className="rounded-xl bg-[#0b4f3a] hover:bg-[#073628] text-white px-6 py-3 text-sm font-bold transition cursor-pointer"
        >
          Sign In to Dashboard
        </button>
      </div>
    );
  }

  const activeCount = registrations.filter((r) => r.status === 'ACTIVE').length;
  const actionCount = registrations.filter((r) => r.status === 'PENDING_PAYMENT' || r.status === 'EXPIRED').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#0b4f3a]">Owner Portal</p>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#111d18] mt-1">
            Welcome, {user.full_name}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Manage registered vehicles, download QR &amp; barcode cards, and track renewals.
          </p>
        </div>
        <Link
          to="/register"
          className="inline-flex items-center gap-2 rounded-xl bg-[#0b4f3a] hover:bg-[#073628] text-white px-5 py-3 text-sm font-bold transition"
        >
          <FilePlus2 className="w-4 h-4" /> Register Another Vehicle
        </Link>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-[#dfe5e0] p-5">
          <p className="text-xs font-semibold text-slate-500">Total Vehicles</p>
          <p className="text-3xl font-extrabold font-mono-id text-[#111d18] mt-1">{registrations.length}</p>
        </div>
        <div className="bg-white rounded-2xl border border-[#dfe5e0] p-5">
          <p className="text-xs font-semibold text-slate-500">Active &amp; Verified</p>
          <p className="text-3xl font-extrabold font-mono-id text-emerald-700 mt-1">{activeCount}</p>
        </div>
        <div className="bg-white rounded-2xl border border-[#dfe5e0] p-5">
          <p className="text-xs font-semibold text-slate-500">Action Needed (Pay / Renew)</p>
          <p className="text-3xl font-extrabold font-mono-id text-[#b47b1e] mt-1">{actionCount}</p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800 font-medium">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-12 flex items-center justify-center gap-2 text-slate-600">
          <Loader2 className="w-5 h-5 animate-spin text-[#0b4f3a]" /> Loading your records…
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Vehicles List */}
          <div className="lg:col-span-8 space-y-4">
            <h2 className="text-lg font-bold text-[#111d18]">My Registered Vehicles</h2>
            {registrations.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#dfe5e0] p-10 text-center space-y-3">
                <p className="text-sm text-slate-600">You have not registered any vehicles under this account yet.</p>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0b4f3a] text-white px-5 py-2.5 text-sm font-semibold"
                >
                  Register Your First Vehicle
                </Link>
              </div>
            ) : (
              registrations.map((reg) => (
                <div
                  key={reg.id}
                  className="bg-white rounded-2xl border border-[#dfe5e0] p-5 flex flex-col sm:flex-row gap-5 items-start sm:items-center justify-between shadow-xs"
                >
                  <div className="flex items-start gap-4 flex-1 min-w-0">
                    {reg.qr_payload ? (
                      <QrCodeDisplay value={reg.qr_payload} size={86} className="shrink-0 hidden sm:inline-flex" />
                    ) : (
                      <div className="w-[102px] h-[102px] rounded-xl bg-[#f5f7f5] border border-dashed border-[#cfd8d1] hidden sm:flex items-center justify-center text-slate-400 shrink-0">
                        <QrCode className="w-8 h-8" />
                      </div>
                    )}
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="plate-badge text-xs">
                          <span className="plate-badge-bar" />
                          <span>{reg.plate_number}</span>
                        </div>
                        <StatusBadge status={reg.status} size="sm" />
                      </div>
                      <h3 className="text-base font-bold text-[#111d18] truncate">
                        {reg.year_of_manufacture} {reg.vehicle_make} {reg.vehicle_model}
                      </h3>
                      <p className="text-xs text-slate-500 font-mono-id">
                        {reg.reg_ref} · Driver ID: <strong className="text-[#0b4f3a]">{reg.driver_code}</strong>
                      </p>
                      <p className="text-xs text-slate-600">
                        Fee: <strong>{formatNaira(reg.fee_amount)}</strong> · Valid until:{' '}
                        <strong>{formatDate(reg.expires_at)}</strong>
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap sm:flex-col gap-2 w-full sm:w-auto shrink-0">
                    {reg.status === 'PENDING_PAYMENT' && (
                      <Link
                        to={`/payment/${encodeURIComponent(reg.reg_ref)}`}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0b4f3a] hover:bg-[#073628] text-white px-4 py-2 text-xs font-bold"
                      >
                        <CreditCard className="w-3.5 h-3.5" /> Pay Now
                      </Link>
                    )}
                    {reg.status === 'EXPIRED' && (
                      <Link
                        to={`/payment/${encodeURIComponent(reg.reg_ref)}?purpose=RENEWAL`}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#b47b1e] hover:bg-[#9b6918] text-white px-4 py-2 text-xs font-bold"
                      >
                        <RefreshCw className="w-3.5 h-3.5" /> Renew Registration
                      </Link>
                    )}
                    {reg.qr_payload && (
                      <>
                        <Link
                          to={`/driver-id/${encodeURIComponent(reg.driver_code)}`}
                          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#0b4f3a] text-[#0b4f3a] hover:bg-emerald-50 px-3.5 py-1.5 text-xs font-bold"
                        >
                          <QrCode className="w-3.5 h-3.5" /> Driver ID
                        </Link>
                        <Link
                          to={`/print/${encodeURIComponent(reg.reg_ref)}`}
                          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#dfe5e0] hover:border-[#0b4f3a] text-slate-700 px-3.5 py-1.5 text-xs font-semibold"
                        >
                          <Printer className="w-3.5 h-3.5" /> Print Card
                        </Link>
                        {reg.latest_payment?.receipt_number && (
                          <Link
                            to={`/payment/confirm/${encodeURIComponent(reg.reg_ref)}`}
                            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#dfe5e0] hover:border-[#0b4f3a] text-slate-700 px-3.5 py-1.5 text-xs font-semibold"
                          >
                            <ReceiptText className="w-3.5 h-3.5" /> Receipt
                          </Link>
                        )}
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* SMS Notifications Sidebar */}
          <aside className="lg:col-span-4 space-y-4">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#0b4f3a]" />
              <h2 className="text-lg font-bold text-[#111d18]">SMS Alerts &amp; Notifications</h2>
            </div>
            <div className="bg-white rounded-2xl border border-[#dfe5e0] divide-y divide-[#edf1ee]">
              {notifications.length === 0 ? (
                <p className="p-5 text-xs text-slate-500">No SMS alerts dispatched yet.</p>
              ) : (
                notifications.map((n) => (
                  <div key={n.id} className="p-4 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#0b4f3a]">
                        {n.event_type.replace(/_/g, ' ')}
                      </span>
                      <span className="text-[10px] text-slate-400">{formatDateTime(n.created_at)}</span>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">{n.message}</p>
                    <p className="text-[10px] font-mono-id text-slate-400">To: {n.recipient}</p>
                  </div>
                ))
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
