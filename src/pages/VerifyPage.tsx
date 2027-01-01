import { useEffect, useRef, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import jsQR from 'jsqr';
import {
  Camera,
  CameraOff,
  Upload,
  Search,
  ShieldCheck,
  ShieldAlert,
  Ban,
  XCircle,
  Lock,
  Loader2,
  CheckCircle2,
  Clock,
  CreditCard,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../lib/auth';
import { formatDate, formatDateTime, roleLabel } from '../lib/format';
import { StatusBadge } from '../components/StatusBadge';
import type { VerifyResult } from '../types';

export function VerifyPage() {
  const [searchParams] = useSearchParams();
  const { user, openAuthModal, isPrivileged } = useAuth();
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Camera Scanner
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const runVerification = async (rawValue: string) => {
    const clean = rawValue.trim();
    if (!clean) return;
    setQuery(clean);
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest<VerifyResult>(
        `/api/verify/lookup?q=${encodeURIComponent(clean)}`
      );
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification request failed.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const initial = searchParams.get('q');
    if (initial) runVerification(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const stopCamera = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => () => stopCamera(), []);

  const startCamera = async () => {
    setCameraError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);

      setTimeout(() => {
        if (!videoRef.current) return;
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch(() => {});

        const scanLoop = () => {
          const video = videoRef.current;
          const canvas = canvasRef.current;
          if (!video || !canvas || !streamRef.current) return;
          if (video.readyState === video.HAVE_ENOUGH_DATA) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const code = jsQR(imgData.data, imgData.width, imgData.height);
              if (code && code.data) {
                stopCamera();
                runVerification(code.data);
                return;
              }
            }
          }
          rafRef.current = requestAnimationFrame(scanLoop);
        };
        rafRef.current = requestAnimationFrame(scanLoop);
      }, 100);
    } catch {
      setCameraError('Camera access denied or unavailable on this device. You can upload a QR image or enter the code manually.');
      setCameraActive(false);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError('');
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const qr = jsQR(imgData.data, imgData.width, imgData.height);
        if (qr && qr.data) {
          runVerification(qr.data);
        } else {
          setCameraError('No readable QR code was detected in the uploaded image. Try a clearer image or enter the Driver ID Code manually.');
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const verdictStyle = (verdict: string) => {
    switch (verdict) {
      case 'ACTIVE':
        return { bg: 'bg-emerald-700 text-white', Icon: ShieldCheck, title: 'VALID & ACTIVE' };
      case 'PAYMENT_CONFIRMED':
        return { bg: 'bg-sky-700 text-white', Icon: Clock, title: 'PAYMENT CONFIRMED (PENDING APPROVAL)' };
      case 'EXPIRED':
        return { bg: 'bg-orange-600 text-white', Icon: ShieldAlert, title: 'REGISTRATION EXPIRED' };
      case 'SUSPENDED':
        return { bg: 'bg-rose-700 text-white', Icon: Ban, title: 'REGISTRATION SUSPENDED' };
      case 'PENDING_PAYMENT':
        return { bg: 'bg-amber-600 text-white', Icon: Clock, title: 'UNPAID / NOT ACTIVE' };
      default:
        return { bg: 'bg-red-800 text-white', Icon: XCircle, title: 'INVALID / NOT VERIFIED' };
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#0b4f3a]">
            Module 5 · Enforcement &amp; Verification
          </p>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#111d18] mt-1">
            QR Code &amp; Barcode Scanner
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Scan a vehicle QR code via camera or image upload, or type a Driver ID Code, Plate Number, or Reference.
          </p>
        </div>

        <div className="rounded-xl bg-white border border-[#dfe5e0] px-4 py-2.5 text-xs flex items-center gap-2.5">
          {isPrivileged ? (
            <>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>
                Officer Mode: <strong>{roleLabel(user?.role)}</strong> (Full details unlocked)
              </span>
            </>
          ) : (
            <>
              <Lock className="w-4 h-4 text-amber-600" />
              <span>Public view (sensitive fields masked)</span>
              <button
                type="button"
                onClick={openAuthModal}
                className="font-bold text-[#0b4f3a] underline cursor-pointer"
              >
                Officer Sign In
              </button>
            </>
          )}
        </div>
      </div>

      {/* Input & Scanner Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#dfe5e0] p-6 space-y-4">
          <h2 className="text-sm font-bold text-[#111d18]">Manual / Barcode Wedge Input</h2>
          <form
            onSubmit={(e) => { e.preventDefault(); runVerification(query); }}
            className="flex flex-col sm:flex-row gap-2.5"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Paste QR payload, Plate, Driver Code, or Ref"
                className="w-full rounded-xl border border-[#d0d8d2] pl-10 pr-4 py-3 text-sm font-mono-id focus:border-[#0b4f3a] focus:outline-none focus:ring-2 focus:ring-[#0b4f3a]/15"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-[#0b4f3a] hover:bg-[#073628] text-white px-6 py-3 text-sm font-bold transition cursor-pointer disabled:opacity-60"
            >
              Verify Record
            </button>
          </form>

          <div className="pt-2 space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Test Verification Scenarios
            </p>
            <div className="flex flex-wrap gap-2">
              {[
                { label: 'Active (KJA-482-GZ)', value: 'KJA-482-GZ' },
                { label: 'Pending Approval (MUS-719-XA)', value: 'MUS-719-XA' },
                { label: 'Expired (ENU-314-BC)', value: 'ENU-314-BC' },
                { label: 'Suspended (PHC-558-TR)', value: 'PHC-558-TR' },
                { label: 'Tampered QR Test', value: 'VREG1.VRG-2027-104219.DRV-NG-840219.FAKEBADSIG123456' },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => runVerification(item.value)}
                  className="rounded-lg border border-[#dfe5e0] bg-[#f5f7f5] hover:border-[#0b4f3a] hover:text-[#0b4f3a] px-2.5 py-1.5 text-[11px] font-semibold transition cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#dfe5e0] p-6 space-y-4">
          <h2 className="text-sm font-bold text-[#111d18]">Camera &amp; Image QR Scanner</h2>
          {cameraActive ? (
            <div className="space-y-3">
              <div className="relative rounded-xl overflow-hidden bg-black aspect-video">
                <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
                <div className="absolute inset-0 border-2 border-emerald-400/80 m-8 rounded-xl pointer-events-none" />
              </div>
              <canvas ref={canvasRef} className="hidden" />
              <button
                type="button"
                onClick={stopCamera}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 text-rose-700 bg-rose-50 py-2.5 text-xs font-bold cursor-pointer"
              >
                <CameraOff className="w-4 h-4" /> Stop Camera
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              <button
                type="button"
                onClick={startCamera}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0b4f3a] hover:bg-[#073628] text-white py-3 text-sm font-bold transition cursor-pointer"
              >
                <Camera className="w-4 h-4" /> Scan with Device Camera
              </button>
              <label className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#0b4f3a]/35 hover:border-[#0b4f3a] bg-emerald-50/40 text-[#0b4f3a] py-3 text-sm font-bold cursor-pointer transition">
                <Upload className="w-4 h-4" /> Upload QR Code Image
                <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
              </label>
            </div>
          )}
          {cameraError && (
            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5">
              {cameraError}
            </p>
          )}
        </div>
      </div>

      {/* Verification Output */}
      {loading && (
        <div className="py-12 flex items-center justify-center gap-2 text-slate-600">
          <Loader2 className="w-5 h-5 animate-spin text-[#0b4f3a]" /> Verifying against central registry…
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm font-medium text-rose-800">
          {error}
        </div>
      )}

      {!loading && result && (() => {
        const vs = verdictStyle(result.verdict);
        const VIcon = vs.Icon;
        const reg = result.registration;
        return (
          <div className="bg-white rounded-2xl border border-[#dfe5e0] overflow-hidden shadow-sm">
            <div className={`${vs.bg} px-6 py-5 flex flex-wrap items-center justify-between gap-4`}>
              <div className="flex items-start gap-3">
                <VIcon className="w-7 h-7 shrink-0 mt-0.5" />
                <div>
                  <p className="text-lg font-extrabold tracking-tight">{vs.title}</p>
                  <p className="text-sm opacity-95 mt-0.5">{result.message}</p>
                </div>
              </div>
              {result.signatureValid !== null && (
                <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-mono-id font-bold">
                  {result.signatureValid ? 'HMAC SIG: AUTHENTIC' : 'HMAC SIG: INVALID'}
                </span>
              )}
            </div>

            {reg && (
              <div className="p-6 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#edf1ee]">
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="plate-badge text-lg">
                      <span className="plate-badge-bar" />
                      <span>{reg.plate_number}</span>
                    </div>
                    <div>
                      <p className="text-[11px] uppercase text-slate-500 font-semibold">Driver ID Code</p>
                      <p className="font-mono-id text-base font-extrabold text-[#0b4f3a]">{reg.driver_code}</p>
                    </div>
                  </div>
                  <StatusBadge status={reg.status} size="lg" />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Vehicle Information
                    </h3>
                    <dl className="space-y-2 rounded-xl bg-[#f5f7f5] border border-[#e6ebe7] p-4">
                      <div className="flex justify-between gap-3"><dt className="text-slate-500 text-xs">Make &amp; Model</dt><dd className="font-semibold">{reg.year_of_manufacture} {reg.vehicle_make} {reg.vehicle_model}</dd></div>
                      <div className="flex justify-between gap-3"><dt className="text-slate-500 text-xs">Type / Ownership</dt><dd className="font-semibold">{reg.vehicle_type} · {reg.ownership_status}</dd></div>
                      <div className="flex justify-between gap-3"><dt className="text-slate-500 text-xs">Colour</dt><dd className="font-semibold">{reg.vehicle_colour}</dd></div>
                      <div className="flex justify-between gap-3"><dt className="text-slate-500 text-xs">Chassis / VIN</dt><dd className="font-mono-id text-xs font-semibold">{reg.chassis_number}</dd></div>
                      <div className="flex justify-between gap-3"><dt className="text-slate-500 text-xs">Route</dt><dd className="font-semibold text-right">{reg.driving_route}</dd></div>
                      <div className="flex justify-between gap-3"><dt className="text-slate-500 text-xs">Valid Until</dt><dd className="font-mono-id text-xs font-bold">{formatDate(reg.expires_at)}</dd></div>
                    </dl>
                  </div>

                  <div className="space-y-2.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Driver &amp; Payment Verification
                    </h3>
                    <dl className="space-y-2 rounded-xl bg-[#f5f7f5] border border-[#e6ebe7] p-4">
                      <div className="flex justify-between gap-3"><dt className="text-slate-500 text-xs">Owner / Driver</dt><dd className="font-semibold">{reg.full_name}</dd></div>
                      <div className="flex justify-between gap-3"><dt className="text-slate-500 text-xs">NIN</dt><dd className="font-mono-id text-xs font-semibold">{reg.nin_masked}</dd></div>
                      <div className="flex justify-between gap-3"><dt className="text-slate-500 text-xs">Phone</dt><dd className="font-mono-id text-xs font-semibold">{reg.phone}</dd></div>
                      <div className="flex justify-between gap-3"><dt className="text-slate-500 text-xs">Address</dt><dd className="font-semibold text-right text-xs">{reg.address}</dd></div>
                      <div className="flex justify-between gap-3"><dt className="text-slate-500 text-xs">Payment Status</dt><dd className="font-semibold">{reg.latest_payment?.status === 'PAID' ? `PAID (${reg.latest_payment.receipt_number})` : 'UNPAID'}</dd></div>
                      <div className="flex justify-between gap-3"><dt className="text-slate-500 text-xs">Note</dt><dd className="text-xs text-slate-700 text-right">{reg.status_note || '—'}</dd></div>
                    </dl>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-slate-500">
                  <span>Scan logged to audit trail · {formatDateTime(result.verifiedAt)}</span>
                  <Link
                    to={`/driver-id/${encodeURIComponent(reg.driver_code)}`}
                    className="inline-flex items-center gap-1.5 font-bold text-[#0b4f3a] hover:underline"
                  >
                    <CreditCard className="w-4 h-4" /> Open Digital Driver ID Card
                  </Link>
                </div>
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
}
