import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Search, Download, Printer, ScanLine, Loader2, Lock } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { downloadIdentificationCardPng } from '../lib/qrCardExport';
import { DriverIdCard } from '../components/DriverIdCard';
import { StatusBadge } from '../components/StatusBadge';
import { formatDate } from '../lib/format';
import type { Registration } from '../types';

export function DriverIdPage() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();

  const [lookup, setLookup] = useState(code || 'DRV-NG-840219');
  const [registration, setRegistration] = useState<Registration | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const target = code || 'DRV-NG-840219';
    setLookup(target);
    setLoading(true);
    setError('');
    apiRequest<{ registration: Registration }>(`/api/vehicles/${encodeURIComponent(target)}`)
      .then((d) => setRegistration(d.registration))
      .catch((err) => {
        setRegistration(null);
        setError(err instanceof Error ? err.message : 'Driver ID record not found.');
      })
      .finally(() => setLoading(false));
  }, [code]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookup.trim()) return;
    navigate(`/driver-id/${encodeURIComponent(lookup.trim().toUpperCase())}`);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#0b4f3a]">
          Module 4 · Digital Identity Interface
        </p>
        <h1 className="text-3xl font-extrabold tracking-tight text-[#111d18] mt-1">
          Driver Identification Profile
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Retrieve any registered driver’s digital ID card featuring the QR code, Code 128 barcode directly underneath,
          and unique Driver Identification Code.
        </p>
      </div>

      <form onSubmit={handleSearch} className="bg-white rounded-2xl border border-[#dfe5e0] p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={lookup}
            onChange={(e) => setLookup(e.target.value)}
            placeholder="Enter Driver ID Code (e.g. DRV-NG-840219) or Plate Number"
            className="w-full rounded-xl border border-[#d0d8d2] pl-10 pr-4 py-2.5 text-sm font-mono-id focus:border-[#0b4f3a] focus:outline-none focus:ring-2 focus:ring-[#0b4f3a]/15"
          />
        </div>
        <button
          type="submit"
          className="rounded-xl bg-[#0b4f3a] hover:bg-[#073628] text-white px-6 py-2.5 text-sm font-bold transition cursor-pointer"
        >
          Retrieve ID
        </button>
      </form>

      {loading && (
        <div className="py-16 flex items-center justify-center gap-2 text-slate-600">
          <Loader2 className="w-5 h-5 animate-spin text-[#0b4f3a]" /> Loading driver profile…
        </div>
      )}

      {!loading && error && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-6 text-sm font-medium text-rose-800">
          {error}
        </div>
      )}

      {!loading && registration && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-6">
            <DriverIdCard registration={registration} />
          </div>

          <div className="lg:col-span-6 space-y-5">
            <div className="bg-white rounded-2xl border border-[#dfe5e0] p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#edf1ee] pb-3">
                <h2 className="text-base font-bold text-[#111d18]">Registration Record Summary</h2>
                <StatusBadge status={registration.status} size="sm" />
              </div>

              <dl className="divide-y divide-[#edf1ee] text-sm">
                {[
                  ['Driver ID Code', registration.driver_code, true],
                  ['Plate Number', registration.plate_number, true],
                  ['Driver / Owner Name', registration.full_name, false],
                  ['Vehicle Make & Model', `${registration.vehicle_make} ${registration.vehicle_model}`, false],
                  ['Vehicle Type / Colour', `${registration.vehicle_type} · ${registration.vehicle_colour}`, false],
                  ['Designated Route', registration.driving_route, false],
                  ['NIN', registration.nin_masked, true],
                  ['Phone', registration.phone, true],
                  ['Residential Location', registration.address, false],
                  ['Issued / Expires', `${formatDate(registration.issued_at)} → ${formatDate(registration.expires_at)}`, false],
                ].map(([label, val, mono]) => (
                  <div key={String(label)} className="py-2.5 flex justify-between gap-4">
                    <dt className="text-slate-500 text-xs font-medium">{label}</dt>
                    <dd className={`font-semibold text-[#111d18] text-right ${mono ? 'font-mono-id text-xs' : 'text-xs'}`}>
                      {val}
                    </dd>
                  </div>
                ))}
              </dl>

              {!registration.sensitive_visible && (
                <div className="rounded-xl bg-[#f5f7f5] border border-[#dfe5e0] p-3 text-xs text-slate-600 flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#0b4f3a] shrink-0" />
                  <span>
                    Sensitive owner fields (NIN, full phone, residential address) are masked for public privacy. Sign
                    in as the owner or an authorized officer to view permitted fields.
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => downloadIdentificationCardPng(registration)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0b4f3a] hover:bg-[#073628] text-white py-2.5 text-xs font-bold transition cursor-pointer"
              >
                <Download className="w-4 h-4" /> Download
              </button>
              <Link
                to={`/print/${encodeURIComponent(registration.reg_ref)}`}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#dfe5e0] bg-white hover:border-[#0b4f3a] py-2.5 text-xs font-bold text-[#111d18] transition"
              >
                <Printer className="w-4 h-4 text-[#0b4f3a]" /> Print Card
              </Link>
              <Link
                to={`/verify?q=${encodeURIComponent(registration.qr_payload || registration.driver_code)}`}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#dfe5e0] bg-white hover:border-[#0b4f3a] py-2.5 text-xs font-bold text-[#111d18] transition"
              >
                <ScanLine className="w-4 h-4 text-[#0b4f3a]" /> Verify Status
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
