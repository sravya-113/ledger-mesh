import { useCallback, useEffect, useState } from 'react';
import { Activity, AlertCircle, CheckCircle2, Database, Inbox, RefreshCw, Server, XCircle } from 'lucide-react';
import { transactionApi, walletApi } from '../api/client';
import type { TransactionOpsStatus, WalletOpsStatus } from '../types/api';
import { formatMoney, formatTimestamp, shortId } from '../utils/money';
import { StatusBadge } from '../components/StatusBadge';
import { StatCard } from '../components/StatCard';
import { LoadingPanel } from '../components/EmptyState';

export function SystemOpsPage() {
  const [walletOps, setWalletOps] = useState<WalletOpsStatus | null>(null);
  const [txOps, setTxOps] = useState<TransactionOpsStatus | null>(null);
  const [walletErr, setWalletErr] = useState<string | null>(null);
  const [txErr, setTxErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadStatus = useCallback(async () => {
    const [wRes, tRes] = await Promise.allSettled([walletApi.opsStatus(), transactionApi.opsStatus()]);
    if (wRes.status === 'fulfilled') {
      setWalletOps(wRes.value);
      setWalletErr(null);
    } else {
      setWalletErr(wRes.reason instanceof Error ? wRes.reason.message : 'Wallet Service unreachable');
    }
    if (tRes.status === 'fulfilled') {
      setTxOps(tRes.value);
      setTxErr(null);
    } else {
      setTxErr(tRes.reason instanceof Error ? tRes.reason.message : 'Transaction Service unreachable');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadStatus();
    const id = window.setInterval(loadStatus, 4000);
    return () => window.clearInterval(id);
  }, [loadStatus]);

  if (loading) return <LoadingPanel label="Querying live service telemetry…" />;

  const totalPendingOutbox = (walletOps?.outbox_pending ?? 0) + (txOps?.outbox_pending ?? 0);
  const totalFailedOutbox = (walletOps?.outbox_failed ?? 0) + (txOps?.outbox_failed ?? 0);
  const totalDlq = (walletOps?.dlq_count ?? 0) + (txOps?.dlq_count ?? 0);
  const totalDuplicates = (walletOps?.inbox_duplicates ?? 0) + (txOps?.inbox_duplicates ?? 0);
  const allWorkers = [...(walletOps?.workers ?? []), ...(txOps?.workers ?? [])];

  return (
    <div style={{ display: 'grid', gap: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
          Auto-refreshing every 4s from real <span className="mono">/api/v1/ops/status</span> endpoints. No synthetic metrics.
        </span>
        <button type="button" className="btn btn-secondary btn-sm" onClick={loadStatus}>
          <RefreshCw size={14} /> Refresh Now
        </button>
      </div>

      {(walletErr || txErr) && (
        <div className="alert alert-error">
          <AlertCircle size={17} />
          <div>
            {walletErr && <div>Wallet Service: {walletErr}</div>}
            {txErr && <div>Transaction Service: {txErr}</div>}
          </div>
        </div>
      )}

      <div className="grid-stats">
        <StatCard
          label="Pending Outbox Events"
          value={totalPendingOutbox}
          meta={`Failed: ${totalFailedOutbox}`}
          icon={<Inbox size={17} />}
        />
        <StatCard
          label="Dead-Letter Events (DLQ)"
          value={totalDlq}
          meta="Across commands & events DLQ"
          icon={<AlertCircle size={17} color={totalDlq > 0 ? '#dc2626' : '#059669'} />}
        />
        <StatCard
          label="Active Reservations"
          value={walletOps?.active_reservations ?? 0}
          meta="Held funds awaiting settlement/release"
          icon={<Activity size={17} />}
        />
        <StatCard
          label="Stuck Transactions"
          value={txOps?.stuck_transactions_count ?? 0}
          meta="In-flight beyond recovery threshold"
          icon={<Server size={17} />}
        />
        <StatCard
          label="Inbox Duplicates Caught"
          value={totalDuplicates}
          meta="Deduplicated Kafka redeliveries"
          icon={<CheckCircle2 size={17} color="#059669" />}
        />
      </div>

      {/* Service Health Cards */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Wallet Service</h2>
              <p className="card-description">Exclusive owner of <span className="mono">wallet_db</span></p>
            </div>
            {walletOps?.db_ready ? (
              <span className="badge badge-success"><CheckCircle2 size={12} /> READY</span>
            ) : (
              <span className="badge badge-danger"><XCircle size={12} /> DOWN</span>
            )}
          </div>
          <div className="kv-grid">
            <div className="kv-item">
              <span>Database (wallet_db)</span>
              <strong>{walletOps?.db_ready ? 'Connected' : 'Unavailable'}</strong>
            </div>
            <div className="kv-item">
              <span>Kafka Config</span>
              <strong>{walletOps?.kafka_configured ? 'Configured' : 'Missing'}</strong>
            </div>
            <div className="kv-item">
              <span>Outbox Published</span>
              <strong className="mono">{walletOps?.outbox_published ?? '—'}</strong>
            </div>
            <div className="kv-item">
              <span>Outbox Pending / Processing</span>
              <strong className="mono">
                {walletOps ? `${walletOps.outbox_pending} / ${walletOps.outbox_processing}` : '—'}
              </strong>
            </div>
            <div className="kv-item">
              <span>Inbox Processed</span>
              <strong className="mono">{walletOps?.inbox_processed ?? '—'}</strong>
            </div>
            <div className="kv-item">
              <span>DLQ Count</span>
              <strong className="mono">{walletOps?.dlq_count ?? '—'}</strong>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Transaction Service</h2>
              <p className="card-description">Exclusive owner of <span className="mono">transaction_db</span></p>
            </div>
            {txOps?.db_ready ? (
              <span className="badge badge-success"><CheckCircle2 size={12} /> READY</span>
            ) : (
              <span className="badge badge-danger"><XCircle size={12} /> DOWN</span>
            )}
          </div>
          <div className="kv-grid">
            <div className="kv-item">
              <span>Database (transaction_db)</span>
              <strong>{txOps?.db_ready ? 'Connected' : 'Unavailable'}</strong>
            </div>
            <div className="kv-item">
              <span>Wallet Service Link</span>
              <strong>{txOps?.wallet_service_ready ? 'Reachable' : 'Unreachable'}</strong>
            </div>
            <div className="kv-item">
              <span>Outbox Published</span>
              <strong className="mono">{txOps?.outbox_published ?? '—'}</strong>
            </div>
            <div className="kv-item">
              <span>Outbox Pending / Processing</span>
              <strong className="mono">
                {txOps ? `${txOps.outbox_pending} / ${txOps.outbox_processing}` : '—'}
              </strong>
            </div>
            <div className="kv-item">
              <span>Inbox Processed</span>
              <strong className="mono">{txOps?.inbox_processed ?? '—'}</strong>
            </div>
            <div className="kv-item">
              <span>DLQ Count</span>
              <strong className="mono">{txOps?.dlq_count ?? '—'}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Worker Heartbeats */}
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Background Worker Heartbeats</h2>
            <p className="card-description">Live outbox publishers, Kafka consumers, expiry, and recovery workers</p>
          </div>
          <Database size={17} color="#64748b" />
        </div>
        {allWorkers.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No worker heartbeats recorded yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Worker</th>
                  <th>Status</th>
                  <th>Details</th>
                  <th>Last Heartbeat</th>
                </tr>
              </thead>
              <tbody>
                {allWorkers.map((w) => (
                  <tr key={w.worker_name}>
                    <td className="mono" style={{ fontWeight: 600 }}>{w.worker_name}</td>
                    <td><StatusBadge status={w.status} /></td>
                    <td className="mono" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      {JSON.stringify(w.details)}
                    </td>
                    <td className="mono" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {formatTimestamp(w.last_seen_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Active Reservations */}
      {walletOps && walletOps.active_reservation_items.length > 0 && (
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Active Fund Reservations</h2>
              <p className="card-description">Currently held funds awaiting settlement or expiration</p>
            </div>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Reservation ID</th>
                  <th>Transaction ID</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Expires At</th>
                </tr>
              </thead>
              <tbody>
                {walletOps.active_reservation_items.map((r) => (
                  <tr key={r.id}>
                    <td className="mono">{shortId(r.id)}</td>
                    <td className="mono">{shortId(r.transaction_id)}</td>
                    <td className="mono">{formatMoney(r.amount_minor, r.currency)}</td>
                    <td><StatusBadge status={r.status} /></td>
                    <td className="mono" style={{ fontSize: 12 }}>{formatTimestamp(r.expires_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* DLQ & Failures */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Recent Dead-Letter Queue Events</h2>
              <p className="card-description">Unprocessable or exhausted Kafka messages</p>
            </div>
          </div>
          {[...(walletOps?.recent_dlq ?? []), ...(txOps?.recent_dlq ?? [])].length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>Zero dead-lettered messages. Both consumers are clean.</p>
          ) : (
            <div className="event-list">
              {[...(walletOps?.recent_dlq ?? []), ...(txOps?.recent_dlq ?? [])].map((d) => (
                <div key={d.id} className="event-row">
                  <div>
                    <div className="mono" style={{ fontWeight: 600, fontSize: 12.5 }}>
                      {d.event_type ?? 'UNKNOWN'} ({d.topic})
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--danger)', marginTop: 2 }}>{d.error_message}</div>
                  </div>
                  <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {formatTimestamp(d.created_at)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Stuck Transactions</h2>
              <p className="card-description">In-flight Sagas awaiting recovery</p>
            </div>
          </div>
          {(txOps?.stuck_transactions ?? []).length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No stuck transactions detected.</p>
          ) : (
            <div className="event-list">
              {(txOps?.stuck_transactions ?? []).map((tx) => (
                <div key={tx.id} className="event-row">
                  <div>
                    <div className="mono" style={{ fontWeight: 600 }}>{shortId(tx.id, 12)}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {formatMoney(tx.amount_minor, tx.currency)}
                    </div>
                  </div>
                  <StatusBadge status={tx.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
