import { X, Lock, ShieldCheck, EyeOff, FileText } from 'lucide-react';

interface NdpaModalProps {
  open: boolean;
  onClose: () => void;
}

export function NdpaModal({ open, onClose }: NdpaModalProps) {
  if (!open) return null;

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div className="bg-white rounded-2xl border border-[#dfe5e0] w-full max-w-lg shadow-xl overflow-hidden">
        <div className="bg-[#0b4f3a] text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Lock className="w-5 h-5 text-emerald-200" />
            <h2 className="text-base font-bold">NDPA 2023 Data Protection &amp; Privacy Notice</h2>
          </div>
          <button type="button" onClick={onClose} className="text-white/80 hover:text-white p-1 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-sm text-slate-700 max-h-[75vh] overflow-y-auto">
          <p>
            This Vehicle Registration &amp; Driver Identification platform is designed in alignment with the{' '}
            <strong>Nigeria Data Protection Act (NDPA) 2023</strong> to safeguard sensitive personal data including
            National Identification Numbers (NIN), phone numbers, addresses, and vehicle ownership documents.
          </p>

          <div className="space-y-3">
            <div className="flex items-start gap-3 rounded-xl bg-[#f5f7f5] p-3.5 border border-[#dfe5e0]">
              <ShieldCheck className="w-5 h-5 text-[#0b4f3a] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#111d18]">Encryption at Rest &amp; Signed QR Codes</p>
                <p className="text-xs text-slate-600 mt-0.5">
                  Submitted NINs are encrypted with AES-256-GCM before storage. QR codes carry only an HMAC-SHA256
                  signed reference token—never raw NIN or residential addresses.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl bg-[#f5f7f5] p-3.5 border border-[#dfe5e0]">
              <EyeOff className="w-5 h-5 text-[#0b4f3a] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#111d18]">Role-Based Access &amp; Public Masking</p>
                <p className="text-xs text-slate-600 mt-0.5">
                  Public verification lookups only show non-sensitive registration status, plate number, and vehicle
                  make/model. Sensitive records require authenticated officer or admin permissions.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl bg-[#f5f7f5] p-3.5 border border-[#dfe5e0]">
              <FileText className="w-5 h-5 text-[#0b4f3a] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#111d18]">Authorized NIN Channel &amp; Audit Trail</p>
                <p className="text-xs text-slate-600 mt-0.5">
                  Every NIN reveal, approval, suspension, and QR scan is permanently recorded in the audit trail.
                  This local build uses sandbox adapters for NIN verification and payment gateways.
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-lg bg-[#0b4f3a] hover:bg-[#073628] text-white py-2.5 text-sm font-semibold transition cursor-pointer"
          >
            Understood
          </button>
        </div>
      </div>
    </div>
  );
}
