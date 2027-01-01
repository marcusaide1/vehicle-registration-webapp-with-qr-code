import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  User,
  Car,
  Upload,
  CheckCircle2,
  XCircle,
  Loader2,
  ArrowRight,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  DOCUMENT_TYPES,
  GENDERS,
  MARITAL_STATUSES,
  NIGERIA_STATES,
  NIGERIA_STATES_LGAS,
  OWNERSHIP_STATUSES,
  VEHICLE_COLOURS,
  VEHICLE_TYPES,
} from '../lib/nigeriaData';
import { apiRequest } from '../lib/api';
import { useAuth } from '../lib/auth';
import { formatNaira } from '../lib/format';
import type { FeeBreakdown, RegistrationDraft } from '../types';

interface RegisterPageProps {
  draft: RegistrationDraft | null;
  onSaveDraft: (draft: RegistrationDraft) => void;
}

const DEFAULT_DRAFT: RegistrationDraft = {
  fullName: '',
  gender: 'Male',
  nin: '',
  phone: '',
  email: '',
  state: 'Lagos',
  lga: 'Ikeja',
  address: '',
  maritalStatus: 'Single',
  vehicleType: 'Private Car',
  vehicleMake: '',
  vehicleModel: '',
  vehicleColour: 'White',
  yearOfManufacture: String(new Date().getFullYear() - 2),
  plateNumber: '',
  chassisNumber: '',
  drivingRoute: '',
  ownershipStatus: 'Private',
  pendingFiles: [],
};

