import { CheckCircle2, Printer, ShieldCheck } from 'lucide-react';
import type { PaymentRecord, Registration } from '../types';
import { formatDateTime, formatNaira } from '../lib/format';

interface PaymentReceiptProps {
  payment: PaymentRecord;
  registration: Registration;
  showPrintButton?: boolean;
}

export function PaymentReceipt({ payment, registration, showPrintButton = true }: PaymentReceiptProps) {
  const items = payment.fee_breakdown?.items || [];

  return (
    <div className="print-card bg-white rounded-2xl border border-[#dfe5e0] overflow-hidden shadow-xs">
      <div className="bg-[#0b4f3a] text-white px-6 py-5 flex flex-wrap items-center justify-between gap-4 border-b-4 border-[#b47b1e]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-emerald-200" />
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-[0.14em] text-emerald-200 font-semibold">
              Official Electronic Receipt
            </p>
            <h3 className="text-lg font-bold">VREG ID Payment Receipt</h3>
          </div>
        </div>
        <div className="text-left sm:text-right">
          <p className="text-[11px] text-emerald-200 uppercase">Receipt Number</p>
          <p className="font-mono-id text-sm font-bold">{payment.receipt_number || 'PENDING'}</p>
        </div>
      </div>

      <div className="p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#edf1ee]">
          <div className="flex items-center gap-2.5 text-emerald-700">
            <CheckCircle2 className="w-6 h-6" />
            <div>
              <p className="text-sm font-bold">Payment Verified &amp; Confirmed</p>
              <p className="text-xs text-slate-500">
                Processed via {payment.gateway.toUpperCase()} ({payment.method || 'Online'}) · Sandbox Test Mode
              </p>
            </div>
          </div>
          <p className="text-2xl font-extrabold text-[#0b4f3a] font-mono-id">
            {formatNaira(payment.amount)}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-xs text-slate-500 font-medium">Payer / Owner</p>
            <p className="font-semibold text-[#111d18]">{registration.full_name}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Registration Reference</p>
            <p className="font-mono-id font-semibold text-[#111d18]">{registration.reg_ref}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Vehicle &amp; Plate</p>
            <p className="font-semibold text-[#111d18]">
              {registration.plate_number} · {registration.vehicle_make} {registration.vehicle_model}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Driver Identification Code</p>
            <p className="font-mono-id font-semibold text-[#0b4f3a]">{registration.driver_code}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Transaction Reference</p>
            <p className="font-mono-id text-xs font-medium text-[#111d18]">{payment.payment_ref}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Date Paid</p>
            <p className="font-medium text-[#111d18]">{formatDateTime(payment.paid_at || payment.created_at)}</p>
          </div>
        </div>

        {items.length > 0 && (
          <div className="rounded-xl border border-[#dfe5e0] overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-[#f5f7f5] text-slate-600 text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-2.5 text-left font-semibold">Fee Description</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Amount (NGN)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf1ee]">
                {items.map((item, idx) => (
                  <tr key={idx}>
                    <td className="px-4 py-2.5 text-[#111d18]">{item.label}</td>
                    <td className="px-4 py-2.5 text-right font-mono-id font-medium">{formatNaira(item.amount)}</td>
                  </tr>
                ))}
                <tr className="bg-[#f5f7f5] font-bold">
                  <td className="px-4 py-3 text-[#111d18]">Total Paid</td>
                  <td className="px-4 py-3 text-right font-mono-id text-[#0b4f3a]">{formatNaira(payment.amount)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-slate-500">
          <span>Gateway Ref: <strong className="font-mono-id text-slate-700">{payment.gateway_ref}</strong></span>
          {showPrintButton && (
            <button
              type="button"
              onClick={() => window.print()}
              className="no-print inline-flex items-center gap-2 rounded-lg bg-[#0b4f3a] hover:bg-[#073628] text-white px-4 py-2 text-xs font-semibold transition cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Receipt
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
