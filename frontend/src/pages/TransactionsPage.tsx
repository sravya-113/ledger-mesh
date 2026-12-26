import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, ChevronLeft, ChevronRight, RefreshCw, RotateCcw, Search } from 'lucide-react';
import { transactionApi, walletApi } from '../api/client';
import type { Transaction, Wallet } from '../types/api';
import { formatMoney, formatTimestamp, newIdempotencyKey, shortId } from '../utils/money';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { LifecycleTimeline } from '../components/LifecycleTimeline';
import { EmptyState, LoadingPanel } from '../components/EmptyState';

const PAGE_SIZE = 15;

export function TransactionsPage() {
  const [items, setItems] = useState<Transaction[]>([]);
  const [total, setTotal] = useState(0);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [currencyFilter, setCurrencyFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);

  const [selected, setSelected] = useState<Transaction | null>(null);
  const [reverseReason, setReverseReason] = useState('');
  const [reverseBusy, setReverseBusy] = useState(false);
  const [reverseError, setReverseError] = useState<string | null>(null);
  const [reverseMsg, setReverseMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const [tRes, wRes] = await Promise.all([
        transactionApi.listTransactions({
          status: statusFilter || undefined,
          type: typeFilter || undefined,
          currency: currencyFilter || undefined,
          search: search.trim() || undefined,
          limit: PAGE_SIZE,
          offset: page * PAGE_SIZE,
        }),
        walletApi.listWallets({ limit: 100 }),
      ]);
      setItems(tRes.items);
      setTotal(tRes.total);
      setWallets(wRes.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load transactions');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, typeFilter, currencyFilter, search, page]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const walletById = Object.fromEntries(wallets.map((w) => [w.id, w]));
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const openDetail = async (tx: Transaction) => {
    setSelected(tx);
    setReverseError(null);
    setReverseMsg(null);
    setReverseReason('');
    try {
      const fresh = await transactionApi.getTransaction(tx.id);
      setSelected(fresh);
    } catch {
      // keep existing snapshot
    }
  };

  const handleReverse = async () => {
    if (!selected) return;
    setReverseBusy(true);
    setReverseError(null);
    setReverseMsg(null);
    try {
      const rev = await transactionApi.reverseTransaction(
        selected.id,
        reverseReason.trim() || 'User-requested reversal',
        newIdempotencyKey('rev'),
      );
      setReverseMsg(`Reversal Saga accepted (${rev.id}). Refreshing history…`);
      await loadData();
    } catch (err) {
      setReverseError(err instanceof Error ? err.message : 'Reversal failed');
    } finally {
      setReverseBusy(false);
    }
  };

  const formatWallet = (id: string | null) => {
    if (!id) return 'SYS-CLEARING';
    return walletById[id]?.owner_name ?? shortId(id);
  };

  return (
    <div>
      {error && (
        <div className="alert alert-error" style={{ marginBottom: 16 }}>
          <AlertCircle size={17} />
          <span>{error}</span>
        </div>
      )}

      <div className="card">
        <div className="filter-bar">
          <div style={{ position: 'relative', flex: '1 1 220px', maxWidth: 280 }}>
            <input
              className="input"
              placeholder="Search description or UUID…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              style={{ maxWidth: '100%' }}
            />
          </div>
          <select
            className="select"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(0);
            }}
          >
            <option value="">All Statuses</option>
            <option value="PENDING">PENDING</option>
            <option value="RESERVING">RESERVING</option>
            <option value="RESERVED">RESERVED</option>
            <option value="SETTLING">SETTLING</option>
            <option value="RELEASING">RELEASING</option>
            <option value="COMPLETED">COMPLETED</option>
            <option value="FAILED">FAILED</option>
            <option value="EXPIRED">EXPIRED</option>
          </select>
          <select
            className="select"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(0);
            }}
          >
            <option value="">All Types</option>
            <option value="TRANSFER">TRANSFER</option>
            <option value="DEPOSIT">DEPOSIT</option>
            <option value="WITHDRAWAL">WITHDRAWAL</option>
            <option value="REVERSAL">REVERSAL</option>
          </select>
          <select
            className="select"
            value={currencyFilter}
            onChange={(e) => {
              setCurrencyFilter(e.target.value);
              setPage(0);
            }}
          >
            <option value="">All Currencies</option>
            <option value="INR">INR</option>
            <option value="USD">USD</option>
          </select>
          <button type="button" className="btn btn-secondary" onClick={loadData}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>

        {loading ? (
          <LoadingPanel label="Loading transaction history…" />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Search size={28} />}
            title="No matching transactions"
            description="Adjust your filters or execute a transfer, deposit, or withdrawal."
          />
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Transaction ID</th>
                    <th>Type</th>
                    <th>From</th>
                    <th>To</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Updated</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {items.map((tx) => (
                    <tr key={tx.id}>
                      <td className="mono">{shortId(tx.id)}</td>
                      <td><StatusBadge status={tx.transaction_type} /></td>
                      <td>{formatWallet(tx.source_wallet_id)}</td>
                      <td>{formatWallet(tx.destination_wallet_id)}</td>
                      <td className="mono" style={{ fontWeight: 600 }}>
                        {formatMoney(tx.amount_minor, tx.currency)}
                      </td>
                      <td>
                        <StatusBadge status={tx.status} />
                        {tx.failure_code && (
                          <div style={{ fontSize: 11, color: 'var(--danger)', marginTop: 2 }}>
                            {tx.failure_code}
                          </div>
                        )}
                      </td>
                      <td className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        {formatTimestamp(tx.updated_at)}
                      </td>
                      <td>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => openDetail(tx)}>
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pagination">
              <span>
                Showing {total === 0 ? 0 : page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, total)} of {total}
              </span>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={page === 0}
                  onClick={() => setPage((p) => p - 1)}
                >
                  <ChevronLeft size={14} /> Prev
                </button>
                <span className="mono">
                  {page + 1} / {totalPages}
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={page + 1 >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      <Modal
        open={Boolean(selected)}
        title="Transaction Lifecycle & Details"
        onClose={() => setSelected(null)}
        wide
      >
        {selected && (
          <div style={{ display: 'grid', gap: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <StatusBadge status={selected.transaction_type} />
                <StatusBadge status={selected.status} />
              </div>
              <div className="mono" style={{ fontSize: 20, fontWeight: 700 }}>
                {formatMoney(selected.amount_minor, selected.currency)}
              </div>
            </div>

            {selected.failure_reason && (
              <div className="alert alert-error">
                <AlertCircle size={16} />
                <div>
                  <strong>{selected.failure_code ?? 'FAILURE'}</strong>: {selected.failure_reason}
                </div>
              </div>
            )}

            <div className="kv-grid">
              <div className="kv-item">
                <span>Transaction ID</span>
                <strong className="mono">{selected.id}</strong>
              </div>
              <div className="kv-item">
                <span>Correlation ID</span>
                <strong className="mono">{selected.correlation_id}</strong>
              </div>
              <div className="kv-item">
                <span>Source</span>
                <strong>{formatWallet(selected.source_wallet_id)}</strong>
              </div>
              <div className="kv-item">
                <span>Destination</span>
                <strong>{formatWallet(selected.destination_wallet_id)}</strong>
              </div>
              <div className="kv-item">
                <span>Reservation ID</span>
                <strong className="mono">{selected.reservation_id ?? '—'}</strong>
              </div>
              <div className="kv-item">
                <span>Journal ID</span>
                <strong className="mono">{selected.journal_id ?? '—'}</strong>
              </div>
              <div className="kv-item">
                <span>Created</span>
                <strong className="mono">{formatTimestamp(selected.created_at)}</strong>
              </div>
              <div className="kv-item">
                <span>Last Updated</span>
                <strong className="mono">{formatTimestamp(selected.updated_at)}</strong>
              </div>
            </div>

            <div>
              <h4 style={{ margin: '6px 0 8px', fontSize: 14 }}>Saga State Progression</h4>
              <LifecycleTimeline tx={selected} />
            </div>

            {selected.transaction_type === 'TRANSFER' && selected.status === 'COMPLETED' && (
              <div style={{ borderTop: '1px solid var(--border-default)', paddingTop: 14 }}>
                <h4 style={{ margin: '0 0 8px', fontSize: 14 }}>Initiate Reversal (New Compensating Transaction)</h4>
                <p style={{ margin: '0 0 10px', fontSize: 12.5, color: 'var(--text-muted)' }}>
                  Posted ledger entries are immutable. Reversing creates a brand-new <span className="mono">REVERSAL</span> Saga that debits the original recipient and credits the original sender.
                </p>
                {reverseError && (
                  <div className="alert alert-error" style={{ marginBottom: 10 }}>
                    <AlertCircle size={15} /> <span>{reverseError}</span>
                  </div>
                )}
                {reverseMsg && (
                  <div className="alert alert-success" style={{ marginBottom: 10 }}>
                    <span>{reverseMsg}</span>
                  </div>
                )}
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <input
                    className="input"
                    style={{ flex: '1 1 240px' }}
                    placeholder="Reason for reversal…"
                    value={reverseReason}
                    onChange={(e) => setReverseReason(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-danger"
                    disabled={reverseBusy}
                    onClick={handleReverse}
                  >
                    {reverseBusy ? <span className="spinner" /> : <RotateCcw size={15} />}
                    Reverse Transfer
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
