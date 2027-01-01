export function formatNaira(amount: number): string {
  return `₦${Number(amount || 0).toLocaleString('en-NG')}`;
}

export function formatDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-NG', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-NG', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function roleLabel(role?: string): string {
  switch (role) {
    case 'admin':
      return 'System Admin';
    case 'registration_officer':
      return 'Registration Officer';
    case 'enforcement_officer':
      return 'Enforcement Officer';
    case 'owner':
      return 'Vehicle Owner';
    default:
      return 'Public Visitor';
  }
}

export function statusLabel(status: string): string {
  switch (status) {
    case 'ACTIVE':
      return 'Active & Verified';
    case 'PAYMENT_CONFIRMED':
      return 'Payment Confirmed';
    case 'PENDING_PAYMENT':
      return 'Pending Payment';
    case 'EXPIRED':
      return 'Expired';
    case 'SUSPENDED':
      return 'Suspended';
    case 'REJECTED':
      return 'Rejected';
    case 'INVALID':
      return 'Invalid / Not Found';
    default:
      return status.replace(/_/g, ' ');
  }
}
