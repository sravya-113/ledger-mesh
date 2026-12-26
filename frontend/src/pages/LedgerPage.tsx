import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpenCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lock,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { walletApi } from '../api/client';
import type { Journal, ReconciliationResponse } from '../types/api';
import { formatMoney, formatTimestamp, shortId } from '../utils/money';
import { StatusBadge } from '../components/StatusBadge';
import { EmptyState, LoadingPanel } from '../components/EmptyState';

const PAGE_SIZE = 10;

export function LedgerPage() {
  const [journals, setJournals] = useState<Journal[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [typeFilter, setTypeFilter] = useState('');
  const [currencyFilter, setCurrencyFilter] = useState('');
  const [page, setPage] = useState(0);

  const [reconciling, setReconciling] = useState(false);
  const [reconReport, setReconReport] = useState<ReconciliationResponse | null>(null);

  const loadJournals = useCallback(async () => {
    setError(null);
    try {
      const res = await walletApi.listJournals({
        journal_type: typeFilter || undefined,
        currency: currencyFilter || undefined,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      });
      setJournals(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load ledger journals');
    } finally {
      setLoading(false);
    }
  }, [typeFilter, currencyFilter, page]);

  useEffect(() => {
    loadJournals();
  }, [loadJournals]);

  const handleReconcile = async () => {
    setReconciling(true);
    setError(null);
    try {
      const report = await walletApi.reconcile();
      setReconReport(report);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reconciliation check failed');
    } finally {
      setReconciling(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div>
      {error && (
        <div className="alert alert-error" style={{ marginBottom: 16 }}>
          <AlertCircle size={17} />
          <span>{error}</span>
        </div>
      )}

      <div className="card" style={{ marginBottom: 18 }}>
        <div className="filter-bar" style={{ marginBottom: 0, justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <select
              className="select"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(0);
              }}
            >
              <option value="">All Journal Types</option>
              <option value="DEPOSIT">DEPOSIT</option>
              <option value="WITHDRAWAL">WITHDRAWAL</option>
              <option value="TRANSFER">TRANSFER</option>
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
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={loadJournals}>
              <RefreshCw size={14} /> Refresh
            </button>
            <button type="button" className="btn btn-primary" disabled={reconciling} onClick={handleReconcile}>
              {reconciling ? <span className="spinner" /> : <ShieldCheck size={15} />}
              Run Reconciliation Check
            </button>
          </div>
        </div>

        {reconReport && (
          <div
            className={`alert ${reconReport.all_reconciled ? 'alert-success' : 'alert-error'}`}
            style={{ marginTop: 14 }}
          >
            {reconReport.all_reconciled ? <CheckCircle2 size={17} /> : <AlertCircle size={17} />}
            <div style={{ width: '100%' }}>
              <strong>
                {reconReport.all_reconciled
                  ? `All ${reconReport.wallets_checked} wallets reconcile cleanly against immutable ledger entries`
                  : `Discrepancy detected (${reconReport.discrepancies.length} wallet(s))`}
              </strong>
              <div className="mono" style={{ fontSize: 12, marginTop: 4 }}>
                Net system sums (must equal 0 per currency):{' '}
                {Object.entries(reconReport.currency_sums)
                  .map(([curr, val]) => `${curr}=${formatMoney(val, curr)}`)
                  .join(' · ') || 'No accounts'}
              </div>
            </div>
          </div>
        )}
      </div>

      {loading ? (
        <LoadingPanel label="Loading immutable ledger journals…" />
      ) : journals.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<BookOpenCheck size={30} />}
            title="No ledger journals yet"
            description="Every deposit, withdrawal, settled transfer, and reversal creates an immutable balanced journal."
          />
        </div>
      ) : (
        <>
          {journals.map((j) => (
            <div key={j.id} className="journal-card">
              <div className="journal-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <StatusBadge status={j.journal_type} />
                  <span style={{ fontWeight: 600 }}>{j.description}</span>
                  {j.reversal_of_journal_id && (
                    <span className="badge badge-warning mono">
                      Reversal of {shortId(j.reversal_of_journal_id)}
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className={`badge ${j.is_balanced ? 'badge-success' : 'badge-danger'} mono`}>
                    {j.is_balanced ? 'BALANCED' : 'UNBALANCED'}
                  </span>
                  <span className="badge badge-neutral mono">
                    <Lock size={11} /> IMMUTABLE
                  </span>
                </div>
              </div>

              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Wallet</th>
                      <th>Direction</th>
                      <th>Debit</th>
                      <th>Credit</th>
                      <th>Currency</th>
                    </tr>
                  </thead>
                  <tbody>
                    {j.entries.map((entry) => (
                      <tr key={entry.id}>
                        <td>
                          <strong>{entry.owner_name ?? shortId(entry.wallet_id)}</strong>
                          <div className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                            {entry.wallet_code ?? entry.wallet_id}
                          </div>
                        </td>
                        <td><StatusBadge status={entry.direction} /></td>
                        <td className="mono" style={{ fontWeight: entry.direction === 'DEBIT' ? 700 : 400 }}>
                          {entry.direction === 'DEBIT' ? formatMoney(entry.amount_minor, entry.currency) : '—'}
                        </td>
                        <td className="mono" style={{ fontWeight: entry.direction === 'CREDIT' ? 700 : 400 }}>
                          {entry.direction === 'CREDIT' ? formatMoney(entry.amount_minor, entry.currency) : '—'}
                        </td>
                        <td className="mono">{entry.currency}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '9px 16px',
                  fontSize: 11.5,
                  color: 'var(--text-muted)',
                  borderTop: '1px solid var(--border-default)',
                  background: '#fbfcfd',
                }}
              >
                <span className="mono">
                  Journal: {shortId(j.id, 12)} · Tx: {shortId(j.transaction_id, 12)}
                </span>
                <span className="mono">
                  SUM(DR) {formatMoney(j.debit_total_minor, j.currency)} = SUM(CR) {formatMoney(j.credit_total_minor, j.currency)} · {formatTimestamp(j.posted_at)}
                </span>
              </div>
            </div>
          ))}

          <div className="pagination">
            <span>
              Showing {total === 0 ? 0 : page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, total)} of {total} journals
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
  );
}
