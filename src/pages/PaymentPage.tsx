import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom';
import {
  CreditCard,
  ShieldCheck,
  Lock,
  Loader2,
  Building2,
  Smartphone,
  CheckCircle2,
  X,
  AlertCircle,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatNaira } from '../lib/format';
import { StatusBadge } from '../components/StatusBadge';
import type { FeeBreakdown, PaymentRecord, Registration } from '../types';

export function PaymentPage() {
  const { ref } = useParams<{ ref: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const purposeParam = searchParams.get('purpose') === 'RENEWAL' ? 'RENEWAL' : 'REGISTRATION';

  const [registration, setRegistration] = useState<Registration | null>(null);
  const [feeBreakdown, setFeeBreakdown] = useState<FeeBreakdown | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [gateway, setGateway] = useState<'paystack' | 'flutterwave'>('paystack');
  const [method, setMethod] = useState<'Card' | 'Bank Transfer' | 'USSD'>('Card');
  const [processing, setProcessing] = useState(false);

  // Simulated Gateway Checkout Modal State
  const [checkout, setCheckout] = useState<{
    paymentRef: string;
    gatewayRef: string;
    gateway: string;
    amount: number;
  } | null>(null);

  useEffect(() => {
    if (!ref) return;
    setLoading(true);
    apiRequest<{
      registration: Registration;
      feeBreakdown: FeeBreakdown;
      payments: PaymentRecord[];
    }>(`/api/payments/registration/${encodeURIComponent(ref)}?purpose=${purposeParam}`)
      .then((data) => {
        setRegistration(data.registration);
        setFeeBreakdown(data.feeBreakdown);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load payment record.'))
      .finally(() => setLoading(false));
  }, [ref, purposeParam]);

  const handleInitialize = async () => {
    if (!registration) return;
    setError('');
    setProcessing(true);
    try {
      const res = await apiRequest<{
        paymentRef: string;
        gateway: { gatewayRef: string; gateway: string; amount: number };
      }>('/api/payments/initialize', {
        method: 'POST',
        body: JSON.stringify({
          regRef: registration.reg_ref,
          gateway,
          purpose: feeBreakdown?.purpose || purposeParam,
        }),
      });
      setCheckout({
        paymentRef: res.paymentRef,
        gatewayRef: res.gateway.gatewayRef,
        gateway: res.gateway.gateway,
        amount: res.gateway.amount,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not initialize payment.');
    } finally {
      setProcessing(false);
    }
  };

  const handleVerifyPayment = async (simulateOutcome: 'success' | 'failed') => {
    if (!checkout || !registration) return;
    setProcessing(true);
    setError('');
    try {
      await apiRequest('/api/payments/verify', {
        method: 'POST',
        body: JSON.stringify({
          paymentRef: checkout.paymentRef,
          method,
          simulateOutcome,
        }),
      });
      setCheckout(null);
      navigate(`/payment/confirm/${encodeURIComponent(registration.reg_ref)}?payRef=${encodeURIComponent(checkout.paymentRef)}`);
    } catch (err) {
      setCheckout(null);
      setError(err instanceof Error ? err.message : 'Payment verification failed.');
    } finally {
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 flex items-center justify-center gap-2 text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin text-[#0b4f3a]" /> Loading fee details…
      </div>
    );
  }

  if (!registration || !feeBreakdown) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
        <h1 className="text-xl font-bold">{error || 'Registration not found'}</h1>
        <Link to="/register" className="inline-block rounded-lg bg-[#0b4f3a] text-white px-5 py-2.5 text-sm font-semibold">
          Start New Registration
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-[11px] font-bold text-amber-800 mb-3">
          Sandbox Payment Gateway Active — No real money is charged
        </span>
        <h1 className="text-3xl font-extrabold tracking-tight text-[#111d18]">
          {feeBreakdown.purpose === 'RENEWAL' ? 'Annual Registration Renewal Payment' : 'Vehicle Registration Fee Payment'}
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Complete payment to confirm your registration and generate your official QR code &amp; Driver ID profile.
        </p>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-medium text-rose-800">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-5">
          {/* Registration Summary */}
          <div className="bg-white rounded-2xl border border-[#dfe5e0] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#edf1ee]">
              <div>
                <p className="text-xs text-slate-500 font-medium">Registration Reference</p>
                <p className="font-mono-id text-lg font-extrabold text-[#0b4f3a]">{registration.reg_ref}</p>
              </div>
              <StatusBadge status={registration.status} />
            </div>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs text-slate-500">Owner / Driver</p>
                <p className="font-semibold text-[#111d18]">{registration.full_name}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Plate Number</p>
                <p className="font-mono-id font-bold text-[#111d18]">{registration.plate_number}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Vehicle</p>
                <p className="font-medium text-[#111d18]">
                  {registration.year_of_manufacture} {registration.vehicle_make} {registration.vehicle_model}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Assigned Driver ID</p>
                <p className="font-mono-id font-semibold text-[#0b4f3a]">{registration.driver_code}</p>
              </div>
            </div>
          </div>

          {/* Gateway Selector */}
          <div className="bg-white rounded-2xl border border-[#dfe5e0] p-6 space-y-4">
            <h2 className="text-sm font-bold text-[#111d18]">Select Payment Gateway</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { id: 'paystack' as const, name: 'Paystack', desc: 'Card, Transfer & USSD' },
                { id: 'flutterwave' as const, name: 'Flutterwave', desc: 'Card, Bank & Mobile Money' },
              ].map((gw) => (
                <button
                  key={gw.id}
                  type="button"
                  onClick={() => setGateway(gw.id)}
                  className={`rounded-xl border-2 p-4 text-left transition cursor-pointer ${
                    gateway === gw.id
                      ? 'border-[#0b4f3a] bg-emerald-50/40'
                      : 'border-[#dfe5e0] hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-[#111d18]">{gw.name}</span>
                    {gateway === gw.id && <CheckCircle2 className="w-4 h-4 text-[#0b4f3a]" />}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{gw.desc}</p>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Fee Breakdown */}
        <aside className="lg:col-span-5 bg-white rounded-2xl border border-[#dfe5e0] overflow-hidden shadow-xs">
          <div className="bg-[#0b4f3a] text-white px-6 py-4">
            <p className="text-[11px] uppercase tracking-wider text-emerald-200 font-semibold">Amount Due</p>
            <p className="text-3xl font-extrabold font-mono-id mt-0.5">{formatNaira(feeBreakdown.total)}</p>
          </div>
          <div className="p-6 space-y-3 text-sm">
            {feeBreakdown.items.map((item, idx) => (
              <div key={idx} className="flex items-start justify-between gap-3">
                <span className="text-slate-600 text-xs">{item.label}</span>
                <span className="font-mono-id text-xs font-semibold shrink-0">{formatNaira(item.amount)}</span>
              </div>
            ))}
            <div className="pt-3 mt-3 border-t border-[#dfe5e0] flex items-center justify-between font-bold">
              <span>Total</span>
              <span className="font-mono-id text-[#0b4f3a]">{formatNaira(feeBreakdown.total)}</span>
            </div>

            <button
              type="button"
              disabled={processing}
              onClick={handleInitialize}
              className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0b4f3a] hover:bg-[#073628] text-white py-3.5 text-sm font-bold transition cursor-pointer disabled:opacity-60"
            >
              {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
              Proceed to Make Payment
            </button>
            <p className="text-[11px] text-slate-500 text-center flex items-center justify-center gap-1 pt-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0b4f3a]" /> Server-side verified transaction
            </p>
          </div>
        </aside>
      </div>

      {/* Simulated Secure Gateway Checkout Modal */}
      {checkout && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-[#dfe5e0] w-full max-w-md overflow-hidden shadow-2xl">
            <div className="bg-[#073628] text-white px-6 py-4 flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-widest text-emerald-300 font-bold">
                  {checkout.gateway.toUpperCase()} · SANDBOX CHECKOUT
                </p>
                <p className="font-mono-id text-xl font-extrabold">{formatNaira(checkout.amount)}</p>
              </div>
              <button
                type="button"
                onClick={() => setCheckout(null)}
                className="text-white/75 hover:text-white p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <div className="rounded-lg bg-[#f5f7f5] px-3.5 py-2.5 text-xs flex justify-between font-mono-id">
                <span className="text-slate-500">Gateway Ref</span>
                <span className="font-bold text-[#111d18]">{checkout.gatewayRef}</span>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-700 mb-2">Choose Test Payment Channel</p>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'Card' as const, Icon: CreditCard },
                    { id: 'Bank Transfer' as const, Icon: Building2 },
                    { id: 'USSD' as const, Icon: Smartphone },
                  ].map(({ id, Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setMethod(id)}
                      className={`rounded-xl border py-3 px-2 flex flex-col items-center gap-1 text-xs font-semibold transition cursor-pointer ${
                        method === id
                          ? 'border-[#0b4f3a] bg-emerald-50 text-[#0b4f3a]'
                          : 'border-[#dfe5e0] text-slate-600'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {id}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                This is a simulated {checkout.gateway.toUpperCase()} checkout environment. Choose whether to authorize
                or decline this test transaction.
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={processing}
                  onClick={() => handleVerifyPayment('success')}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white py-3 text-sm font-bold transition cursor-pointer disabled:opacity-60"
                >
                  {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  Authorize Test Payment ({formatNaira(checkout.amount)})
                </button>
                <button
                  type="button"
                  disabled={processing}
                  onClick={() => handleVerifyPayment('failed')}
                  className="w-full rounded-xl border border-rose-200 hover:bg-rose-50 text-rose-700 py-2.5 text-xs font-semibold transition cursor-pointer"
                >
                  Simulate Declined Payment
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
