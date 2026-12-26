import type { ReactNode } from 'react';

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="empty-state">
      <div>{icon}</div>
      <h4>{title}</h4>
      <p style={{ margin: '0 auto 14px', maxWidth: 420 }}>{description}</p>
      {action}
    </div>
  );
}

export function LoadingPanel({ label = 'Loading data…' }: { label?: string }) {
  return (
    <div className="empty-state" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10 }}>
      <span className="spinner" />
      <span>{label}</span>
    </div>
  );
}
