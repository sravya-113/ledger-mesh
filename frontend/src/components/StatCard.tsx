import type { ReactNode } from 'react';

interface StatCardProps {
  label: string;
  value: string | number;
  meta?: string;
  icon: ReactNode;
}

export function StatCard({ label, value, meta, icon }: StatCardProps) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{label}</span>
        <span className="stat-icon">{icon}</span>
      </div>
      <div className="stat-value">{value}</div>
      {meta && <div className="stat-meta">{meta}</div>}
    </div>
  );
}
