import { ShieldCheck, Car, MapPin, Calendar, UserCheck } from 'lucide-react';
import type { Registration } from '../types';
import { QrCodeDisplay } from './QrCodeDisplay';
import { BarcodeDisplay } from './BarcodeDisplay';
import { StatusBadge } from './StatusBadge';
import { formatDate } from '../lib/format';

interface DriverIdCardProps {
  registration: Registration;
  compact?: boolean;
}

export function DriverIdCard({ registration, compact = false }: DriverIdCardProps) {
  const qrValue =
    registration.qr_payload ||
    `${window.location.origin}/verify?q=${encodeURIComponent(registration.driver_code)}`;

  return (
    <div className="print-card id-card-pattern w-full max-w-md mx-auto rounded-2xl border-2 border-[#0b4f3a] overflow-hidden shadow-sm">
      {/* Official Header */}
      <div className="bg-[#0b4f3a] text-white px-5 py-4 border-b-4 border-[#b47b1e]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-emerald-200" />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.16em] text-emerald-200 font-semibold">
                Federal Registry Portal
              </p>
              <h3 className="text-sm font-bold tracking-tight leading-tight">
                VREG ID · Driver Identification
              </h3>
            </div>
          </div>
          <span className="text-[10px] font-mono-id bg-white/15 px-2 py-0.5 rounded uppercase">
            {registration.ownership_status}
          </span>
        </div>
      </div>

      {/* Plate & Status Bar */}
      <div className="px-5 pt-4 pb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#dfe5e0]/80 bg-white/70">
        <div className="plate-badge text-base">
          <span className="plate-badge-bar" />
          <span>{registration.plate_number}</span>
        </div>
        <StatusBadge status={registration.status} size="sm" />
      </div>

      {/* QR Code + Code 128 Barcode DIRECTLY underneath */}
      <div className="px-5 pt-5 pb-4 flex flex-col items-center gap-2.5">
        <QrCodeDisplay value={qrValue} size={compact ? 176 : 208} />
        <BarcodeDisplay value={registration.driver_code} width={compact ? 1.8 : 2.1} height={compact ? 48 : 56} />
        <div className="text-center mt-1">
          <p className="text-[10px] uppercase tracking-[0.14em] text-slate-500 font-semibold">
            Unique Driver Identification Code
          </p>
          <p className="font-mono-id text-lg font-bold text-[#0b4f3a] leading-tight">
            {registration.driver_code}
          </p>
        </div>
      </div>

      {/* Details Grid */}
      <div className="px-5 pb-5 pt-2">
        <div className="rounded-xl bg-white/90 border border-[#dfe5e0] divide-y divide-[#edf1ee] text-sm">
          <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
            <span className="flex items-center gap-1.5 text-slate-500 text-xs font-medium">
              <UserCheck className="w-3.5 h-3.5" /> Driver / Owner
            </span>
            <span className="font-semibold text-[#111d18] text-right">{registration.full_name}</span>
          </div>
          <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
            <span className="flex items-center gap-1.5 text-slate-500 text-xs font-medium">
              <Car className="w-3.5 h-3.5" /> Vehicle
            </span>
            <span className="font-medium text-[#111d18] text-right">
              {registration.year_of_manufacture} {registration.vehicle_make} {registration.vehicle_model}
            </span>
          </div>
          {!compact && (
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
              <span className="flex items-center gap-1.5 text-slate-500 text-xs font-medium">
                <MapPin className="w-3.5 h-3.5" /> Route / State
              </span>
              <span className="font-medium text-[#111d18] text-right truncate max-w-[60%]">
                {registration.state} · {registration.driving_route}
              </span>
            </div>
          )}
          <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
            <span className="flex items-center gap-1.5 text-slate-500 text-xs font-medium">
              <Calendar className="w-3.5 h-3.5" /> Valid Until
            </span>
            <span className="font-mono-id text-xs font-semibold text-[#111d18]">
              {registration.expires_at ? formatDate(registration.expires_at) : 'Pending Payment'}
            </span>
          </div>
        </div>
        <p className="mt-3 text-[10px] text-center text-slate-500 font-mono-id">
          REF: {registration.reg_ref} · HMAC-SHA256 VERIFIABLE
        </p>
      </div>
    </div>
  );
}
