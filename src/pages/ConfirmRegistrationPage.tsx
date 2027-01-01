import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Edit3, Loader2, ShieldCheck, FileText } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatNaira } from '../lib/format';
import type { FeeBreakdown, Registration, RegistrationDraft } from '../types';

interface ConfirmRegistrationPageProps {
  draft: RegistrationDraft | null;
  onClearDraft: () => void;
}

export function ConfirmRegistrationPage({ draft, onClearDraft }: ConfirmRegistrationPageProps) {
  const navigate = useNavigate();
  const [accuracyConfirmed, setAccuracyConfirmed] = useState(false);
  const [ndpaConsent, setNdpaConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!draft) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-extrabold text-[#111d18]">No registration draft found</h1>
        <p className="text-sm text-slate-600">
          Please complete the vehicle owner registration form first so you can review your details here.
        </p>
        <Link
          to="/register"
          className="inline-flex items-center gap-2 rounded-xl bg-[#0b4f3a] text-white px-6 py-3 text-sm font-bold"
        >
          Go to Vehicle Registration
        </Link>
      </div>
    );
  }

  const handleSubmit = async () => {
    if (!accuracyConfirmed || !ndpaConsent) {
      setError('Please check both confirmation boxes before submitting.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const payload = {
        fullName: draft.fullName,
        gender: draft.gender,
        nin: draft.nin,
        phone: draft.phone,
        email: draft.email,
        state: draft.state,
        lga: draft.lga,
        address: draft.address,
        maritalStatus: draft.maritalStatus,
        vehicleType: draft.vehicleType,
        vehicleMake: draft.vehicleMake,
        vehicleModel: draft.vehicleModel,
        vehicleColour: draft.vehicleColour,
        yearOfManufacture: Number(draft.yearOfManufacture),
        plateNumber: draft.plateNumber,
        chassisNumber: draft.chassisNumber,
        drivingRoute: draft.drivingRoute,
        ownershipStatus: draft.ownershipStatus,
        accuracyConfirmed: true,
        ndpaConsent: true,
      };

      const res = await apiRequest<{
        registration: Registration;
        feeBreakdown: FeeBreakdown;
      }>('/api/vehicles', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      // Upload attached documents sequentially
      if (draft.pendingFiles && draft.pendingFiles.length > 0) {
        for (const item of draft.pendingFiles) {
          const fd = new FormData();
          fd.append('docType', item.docType);
          fd.append('file', item.file);
          await apiRequest(`/api/vehicles/${encodeURIComponent(res.registration.reg_ref)}/documents`, {
            method: 'POST',
            body: fd,
          });
        }
      }

      onClearDraft();
      navigate(`/payment/${encodeURIComponent(res.registration.reg_ref)}`, {
        state: { justSubmitted: true, estimatedFee: formatNaira(res.feeBreakdown.total) },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit registration.');
    } finally {
      setSubmitting(false);
    }
  };

  const personalRows: [string, string][] = [
    ['Full Name', draft.fullName],
    ['Gender', draft.gender],
    ['NIN (masked preview)', `*******${draft.nin.slice(-4)}`],
    ['Phone Number', draft.phone],
    ['Email Address', draft.email || 'Not provided'],
    ['State / LGA', `${draft.lga}, ${draft.state}`],
    ['Residential Address', draft.address],
    ['Marital Status', draft.maritalStatus],
  ];

  const vehicleRows: [string, string][] = [
    ['Vehicle Type', draft.vehicleType],
    ['Make & Model', `${draft.vehicleMake} ${draft.vehicleModel}`],
    ['Colour', draft.vehicleColour],
    ['Year of Manufacture', draft.yearOfManufacture],
    ['Plate Number', draft.plateNumber],
    ['Chassis Number (VIN)', draft.chassisNumber],
    ['Driving Route', draft.drivingRoute],
    ['Ownership Status', draft.ownershipStatus],
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-800 px-3 py-1">
          <CheckCircle2 className="w-3.5 h-3.5" /> 1. Details Entered
        </span>
        <span className="text-slate-400">→</span>
        <span className="inline-flex items-center gap-2 rounded-full bg-[#0b4f3a] text-white px-3.5 py-1.5">
          2. Review &amp; Confirm
        </span>
        <span className="text-slate-400">→</span>
        <span className="inline-flex items-center gap-2 rounded-full bg-white border border-[#dfe5e0] text-slate-500 px-3.5 py-1.5">
          3. Fee Payment
        </span>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#111d18]">
            Confirm Registration Details
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Review every field carefully. Submitting generates your unique Registration Reference and Driver ID Code.
          </p>
        </div>
        <Link
          to="/register"
          className="inline-flex items-center gap-2 rounded-lg border border-[#d0d8d2] bg-white hover:border-[#0b4f3a] px-4 py-2 text-xs font-bold text-[#111d18] transition"
        >
          <Edit3 className="w-3.5 h-3.5" />
          Edit Information
        </Link>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-medium text-rose-800">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-[#dfe5e0] overflow-hidden">
          <div className="bg-[#f5f7f5] px-5 py-3 border-b border-[#dfe5e0]">
            <h2 className="text-sm font-bold text-[#0b4f3a]">Personal Information</h2>
          </div>
          <dl className="divide-y divide-[#edf1ee] text-sm">
            {personalRows.map(([k, v]) => (
              <div key={k} className="px-5 py-3 flex justify-between gap-4">
                <dt className="text-slate-500 text-xs font-medium">{k}</dt>
                <dd className="font-semibold text-[#111d18] text-right">{v}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="bg-white rounded-2xl border border-[#dfe5e0] overflow-hidden">
          <div className="bg-[#f5f7f5] px-5 py-3 border-b border-[#dfe5e0]">
            <h2 className="text-sm font-bold text-[#0b4f3a]">Vehicle Information</h2>
          </div>
          <dl className="divide-y divide-[#edf1ee] text-sm">
            {vehicleRows.map(([k, v]) => (
              <div key={k} className="px-5 py-3 flex justify-between gap-4">
                <dt className="text-slate-500 text-xs font-medium">{k}</dt>
                <dd className={`font-semibold text-[#111d18] text-right ${k.includes('Plate') || k.includes('Chassis') ? 'font-mono-id' : ''}`}>
                  {v}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {(draft.pendingFiles?.length ?? 0) > 0 && (
        <div className="bg-white rounded-2xl border border-[#dfe5e0] p-5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-[#0b4f3a]" /> Documents Queued for Upload
          </h3>
          <div className="flex flex-wrap gap-2">
            {draft.pendingFiles!.map((f, i) => (
              <span
                key={i}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#f5f7f5] border border-[#dfe5e0] px-3 py-1.5 text-xs font-medium"
              >
                <strong>{f.docType}:</strong> {f.file.name}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Required Confirmations */}
      <div className="bg-white rounded-2xl border border-[#dfe5e0] p-6 space-y-4">
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={accuracyConfirmed}
            onChange={(e) => setAccuracyConfirmed(e.target.checked)}
            className="mt-1 h-4 w-4 accent-[#0b4f3a]"
          />
          <span className="text-sm text-slate-700 leading-relaxed">
            I hereby confirm that all personal, ownership, and vehicle information submitted above is{' '}
            <strong>true, accurate, and verifiable</strong>.
          </span>
        </label>

        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={ndpaConsent}
            onChange={(e) => setNdpaConsent(e.target.checked)}
            className="mt-1 h-4 w-4 accent-[#0b4f3a]"
          />
          <span className="text-sm text-slate-700 leading-relaxed">
            I consent to the encrypted processing of my registration data (including NIN) in accordance with the{' '}
            <strong>Nigeria Data Protection Act (NDPA) 2023</strong> for vehicle identification and verification.
          </span>
        </label>

        <div className="pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#edf1ee]">
          <Link
            to="/register"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-[#0b4f3a]"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Edit
          </Link>
          <button
            type="button"
            disabled={submitting}
            onClick={handleSubmit}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0b4f3a] hover:bg-[#073628] text-white px-7 py-3 text-sm font-bold transition cursor-pointer disabled:opacity-60"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
            Submit Registration &amp; Proceed to Payment
          </button>
        </div>
      </div>
    </div>
  );
}
