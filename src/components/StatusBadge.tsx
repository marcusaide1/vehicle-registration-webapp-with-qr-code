import { CheckCircle2, Clock, AlertTriangle, XCircle, ShieldAlert, Ban } from 'lucide-react';
import { statusLabel } from '../lib/format';

interface StatusBadgeProps {
  status: string;
  size?: 'sm' | 'md' | 'lg';
}

export function StatusBadge({ status, size = 'md' }: StatusBadgeProps) {
  const styles: Record<string, { wrap: string; Icon: typeof CheckCircle2 }> = {
    ACTIVE: {
      wrap: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      Icon: CheckCircle2,
    },
    PAYMENT_CONFIRMED: {
      wrap: 'bg-sky-50 text-sky-800 border-sky-200',
      Icon: Clock,
    },
    PENDING_PAYMENT: {
      wrap: 'bg-amber-50 text-amber-800 border-amber-200',
      Icon: AlertTriangle,
    },
    EXPIRED: {
      wrap: 'bg-orange-50 text-orange-800 border-orange-200',
      Icon: ShieldAlert,
    },
    SUSPENDED: {
      wrap: 'bg-rose-50 text-rose-800 border-rose-200',
      Icon: Ban,
    },
    REJECTED: {
      wrap: 'bg-red-50 text-red-800 border-red-200',
      Icon: XCircle,
    },
    INVALID: {
      wrap: 'bg-red-50 text-red-800 border-red-300',
      Icon: XCircle,
    },
    PAID: {
      wrap: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      Icon: CheckCircle2,
    },
    FAILED: {
      wrap: 'bg-rose-50 text-rose-800 border-rose-200',
      Icon: XCircle,
    },
  };

  const config = styles[status] || {
    wrap: 'bg-slate-100 text-slate-700 border-slate-200',
    Icon: Clock,
  };
  const { Icon } = config;
  const sizeClass =
    size === 'sm'
      ? 'text-[11px] px-2 py-0.5 gap-1'
      : size === 'lg'
        ? 'text-sm px-3.5 py-1.5 gap-2 font-semibold'
        : 'text-xs px-2.5 py-1 gap-1.5';

  return (
    <span className={`inline-flex items-center rounded-full border font-medium whitespace-nowrap ${config.wrap} ${sizeClass}`}>
      <Icon className={size === 'lg' ? 'w-4 h-4' : 'w-3.5 h-3.5'} />
      <span>{statusLabel(status)}</span>
    </span>
  );
}
