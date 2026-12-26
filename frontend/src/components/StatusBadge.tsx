interface StatusBadgeProps {
  status: string;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const s = status.toUpperCase();
  let cls = 'badge-neutral';
  if (['COMPLETED', 'ACTIVE', 'HEALTHY', 'PUBLISHED', 'PROCESSED', 'SETTLED', 'CREDIT'].includes(s)) {
    cls = 'badge-success';
  } else if (['PENDING', 'RESERVING', 'RESERVED', 'SETTLING', 'RELEASING', 'PROCESSING', 'FROZEN'].includes(s)) {
    cls = 'badge-warning';
  } else if (['FAILED', 'EXPIRED', 'CLOSED', 'DEAD_LETTERED', 'STOPPED', 'DEBIT'].includes(s)) {
    cls = 'badge-danger';
  } else if (['TRANSFER', 'DEPOSIT', 'WITHDRAWAL', 'REVERSAL'].includes(s)) {
    cls = 'badge-info';
  }
  return <span className={`badge ${cls}`}>{s}</span>;
}
