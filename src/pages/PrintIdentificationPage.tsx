import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Printer, Download, ArrowLeft, Loader2, ShieldCheck } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { downloadIdentificationCardPng } from '../lib/qrCardExport';
import { DriverIdCard } from '../components/DriverIdCard';
import { QrCodeDisplay } from '../components/QrCodeDisplay';
import { BarcodeDisplay } from '../components/BarcodeDisplay';
import { formatDate } from '../lib/format';
import type { Registration } from '../types';

export function PrintIdentificationPage() {
  const { ref } = useParams<{ ref: string }>();
  const [registration, setRegistration] = useState<Registration | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!ref) return;
    apiRequest<{ registration: Registration }>(`/api/vehicles/${encodeURIComponent(ref)}`)
      .then((d) => setRegistration(d.registration))
      .catch((err) => setError(err instanceof Error ? err.message : 'Record not found.'))
      .finally(() => setLoading(false));
  }, [ref]);

  if (loading) {
    return (
      <div className="py-24 flex items-center justify-center gap-2 text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin text-[#0b4f3a]" /> Preparing printable identification…
      </div>
    );
  }

  if (!registration) {
    return (
      <div className="max-w-lg mx-auto py-20 px-4 text-center space-y-4">
        <h1 className="text-xl font-bold">{error || 'Registration not found'}</h1>
        <Link to="/qr" className="inline-block rounded-lg bg-[#0b4f3a] text-white px-5 py-2.5 text-sm font-semibold">
          Back to QR Studio
        </Link>
      </div>
    );
  }

  const qrValue =
    registration.qr_payload ||
    `${window.location.origin}/verify?q=${encodeURIComponent(registration.driver_code)}`;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-4 bg-white rounded-2xl border border-[#dfe5e0] p-4">
        <div className="flex items-center gap-3">
          <Link
            to={`/qr/${encodeURIComponent(registration.reg_ref)}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0b4f3a]"
          >
            <ArrowLeft className="w-4 h-4" /> Back
          </Link>
          <span className="text-slate-300">|</span>
          <h1 className="text-base font-bold text-[#111d18]">
            Print Identification Package — <span className="font-mono-id text-[#0b4f3a]">{registration.plate_number}</span>
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => downloadIdentificationCardPng(registration)}
            className="inline-flex items-center gap-2 rounded-lg border border-[#0b4f3a] text-[#0b4f3a] hover:bg-emerald-50 px-4 py-2 text-xs font-bold transition cursor-pointer"
          >
            <Download className="w-4 h-4" /> Download PNG
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0b4f3a] hover:bg-[#073628] text-white px-5 py-2 text-xs font-bold transition cursor-pointer"
          >
            <Printer className="w-4 h-4" /> Print Identification Sheet
          </button>
        </div>
      </div>

      {/* Printable Sheet */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500 text-center">
            1. Driver Digital Identification Card
          </p>
          <DriverIdCard registration={registration} />
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500 text-center">
            2. Vehicle Windscreen Verification Decal
          </p>
          <div className="print-card mx-auto max-w-md rounded-2xl border-4 border-dashed border-[#0b4f3a] bg-white p-6 text-center space-y-4">
            <div className="flex items-center justify-center gap-2 text-[#0b4f3a]">
              <ShieldCheck className="w-6 h-6" />
              <span className="text-lg font-extrabold tracking-tight">VREG ID DECAL</span>
            </div>

            <div className="plate-badge text-xl justify-center">
              <span className="plate-badge-bar" />
              <span>{registration.plate_number}</span>
            </div>

            <div className="flex flex-col items-center gap-2 py-2">
              <QrCodeDisplay value={qrValue} size={196} />
              <BarcodeDisplay value={registration.driver_code} width={1.9} height={50} />
            </div>

            <div className="rounded-xl bg-[#f5f7f5] border border-[#dfe5e0] p-3 text-xs space-y-1">
              <p className="font-mono-id font-extrabold text-[#0b4f3a] text-sm">
                {registration.driver_code}
              </p>
              <p className="font-semibold text-[#111d18]">
                {registration.vehicle_make} {registration.vehicle_model} · {registration.vehicle_colour}
              </p>
              <p className="text-slate-600">
                Valid Until: <strong>{formatDate(registration.expires_at)}</strong>
              </p>
            </div>
            <p className="text-[10px] text-slate-500">
              Affix inside lower-left windscreen · Cut along dashed border
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
