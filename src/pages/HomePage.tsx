import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ShieldCheck,
  FilePlus2,
  CreditCard,
  QrCode,
  ScanLine,
  Lock,
  CheckCircle2,
  Search,
  Building2,
  Clock,
} from 'lucide-react';
import { useAuth } from '../lib/auth';

export function HomePage() {
  const navigate = useNavigate();
  const { openAuthModal, user } = useAuth();
  const [quickQuery, setQuickQuery] = useState('');

  const handleQuickVerify = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickQuery.trim();
    if (!q) return navigate('/verify');
    navigate(`/verify?q=${encodeURIComponent(q)}`);
  };

  return (
    <div className="space-y-20 pb-10">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-[#0b4f3a] text-white border-b-4 border-[#b47b1e]">
        <div
          className="absolute inset-0 opacity-10"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 20%, #ffffff 0%, transparent 40%), repeating-linear-gradient(45deg, #fff, #fff 1px, transparent 1px, transparent 22px)',
          }}
        />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/12 border border-white/20 px-3.5 py-1 text-xs font-semibold text-emerald-100">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
              Centralized Vehicle &amp; Driver Identity Platform
            </span>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.1]">
              Digital Vehicle Registration &amp;{' '}
              <span className="text-emerald-300">QR Driver Identification</span>
            </h1>
            <p className="text-base sm:text-lg text-emerald-50/90 max-w-2xl leading-relaxed">
              Register personal, commercial, or fleet vehicles online, pay statutory fees securely, and receive a
              cryptographically signed QR code, Code 128 barcode, and unique Driver Identification Code—ready to
              print and verify anywhere.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-white text-[#0b4f3a] hover:bg-emerald-50 px-6 py-3.5 text-sm font-bold shadow-sm transition"
              >
                <FilePlus2 className="w-4 h-4" />
                Register a Vehicle
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/verify"
                className="inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white px-6 py-3.5 text-sm font-semibold transition"
              >
                <ScanLine className="w-4 h-4" />
                Verify QR / Plate
              </Link>
              {!user && (
                <button
                  type="button"
                  onClick={openAuthModal}
                  className="text-sm font-semibold text-emerald-200 hover:text-white underline underline-offset-4 px-2 py-2 cursor-pointer"
                >
                  Sign In
                </button>
              )}
            </div>

            {/* Quick Verification Lookup */}
            <form onSubmit={handleQuickVerify} className="pt-4 max-w-xl">
              <label className="block text-xs font-semibold uppercase tracking-wider text-emerald-200 mb-2">
                Instant Public Vehicle Lookup
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    value={quickQuery}
                    onChange={(e) => setQuickQuery(e.target.value)}
                    placeholder="Enter Plate (e.g. KJA-482-GZ) or Driver Code"
                    className="w-full rounded-xl bg-white text-[#111d18] pl-10 pr-4 py-3 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-300"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-xl bg-[#b47b1e] hover:bg-[#9b6918] text-white px-5 py-3 text-sm font-bold transition cursor-pointer shrink-0"
                >
                  Check Status
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-emerald-200/90">
                <span>Sample records:</span>
                {['KJA-482-GZ', 'ABJ-902-KR', 'ENU-314-BC', 'PHC-558-TR'].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => navigate(`/verify?q=${encodeURIComponent(sample)}`)}
                    className="font-mono-id underline underline-offset-2 hover:text-white cursor-pointer"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </form>
          </div>

          {/* Right Preview Mockup Card */}
          <div className="lg:col-span-5">
            <div className="bg-white text-[#111d18] rounded-2xl border-2 border-emerald-900/20 shadow-2xl overflow-hidden max-w-sm mx-auto">
              <div className="bg-[#073628] text-white px-5 py-3.5 flex items-center justify-between border-b-2 border-[#b47b1e]">
                <span className="text-xs font-bold tracking-wide">DIGITAL VEHICLE ID PREVIEW</span>
                <span className="text-[10px] font-mono-id bg-emerald-500/25 text-emerald-200 px-2 py-0.5 rounded-full font-semibold">
                  ACTIVE
                </span>
              </div>
              <div className="p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="plate-badge text-sm">
                    <span className="plate-badge-bar" />
                    <span>KJA-482-GZ</span>
                  </div>
                  <span className="font-mono-id text-xs font-bold text-[#0b4f3a]">DRV-NG-840219</span>
                </div>
                <div className="rounded-xl bg-[#f5f7f5] border border-[#dfe5e0] p-4 flex flex-col items-center gap-2">
                  <QrCode className="w-28 h-28 text-[#0b4f3a]" strokeWidth={1.3} />
                  <div className="w-48 h-8 rounded bg-repeating-barcode border border-[#dfe5e0] flex items-center justify-center bg-white">
                    <div className="flex items-center gap-[2px] h-5">
                      {[2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 1, 3, 2, 1, 2, 1, 3, 1, 2, 1].map((w, i) => (
                        <span
                          key={i}
                          className="bg-[#111d18] h-full inline-block"
                          style={{ width: `${w * 2}px` }}
                        />
                      ))}
                    </div>
                  </div>
                  <span className="text-[10px] font-mono-id text-slate-500">QR + CODE 128 BARCODE</span>
                </div>
                <div className="text-xs space-y-1.5 border-t border-[#edf1ee] pt-3">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Owner / Driver</span>
                    <span className="font-semibold">Adebayo Ogunleye</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Vehicle</span>
                    <span className="font-semibold">2022 Toyota Highlander</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Status</span>
                    <span className="font-semibold text-emerald-700">Verified &amp; Insured</span>
                  </div>
                </div>
                <Link
                  to="/driver-id/DRV-NG-840219"
                  className="block w-full text-center rounded-lg bg-[#0b4f3a] hover:bg-[#073628] text-white py-2.5 text-xs font-bold transition"
                >
                  Open Live Driver ID Card
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Step Process */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#0b4f3a] mb-2">
            End-to-End Registration Workflow
          </p>
          <h2 className="text-3xl font-extrabold text-[#111d18] tracking-tight">
            From application to verifiable QR ID in minutes
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              step: '01',
              title: 'Submit Owner & Vehicle Data',
              desc: 'Enter personal info, NIN, state/LGA, plate number (with duplicate check), chassis VIN, route, and upload supporting documents.',
              Icon: FilePlus2,
            },
            {
              step: '02',
              title: 'Review, Confirm & Pay',
              desc: 'Verify every field before generating your registration reference. Complete payment via Paystack or Flutterwave gateway.',
              Icon: CreditCard,
            },
            {
              step: '03',
              title: 'Generate & Print QR ID',
              desc: 'Receive an electronic receipt plus a unique QR code, Code 128 barcode underneath, and printable Driver Identification Card.',
              Icon: QrCode,
            },
            {
              step: '04',
              title: 'Instant Officer Verification',
              desc: 'Enforcement officers scan QR or barcode to confirm active, expired, or suspended status with every scan audited.',
              Icon: ScanLine,
            },
          ].map(({ step, title, desc, Icon }) => (
            <div
              key={step}
              className="bg-white rounded-2xl border border-[#dfe5e0] p-6 shadow-xs hover:border-[#0b4f3a]/50 transition"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="w-11 h-11 rounded-xl bg-[#0b4f3a]/10 text-[#0b4f3a] flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <span className="font-mono-id text-sm font-bold text-[#b47b1e]">{step}</span>
              </div>
              <h3 className="text-base font-bold text-[#111d18] mb-2">{title}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Core Capabilities & Fee Highlights */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#dfe5e0] p-8 space-y-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#0b4f3a]">
              Security &amp; Governance
            </p>
            <h2 className="text-2xl font-extrabold text-[#111d18] mt-1">
              Built for Government, Fleet &amp; Commercial Standards
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { icon: Lock, title: 'AES-256 NIN Encryption', text: 'National Identification Numbers are encrypted at rest and masked outside authorized officer review.' },
              { icon: CheckCircle2, title: 'Duplicate Plate Prevention', text: 'Normalized real-time registry checks block duplicate vehicle registration numbers automatically.' },
              { icon: Building2, title: 'Role-Based Access Control', text: 'Distinct permissions for Vehicle Owners, Registration Officers, Enforcement Officers, and Admins.' },
              { icon: Clock, title: 'Audit Trail & SMS Alerts', text: 'Every registration, approval, renewal, NIN reveal, and verification scan is permanently logged.' },
            ].map(({ icon: Icon, title, text }) => (
              <div key={title} className="flex gap-3 p-3.5 rounded-xl bg-[#f5f7f5] border border-[#e6ebe7]">
                <Icon className="w-5 h-5 text-[#0b4f3a] shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-bold text-[#111d18]">{title}</h4>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#dfe5e0] p-8 flex flex-col justify-between gap-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#b47b1e]">
              Indicative Base Fees (NGN)
            </p>
            <h3 className="text-xl font-extrabold text-[#111d18] mt-1">Standard Registration Schedule</h3>
            <p className="text-xs text-slate-500 mt-1">
              Includes plate verification, QR &amp; barcode issuance, and portal processing.
            </p>
            <div className="mt-5 divide-y divide-[#edf1ee] text-sm">
              {[
                ['Motorcycle (Okada)', '₦10,000 + fees'],
                ['Tricycle (Keke)', '₦15,000 + fees'],
                ['Private Car', '₦25,000 + fees'],
                ['SUV / Jeep', '₦32,000 + fees'],
                ['Commercial Bus', '₦40,000 + fees'],
                ['Truck / Lorry', '₦65,000 + fees'],
              ].map(([label, price]) => (
                <div key={label} className="py-2.5 flex items-center justify-between">
                  <span className="font-medium text-slate-700">{label}</span>
                  <span className="font-mono-id text-xs font-bold text-[#0b4f3a]">{price}</span>
                </div>
              ))}
            </div>
          </div>
          <Link
            to="/register"
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0b4f3a] hover:bg-[#073628] text-white py-3 text-sm font-bold transition"
          >
            Start New Registration
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
