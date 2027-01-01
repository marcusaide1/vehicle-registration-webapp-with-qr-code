import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { CheckCircle2, QrCode, Printer, CreditCard, LayoutDashboard, Loader2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { PaymentReceipt } from '../components/PaymentReceipt';
import { DriverIdCard } from '../components/DriverIdCard';
import type { PaymentRecord, Registration } from '../types';

export function PaymentConfirmPage() {
  const { ref } = useParams<{ ref: string }>();
  const [searchParams] = useSearchParams();
  const payRef = searchParams.get('payRef');

  const [payment, setPayment] = useState<PaymentRecord | null>(null);
  const [registration, setRegistration] = useState<Registration | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const lookupRef = payRef || ref;
    if (!lookupRef) return;
    setLoading(true);
    apiRequest<{ payment: PaymentRecord; registration: Registration }>(
      `/api/payments/receipt/${encodeURIComponent(lookupRef)}`
    )
      .then((data) => {
        setPayment(data.payment);
        setRegistration(data.registration);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Receipt not found.'))
      .finally(() => setLoading(false));
  }, [ref, payRef]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 flex items-center justify-center gap-2 text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin text-[#0b4f3a]" /> Loading payment confirmation…
      </div>
    );
  }

  if (!payment || !registration) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-xl font-bold text-[#111d18]">{error || 'Confirmation unavailable'}</h1>
        <Link to="/dashboard" className="inline-block rounded-lg bg-[#0b4f3a] text-white px-5 py-2.5 text-sm font-semibold">
          Go to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      {/* Success Banner */}
      <div className="no-print rounded-2xl bg-emerald-700 text-white p-6 sm:p-8 flex flex-wrap items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-7 h-7 text-emerald-200" />
          </div>
          <div>
            <p className="text-xs uppercase tracking-widest font-bold text-emerald-200">
              Payment Confirmed &amp; QR Issued
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold mt-0.5">
              Registration Payment Successful
            </h1>
            <p className="text-sm text-emerald-50/90 mt-1">
              Your unique QR code, Code 128 barcode, and Driver ID (<strong className="font-mono-id">{registration.driver_code}</strong>) have been generated automatically.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to={`/print/${encodeURIComponent(registration.reg_ref)}`}
            className="inline-flex items-center gap-2 rounded-xl bg-white text-[#0b4f3a] hover:bg-emerald-50 px-5 py-2.5 text-sm font-bold transition"
          >
            <Printer className="w-4 h-4" /> Print ID Card
          </Link>
          <Link
            to={`/qr/${encodeURIComponent(registration.reg_ref)}`}
            className="inline-flex items-center gap-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white px-5 py-2.5 text-sm font-semibold transition"
          >
            <QrCode className="w-4 h-4" /> QR Studio
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-4">
          <PaymentReceipt payment={payment} registration={registration} />
          <div className="no-print flex flex-wrap gap-3">
            <Link
              to={`/driver-id/${encodeURIComponent(registration.driver_code)}`}
              className="inline-flex items-center gap-2 rounded-xl border border-[#0b4f3a] text-[#0b4f3a] hover:bg-emerald-50 px-4 py-2.5 text-sm font-semibold transition"
            >
              <CreditCard className="w-4 h-4" /> View Digital Driver ID Page
            </Link>
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl border border-[#dfe5e0] bg-white text-slate-700 hover:border-[#0b4f3a] px-4 py-2.5 text-sm font-semibold transition"
            >
              <LayoutDashboard className="w-4 h-4" /> Manage on Dashboard
            </Link>
          </div>
        </div>

        <div className="lg:col-span-5 no-print">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 text-center">
            Generated Vehicle &amp; Driver ID
          </p>
          <DriverIdCard registration={registration} compact />
        </div>
      </div>
    </div>
  );
}