export function RegisterPage({ draft, onSaveDraft }: RegisterPageProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [form, setForm] = useState<RegistrationDraft>(() => ({
    ...DEFAULT_DRAFT,
    ...(draft || {}),
    fullName: draft?.fullName || user?.full_name || '',
    phone: draft?.phone || user?.phone || '',
    email: draft?.email || user?.email || '',
    pendingFiles: draft?.pendingFiles || [],
  }));

  const [plateCheck, setPlateCheck] = useState<{ checking: boolean; available: boolean | null; reason: string }>({
    checking: false,
    available: null,
    reason: '',
  });
  const [feeQuote, setFeeQuote] = useState<FeeBreakdown | null>(null);
  const [docType, setDocType] = useState(DOCUMENT_TYPES[0]);
  const [formError, setFormError] = useState('');

  const availableLgas = useMemo(() => NIGERIA_STATES_LGAS[form.state] || [], [form.state]);

  // Keep LGA valid when state changes
  useEffect(() => {
    if (availableLgas.length > 0 && !availableLgas.includes(form.lga)) {
      setForm((prev) => ({ ...prev, lga: availableLgas[0] }));
    }
  }, [form.state, availableLgas, form.lga]);

  // Fetch live fee estimate
  useEffect(() => {
    apiRequest<FeeBreakdown>(
      `/api/vehicles/fee-quote?vehicleType=${encodeURIComponent(form.vehicleType)}&ownershipStatus=${encodeURIComponent(form.ownershipStatus)}`
    )
      .then(setFeeQuote)
      .catch(() => {});
  }, [form.vehicleType, form.ownershipStatus]);

  // Debounced live plate duplicate check
  useEffect(() => {
    const clean = form.plateNumber.trim();
    if (clean.length < 3) {
      setPlateCheck({ checking: false, available: null, reason: '' });
      return;
    }
    setPlateCheck({ checking: true, available: null, reason: 'Checking registry…' });
    const timer = setTimeout(() => {
      apiRequest<{ available: boolean; reason: string }>(
        `/api/vehicles/check-plate?plate=${encodeURIComponent(clean)}`
      )
        .then((res) => setPlateCheck({ checking: false, available: res.available, reason: res.reason }))
        .catch(() => setPlateCheck({ checking: false, available: null, reason: '' }));
    }, 350);
    return () => clearTimeout(timer);
  }, [form.plateNumber]);

  const update = (key: keyof RegistrationDraft, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleAddFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setFormError('Each document must be 5 MB or smaller.');
      return;
    }
    setFormError('');
    setForm((prev) => ({
      ...prev,
      pendingFiles: [...(prev.pendingFiles || []), { docType, file }],
    }));
    e.target.value = '';
  };

  const removeFile = (idx: number) => {
    setForm((prev) => ({
      ...prev,
      pendingFiles: (prev.pendingFiles || []).filter((_, i) => i !== idx),
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanNin = form.nin.replace(/\D/g, '');
    if (cleanNin.length !== 11) {
      setFormError('National Identification Number (NIN) must be exactly 11 digits.');
      return;
    }
    if (plateCheck.available === false) {
      setFormError(plateCheck.reason || 'This plate number is already registered.');
      return;
    }
    onSaveDraft({
      ...form,
      nin: cleanNin,
      plateNumber: form.plateNumber.trim().toUpperCase(),
      chassisNumber: form.chassisNumber.trim().toUpperCase(),
    });
    navigate('/register/confirm');
  };

  const inputClass =
    'w-full rounded-lg border border-[#d0d8d2] bg-white px-3.5 py-2.5 text-sm text-[#111d18] focus:border-[#0b4f3a] focus:outline-none focus:ring-2 focus:ring-[#0b4f3a]/15';
  const labelClass = 'block text-xs font-semibold text-slate-700 mb-1.5';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
      {/* Progress Steps */}
      <div className="mb-8 flex flex-wrap items-center gap-3 text-xs font-semibold">
        <span className="inline-flex items-center gap-2 rounded-full bg-[#0b4f3a] text-white px-3.5 py-1.5">
          1. Owner &amp; Vehicle Details
        </span>
        <span className="text-slate-400">→</span>
        <span className="inline-flex items-center gap-2 rounded-full bg-white border border-[#dfe5e0] text-slate-500 px-3.5 py-1.5">
          2. Review &amp; Confirm
        </span>
        <span className="text-slate-400">→</span>
        <span className="inline-flex items-center gap-2 rounded-full bg-white border border-[#dfe5e0] text-slate-500 px-3.5 py-1.5">
          3. Fee Payment
        </span>
        <span className="text-slate-400">→</span>
        <span className="inline-flex items-center gap-2 rounded-full bg-white border border-[#dfe5e0] text-slate-500 px-3.5 py-1.5">
          4. QR &amp; Driver ID
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form onSubmit={handleSubmit} className="lg:col-span-8 space-y-6">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-[#111d18]">
              Vehicle Owner Registration
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Provide accurate personal and vehicle details. You will review and confirm everything on the next screen
              before submitting.
            </p>
          </div>

          {formError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-medium text-rose-800">
              {formError}
            </div>
          )}

          {/* Section A: Personal Information */}
          <section className="bg-white rounded-2xl border border-[#dfe5e0] p-6 space-y-5 shadow-xs">
            <div className="flex items-center gap-2.5 pb-3 border-b border-[#edf1ee]">
              <div className="w-8 h-8 rounded-lg bg-[#0b4f3a]/10 text-[#0b4f3a] flex items-center justify-center">
                <User className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#111d18]">A. Personal Information</h2>
                <p className="text-xs text-slate-500">Protected under NDPA 2023. NIN is encrypted at rest.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className={labelClass}>1. Full Name *</label>
                <input
                  required
                  value={form.fullName}
                  onChange={(e) => update('fullName', e.target.value)}
                  placeholder="Surname Firstname Middlename"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>2. Gender *</label>
                <select value={form.gender} onChange={(e) => update('gender', e.target.value)} className={inputClass}>
                  {GENDERS.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelClass}>3. National Identification Number (NIN) *</label>
                <input
                  required
                  maxLength={11}
                  inputMode="numeric"
                  value={form.nin}
                  onChange={(e) => update('nin', e.target.value.replace(/\D/g, '').slice(0, 11))}
                  placeholder="11-digit NIN"
                  className={`${inputClass} font-mono-id`}
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  {form.nin.length}/11 digits · Validated via authorized channel sandbox.
                </p>
              </div>

              <div>
                <label className={labelClass}>4. Phone Number *</label>
                <input
                  required
                  type="tel"
                  value={form.phone}
                  onChange={(e) => update('phone', e.target.value)}
                  placeholder="08012345678"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Email Address (for receipt &amp; dashboard)</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => update('email', e.target.value)}
                  placeholder="owner@example.com"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>5. State of Residence *</label>
                <select value={form.state} onChange={(e) => update('state', e.target.value)} className={inputClass}>
                  {NIGERIA_STATES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelClass}>6. Local Government Area (LGA) *</label>
                <select value={form.lga} onChange={(e) => update('lga', e.target.value)} className={inputClass}>
                  {availableLgas.map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className={labelClass}>7. Contact / Residential Address *</label>
                <textarea
                  required
                  rows={2}
                  value={form.address}
                  onChange={(e) => update('address', e.target.value)}
                  placeholder="House number, street name, town/district"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>8. Marital Status *</label>
                <select
                  value={form.maritalStatus}
                  onChange={(e) => update('maritalStatus', e.target.value)}
                  className={inputClass}
                >
                  {MARITAL_STATUSES.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* Section B: Vehicle Information */}
          <section className="bg-white rounded-2xl border border-[#dfe5e0] p-6 space-y-5 shadow-xs">
            <div className="flex items-center gap-2.5 pb-3 border-b border-[#edf1ee]">
              <div className="w-8 h-8 rounded-lg bg-[#0b4f3a]/10 text-[#0b4f3a] flex items-center justify-center">
                <Car className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#111d18]">B. Vehicle Information</h2>
                <p className="text-xs text-slate-500">Plate numbers are validated against duplicates in real time.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>1. Vehicle Type *</label>
                <select
                  value={form.vehicleType}
                  onChange={(e) => update('vehicleType', e.target.value)}
                  className={inputClass}
                >
                  {VEHICLE_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelClass}>8. Ownership Status *</label>
                <select
                  value={form.ownershipStatus}
                  onChange={(e) => update('ownershipStatus', e.target.value)}
                  className={inputClass}
                >
                  {OWNERSHIP_STATUSES.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelClass}>2a. Vehicle Make *</label>
                <input
                  required
                  value={form.vehicleMake}
                  onChange={(e) => update('vehicleMake', e.target.value)}
                  placeholder="e.g. Toyota, Honda, Hyundai"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>2b. Vehicle Model *</label>
                <input
                  required
                  value={form.vehicleModel}
                  onChange={(e) => update('vehicleModel', e.target.value)}
                  placeholder="e.g. Corolla, Hiace, Accord"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>3. Vehicle Colour *</label>
                <select
                  value={form.vehicleColour}
                  onChange={(e) => update('vehicleColour', e.target.value)}
                  className={inputClass}
                >
                  {VEHICLE_COLOURS.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelClass}>4. Year of Manufacture *</label>
                <input
                  required
                  type="number"
                  min={1960}
                  max={new Date().getFullYear() + 1}
                  value={form.yearOfManufacture}
                  onChange={(e) => update('yearOfManufacture', e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>5. Vehicle Registration / Plate Number *</label>
                <input
                  required
                  value={form.plateNumber}
                  onChange={(e) => update('plateNumber', e.target.value.toUpperCase())}
                  placeholder="e.g. LND-412-XY"
                  className={`${inputClass} font-mono-id uppercase`}
                />
                {plateCheck.checking && (
                  <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-500">
                    <Loader2 className="w-3 h-3 animate-spin" /> Checking registry…
                  </p>
                )}
                {!plateCheck.checking && plateCheck.available === true && (
                  <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                    <CheckCircle2 className="w-3 h-3" /> {plateCheck.reason}
                  </p>
                )}
                {!plateCheck.checking && plateCheck.available === false && (
                  <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-rose-700">
                    <XCircle className="w-3 h-3" /> {plateCheck.reason}
                  </p>
                )}
              </div>

              <div>
                <label className={labelClass}>6. Chassis Number (VIN) *</label>
                <input
                  required
                  value={form.chassisNumber}
                  onChange={(e) => update('chassisNumber', e.target.value.toUpperCase())}
                  placeholder="e.g. 5TDGZRBH8NS219401"
                  className={`${inputClass} font-mono-id uppercase`}
                />
              </div>

              <div className="sm:col-span-2">
                <label className={labelClass}>7. Designated Driving Route *</label>
                <input
                  required
                  value={form.drivingRoute}
                  onChange={(e) => update('drivingRoute', e.target.value)}
                  placeholder="e.g. Ikeja – Oshodi – Victoria Island Corridor"
                  className={inputClass}
                />
              </div>
            </div>
          </section>

          {/* Supporting Documents (Additional Feature) */}
          <section className="bg-white rounded-2xl border border-[#dfe5e0] p-6 space-y-4 shadow-xs">
            <div className="flex items-center gap-2.5 pb-3 border-b border-[#edf1ee]">
              <div className="w-8 h-8 rounded-lg bg-[#b47b1e]/15 text-[#b47b1e] flex items-center justify-center">
                <Upload className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#111d18]">C. Supporting Documents (Optional)</h2>
                <p className="text-xs text-slate-500">
                  Upload proof of ownership, driver’s licence, or insurance (PDF, PNG, JPG up to 5 MB).
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
              <div className="flex-1">
                <label className={labelClass}>Document Type</label>
                <select value={docType} onChange={(e) => setDocType(e.target.value)} className={inputClass}>
                  {DOCUMENT_TYPES.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <label className="inline-flex items-center justify-center gap-2 rounded-lg border-2 border-dashed border-[#0b4f3a]/40 hover:border-[#0b4f3a] bg-emerald-50/40 text-[#0b4f3a] px-5 py-2.5 text-sm font-semibold cursor-pointer transition">
                <Upload className="w-4 h-4" />
                Attach File
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp"
                  onChange={handleAddFile}
                  className="hidden"
                />
              </label>
            </div>

            {(form.pendingFiles?.length ?? 0) > 0 && (
              <ul className="divide-y divide-[#edf1ee] rounded-xl border border-[#dfe5e0] bg-[#fafbfa]">
                {form.pendingFiles!.map((item, idx) => (
                  <li key={idx} className="px-4 py-2.5 flex items-center justify-between text-xs gap-3">
                    <div className="truncate">
                      <span className="font-bold text-[#111d18]">{item.docType}:</span>{' '}
                      <span className="text-slate-600">{item.file.name}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFile(idx)}
                      className="text-rose-600 hover:text-rose-800 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <button
            type="submit"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#0b4f3a] hover:bg-[#073628] text-white px-8 py-3.5 text-sm font-bold shadow-sm transition cursor-pointer"
          >
            Review &amp; Confirm Registration
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* Live Fee Estimate Sidebar */}
        <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
          <div className="bg-white rounded-2xl border border-[#dfe5e0] overflow-hidden shadow-xs">
            <div className="bg-[#0b4f3a] text-white px-5 py-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-200">
                Live Fee Assessment
              </p>
              <h3 className="text-lg font-bold mt-0.5">
                {feeQuote ? formatNaira(feeQuote.total) : 'Calculating…'}
              </h3>
              <p className="text-xs text-emerald-100/90 mt-0.5">
                {form.vehicleType} · {form.ownershipStatus}
              </p>
            </div>
            <div className="p-5 space-y-3 text-xs">
              {feeQuote?.items.map((item, idx) => (
                <div key={idx} className="flex items-start justify-between gap-3">
                  <span className="text-slate-600">{item.label}</span>
                  <span className="font-mono-id font-semibold text-[#111d18] shrink-0">
                    {formatNaira(item.amount)}
                  </span>
                </div>
              ))}
              <div className="pt-3 mt-3 border-t border-[#dfe5e0] flex items-center justify-between text-sm font-bold">
                <span>Total Payable</span>
                <span className="font-mono-id text-[#0b4f3a]">
                  {feeQuote ? formatNaira(feeQuote.total) : '—'}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-5 space-y-2 text-xs text-emerald-950">
            <div className="flex items-center gap-2 font-bold text-[#0b4f3a]">
              <ShieldCheck className="w-4 h-4" />
              Data Protection Guarantee
            </div>
            <p className="leading-relaxed text-emerald-900/80">
              Your NIN is encrypted using AES-256-GCM before storage and is never printed on your QR code or displayed
              to unauthorized members of the public.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
