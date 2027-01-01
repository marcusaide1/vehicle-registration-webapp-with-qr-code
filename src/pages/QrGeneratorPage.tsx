import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Download, Printer, QrCode, Search, Loader2, CreditCard, ShieldCheck } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { downloadIdentificationCardPng, downloadQrOnlyPng } from '../lib/qrCardExport';
import { QrCodeDisplay } from '../components/QrCodeDisplay';
import { BarcodeDisplay } from '../components/BarcodeDisplay';
import { StatusBadge } from '../components/StatusBadge';
import type { Registration } from '../types';

export function QrGeneratorPage() {
  const { ref } = useParams<{ ref: string }>();
  const navigate = useNavigate();

  const [query, setQuery] = useState(ref || 'VRG-2027-104219');
  const [registration, setRegistration] = useState<Registration | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  const loadRecord = async (identifier: string) => {
    const clean = identifier.trim();
    if (!clean) return;
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest<{ registration: Registration }>(
        `/api/vehicles/${encodeURIComponent(clean)}`
      );
      setRegistration(data.registration);
    } catch (err) {
      setRegistration(null);
      setError(err instanceof Error ? err.message : 'Vehicle record not found.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRecord(ref || 'VRG-2027-104219');
  }, [ref]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    navigate(`/qr/${encodeURIComponent(query.trim())}`);
  };

  const handleDownloadCard = async () => {
    if (!registration) return;
    setExporting(true);
    try {
      await downloadIdentificationCardPng(registration);
    } finally {
      setExporting(false);
    }
  };

  const qrValue =
    registration?.qr_payload ||
    (registration ? `${window.location.origin}/verify?q=${encodeURIComponent(registration.driver_code)}` : '');

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#0b4f3a]">
            Module 3 · Identification Generation
          </p>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#111d18] mt-1">
            QR Code Generation &amp; Download
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Generate, inspect, download, or print unique QR codes and Code 128 barcodes for registered vehicles.
          </p>
        </div>
      </div>

      {/* Lookup Bar */}
      <form onSubmit={handleSearch} className="bg-white rounded-2xl border border-[#dfe5e0] p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Enter Registration Ref, Plate Number, or Driver ID Code"
            className="w-full rounded-xl border border-[#d0d8d2] pl-10 pr-4 py-2.5 text-sm font-mono-id focus:border-[#0b4f3a] focus:outline-none focus:ring-2 focus:ring-[#0b4f3a]/15"
          />
        </div>
        <button
          type="submit"
          className="rounded-xl bg-[#0b4f3a] hover:bg-[#073628] text-white px-6 py-2.5 text-sm font-bold transition cursor-pointer"
        >
          Load QR Profile
        </button>
      </form>

      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
        <span>Quick examples:</span>
        {['VRG-2027-104219', 'VRG-2027-104388', 'ABJ-902-KR', 'DRV-NG-711204'].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => { setQuery(s); navigate(`/qr/${encodeURIComponent(s)}`); }}
            className="font-mono-id rounded-lg border border-[#dfe5e0] bg-white px-2.5 py-1 hover:border-[#0b4f3a] hover:text-[#0b4f3a] transition cursor-pointer"
          >
            {s}
          </button>
        ))}
      </div>

      {loading && (
        <div className="py-16 flex items-center justify-center gap-2 text-slate-600">
          <Loader2 className="w-5 h-5 animate-spin text-[#0b4f3a]" /> Generating QR &amp; Barcode…
        </div>
      )}

      {!loading && error && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-6 text-sm font-medium text-rose-800">
          {error}
        </div>
      )}

      {!loading && registration && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Preview Panel */}
          <div className="lg:col-span-6 bg-white rounded-2xl border border-[#dfe5e0] p-8 flex flex-col items-center gap-4 text-center">
            <div className="plate-badge text-base">
              <span className="plate-badge-bar" />
              <span>{registration.plate_number}</span>
            </div>

            {registration.status === 'PENDING_PAYMENT' ? (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-6 space-y-3 max-w-sm">
                <QrCode className="w-10 h-10 text-amber-600 mx-auto" />
                <p className="text-sm font-bold text-amber-900">Payment Required Before Issuance</p>
                <p className="text-xs text-amber-800">
                  The signed QR code is automatically generated immediately after registration fee confirmation.
                </p>
                <Link
                  to={`/payment/${encodeURIComponent(registration.reg_ref)}`}
                  className="inline-block rounded-lg bg-[#0b4f3a] text-white px-4 py-2 text-xs font-bold"
                >
                  Complete Payment Now
                </Link>
              </div>
            ) : (
              <>
                <QrCodeDisplay value={qrValue} size={230} />
                <BarcodeDisplay value={registration.driver_code} width={2.1} height={60} />
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                    Driver Identification Code
                  </p>
                  <p className="font-mono-id text-xl font-extrabold text-[#0b4f3a]">
                    {registration.driver_code}
                  </p>
                </div>
              </>
            )}
          </div>

          {/* Actions & Metadata */}
          <div className="lg:col-span-6 space-y-5">
            <div className="bg-white rounded-2xl border border-[#dfe5e0] p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#edf1ee]">
                <h2 className="text-base font-bold text-[#111d18]">Registration Identity Details</h2>
                <StatusBadge status={registration.status} size="sm" />
              </div>

              <dl className="space-y-2.5 text-sm">
                {[
                  ['Registration Reference', registration.reg_ref, true],
                  ['Plate Number', registration.plate_number, true],
                  ['Driver ID Code', registration.driver_code, true],
                  ['Owner / Driver', registration.full_name, false],
                  ['Vehicle', `${registration.year_of_manufacture} ${registration.vehicle_make} ${registration.vehicle_model} (${registration.vehicle_colour})`, false],
                  ['Driving Route', registration.driving_route, false],
                ].map(([label, val, mono]) => (
                  <div key={String(label)} className="flex justify-between gap-4">
                    <dt className="text-slate-500 text-xs font-medium">{label}</dt>
                    <dd className={`font-semibold text-[#111d18] text-right ${mono ? 'font-mono-id' : ''}`}>
                      {val}
                    </dd>
                  </div>
                ))}
              </dl>

              {registration.qr_payload && (
                <div className="rounded-xl bg-[#f5f7f5] border border-[#dfe5e0] p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1 mb-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#0b4f3a]" /> Cryptographically Signed QR Payload
                  </p>
                  <p className="font-mono-id text-[11px] text-slate-700 break-all">
                    {registration.qr_payload}
                  </p>
                </div>
              )}
            </div>

            {registration.status !== 'PENDING_PAYMENT' && (
              <div className="bg-white rounded-2xl border border-[#dfe5e0] p-6 space-y-3">
                <h3 className="text-sm font-bold text-[#111d18]">Export &amp; Print Actions</h3>
                <button
                  type="button"
                  disabled={exporting}
                  onClick={handleDownloadCard}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0b4f3a] hover:bg-[#073628] text-white py-3 text-sm font-bold transition cursor-pointer disabled:opacity-60"
                >
                  {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                  Download Full ID Card (QR + Barcode PNG)
                </button>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => downloadQrOnlyPng(registration)}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#dfe5e0] hover:border-[#0b4f3a] bg-white py-2.5 text-xs font-bold text-[#111d18] transition cursor-pointer"
                  >
                    <QrCode className="w-4 h-4 text-[#0b4f3a]" /> Download QR Only
                  </button>
                  <Link
                    to={`/print/${encodeURIComponent(registration.reg_ref)}`}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#dfe5e0] hover:border-[#0b4f3a] bg-white py-2.5 text-xs font-bold text-[#111d18] transition"
                  >
                    <Printer className="w-4 h-4 text-[#0b4f3a]" /> Print Identification
                  </Link>
                </div>
                <Link
                  to={`/driver-id/${encodeURIComponent(registration.driver_code)}`}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#f5f7f5] hover:bg-emerald-50 text-[#0b4f3a] py-2.5 text-xs font-bold transition"
                >
                  <CreditCard className="w-4 h-4" /> Open Driver Identification Page
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
