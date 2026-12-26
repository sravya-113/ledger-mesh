import { CheckCircle2, Circle, XCircle, ArrowRight } from 'lucide-react';
import type { Transaction } from '../types/api';
import { formatTimestamp } from '../utils/money';

const HAPPY_STEPS = ['PENDING', 'RESERVING', 'RESERVED', 'SETTLING', 'COMPLETED'];

export function LifecycleTimeline({ tx }: { tx: Transaction }) {
  if (tx.transaction_type === 'DEPOSIT' || tx.transaction_type === 'WITHDRAWAL') {
    return (
      <div className="saga-stepper">
        <span className="saga-step done">
          <CheckCircle2 size={14} />
          {tx.transaction_type} POSTED ({tx.status})
        </span>
      </div>
    );
  }

  const visited = new Set(tx.events.map((e) => e.to_status));
  visited.add(tx.status);

  const isFailed = tx.status === 'FAILED' || tx.status === 'EXPIRED';
  const showReleasing = visited.has('RELEASING') || tx.status === 'RELEASING';

  const steps = showReleasing
    ? ['PENDING', 'RESERVING', 'RESERVED', 'SETTLING', 'RELEASING', tx.status === 'EXPIRED' ? 'EXPIRED' : 'FAILED']
    : isFailed
      ? ['PENDING', 'RESERVING', tx.status]
      : HAPPY_STEPS;

  const currentIdx = steps.indexOf(tx.status);

  return (
    <div>
      <div className="saga-stepper">
        {steps.map((step, idx) => {
          let cls = 'saga-step';
          let icon = <Circle size={13} />;
          if (step === 'FAILED' || step === 'EXPIRED') {
            cls += ' failed';
            icon = <XCircle size={13} />;
          } else if (tx.status === 'COMPLETED' || idx < currentIdx) {
            cls += ' done';
            icon = <CheckCircle2 size={13} />;
          } else if (idx === currentIdx) {
            cls += ' active';
            icon = <span className="spinner" style={{ width: 12, height: 12 }} />;
          }
          return (
            <span key={step} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <span className={cls}>
                {icon}
                {step}
              </span>
              {idx < steps.length - 1 && <ArrowRight size={13} color="#94a3b8" />}
            </span>
          );
        })}
      </div>

      {tx.events.length > 0 && (
        <div className="event-list">
          {tx.events.map((ev) => (
            <div key={ev.id} className="event-row">
              <div>
                <div style={{ fontWeight: 600, fontSize: 13 }}>
                  {ev.event_type}{' '}
                  <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>
                    ({ev.from_status ?? 'START'} → {ev.to_status})
                  </span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                  Source: <span className="mono">{ev.source}</span>
                  {typeof ev.details?.reason === 'string' && ` · ${ev.details.reason}`}
                </div>
              </div>
              <div className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                {formatTimestamp(ev.created_at)}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
