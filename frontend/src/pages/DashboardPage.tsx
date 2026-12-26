import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  RefreshCw,
  Wallet as WalletIcon,
  XCircle,
} from 'lucide-react';
import { transactionApi, walletApi } from '../api/client';
import type { Transaction, TransactionSummary, Wallet } from '../types/api';
import { formatMoney, formatTimestamp, shortId } from '../utils/money';
import { StatCard } from '../components/StatCard';
import { StatusBadge } from '../components/StatusBadge';
import { EmptyState, LoadingPanel } from '../components/EmptyState';
import type { PageKey } from '../components/Layout';

export function DashboardPage({ onNavigate }: { onNavigate: (p: PageKey) => void }) {
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [summary, setSummary] = useState<TransactionSummary | null>(null);
  const [recentTx, setRecentTx] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const [wRes, sRes, tRes] = await Promise.all([
        walletApi.listWallets({ limit: 100 }),
        transactionApi.summary(),
        transactionApi.listTransactions({ limit: 8 }),
      ]);
      setWallets(wRes.items);
      setSummary(sRes);
      setRecentTx(tRes.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const id = window.setInterval(loadData, 5000);
    return () => window.clearInterval(id);
  }, [loadData]);

  if (loading) return <LoadingPanel label="Loading live dashboard metrics…" />;

  // Never combine different currencies into a single balance figure!
  const availableByCurrency = wallets.reduce<Record<string, number>>((acc, w) => {
    acc[w.currency] = (acc[w.currency] ?? 0) + w.available_balance_minor;
    return acc;
  }, {});
  const reservedByCurrency = wallets.reduce<Record<string, number>>((acc, w) => {
    acc[w.currency] = (acc[w.currency] ?? 0) + w.reserved_balance_minor;
    return acc;
  }, {});

  const walletById = Object.fromEntries(wallets.map((w) => [w.id, w]));
  const totalTx = summary?.total_transactions ?? 0;
  const distEntries = Object.entries(summary?.status_distribution ?? {}).sort((a, b) => b[1] - a[1]);

  return (
    <div>
      {error && (
        <div className="alert alert-error" style={{ marginBottom: 16 }}>
          <AlertCircle size={17} />
          <span>{error}</span>
        </div>
      )}

      <div className="grid-stats">
        <StatCard
          label="Customer Wallets"
          value={wallets.length}
          meta={`${wallets.filter((w) => w.status === 'ACTIVE').length} active · ${wallets.filter((w) => w.status === 'FROZEN').length} frozen`}
          icon={<WalletIcon size={17} />}
        />
        <StatCard
          label="Available Balance (INR)"
          value={formatMoney(availableByCurrency.INR ?? 0, 'INR')}
          meta={`Reserved: ${formatMoney(reservedByCurrency.INR ?? 0, 'INR')}`}
          icon={<span className="mono" style={{ fontWeight: 700 }}>₹</span>}
        />
        <StatCard
          label="Available Balance (USD)"
          value={formatMoney(availableByCurrency.USD ?? 0, 'USD')}
          meta={`Reserved: ${formatMoney(reservedByCurrency.USD ?? 0, 'USD')}`}
          icon={<span className="mono" style={{ fontWeight: 700 }}>$</span>}
        />
        <StatCard
          label="Total Transactions"
          value={totalTx}
          meta={`${summary?.in_flight_count ?? 0} currently in flight`}
          icon={<ArrowLeftRight size={17} />}
        />
      </div>

      <div className="grid-stats">
        <StatCard
          label="Completed"
          value={summary?.completed_count ?? 0}
          meta="Settled and posted to ledger"
          icon={<CheckCircle2 size={17} color="#059669" />}
        />
        <StatCard
          label="Failed / Compensated"
          value={summary?.failed_count ?? 0}
          meta="Rejected or released safely"
          icon={<XCircle size={17} color="#dc2626" />}
        />
        <StatCard
          label="Expired Reservations"
          value={summary?.expired_count ?? 0}
          meta="Automatically released on TTL"
          icon={<Clock size={17} color="#d97706" />}
        />
      </div>

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Status Distribution</h2>
              <p className="card-description">Live breakdown from transaction_db</p>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={loadData}>
              <RefreshCw size={14} /> Refresh
            </button>
          </div>
          {distEntries.length === 0 ? (
            <EmptyState
              icon={<ArrowLeftRight size={28} />}
              title="No transactions yet"
              description="Initiate a deposit, withdrawal, or wallet-to-wallet transfer to see live status distribution."
              action={
                <button type="button" className="btn btn-primary btn-sm" onClick={() => onNavigate('transfer')}>
                  New Transfer
                </button>
              }
            />
          ) : (
            <div className="dist-list">
              {distEntries.map(([st, count]) => {
                const pct = totalTx > 0 ? Math.round((count / totalTx) * 100) : 0;
                const color =
                  st === 'COMPLETED'
                    ? '#059669'
                    : st === 'FAILED' || st === 'EXPIRED'
                      ? '#dc2626'
                      : '#d97706';
                return (
                  <div key={st}>
                    <div className="dist-row-head">
                      <span style={{ fontWeight: 600 }}>{st}</span>
                      <span className="mono" style={{ color: 'var(--text-muted)' }}>
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="dist-track">
                      <div className="dist-fill" style={{ width: `${pct}%`, background: color }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Quick Actions</h2>
              <p className="card-description">Common simulation workflows</p>
            </div>
          </div>
          <div style={{ display: 'grid', gap: 10 }}>
            <button type="button" className="btn btn-primary" onClick={() => onNavigate('transfer')}>
              <ArrowLeftRight size={16} /> Start Wallet-to-Wallet Transfer
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => onNavigate('deposit-withdraw')}>
              Deposit or Withdraw Funds
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => onNavigate('wallets')}>
              Create or Manage Wallets
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => onNavigate('ledger')}>
              Inspect Double-Entry Ledger &amp; Reconcile
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => onNavigate('ops')}>
              Monitor Outbox, Inbox, Workers &amp; DLQ
            </button>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Recent Activity</h2>
            <p className="card-description">Latest distributed transactions across all wallets</p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNavigate('transactions')}>
            View All
          </button>
        </div>

        {recentTx.length === 0 ? (
          <EmptyState
            icon={<ArrowLeftRight size={28} />}
            title="No activity recorded yet"
            description="Transfers executed via Kafka Saga and clearing operations will appear here."
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Type</th>
                  <th>Route</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {recentTx.map((tx) => {
                  const src = tx.source_wallet_id ? walletById[tx.source_wallet_id]?.owner_name ?? shortId(tx.source_wallet_id) : 'Clearing';
                  const dst = tx.destination_wallet_id ? walletById[tx.destination_wallet_id]?.owner_name ?? shortId(tx.destination_wallet_id) : 'Clearing';
                  return (
                    <tr key={tx.id}>
                      <td className="mono">{shortId(tx.id)}</td>
                      <td><StatusBadge status={tx.transaction_type} /></td>
                      <td>{src} → {dst}</td>
                      <td className="mono" style={{ fontWeight: 600 }}>{formatMoney(tx.amount_minor, tx.currency)}</td>
                      <td><StatusBadge status={tx.status} /></td>
                      <td className="mono" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {formatTimestamp(tx.updated_at)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
