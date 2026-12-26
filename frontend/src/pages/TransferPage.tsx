import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, Info, Send } from 'lucide-react';
import { transactionApi, walletApi } from '../api/client';
import type { Transaction, Wallet } from '../types/api';
import { formatMoney, newIdempotencyKey, parseAmountToMinor } from '../utils/money';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/StatusBadge';
import { LifecycleTimeline } from '../components/LifecycleTimeline';
import { LoadingPanel } from '../components/EmptyState';

const TERMINAL = new Set(['COMPLETED', 'FAILED', 'EXPIRED']);

export function TransferPage() {
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [loading, setLoading] = useState(true);

  const [sourceId, setSourceId] = useState('');
  const [destId, setDestId] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [description, setDescription] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() => newIdempotencyKey('tx'));

  const [formError, setFormError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [activeTx, setActiveTx] = useState<Transaction | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const loadWallets = useCallback(async () => {
    try {
      const res = await walletApi.listWallets({ limit: 100 });
      setWallets(res.items);
      if (res.items.length >= 2) {
        setSourceId((prev) => prev || res.items[0].id);
        setDestId((prev) => prev || res.items[1].id);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWallets();
  }, [loadWallets]);

  // Poll active asynchronous Saga transaction until terminal state
  useEffect(() => {
    if (!activeTx || TERMINAL.has(activeTx.status)) return;
    const interval = window.setInterval(async () => {
      try {
        const fresh = await transactionApi.getTransaction(activeTx.id);
        setActiveTx(fresh);
        if (TERMINAL.has(fresh.status)) {
          loadWallets();
        }
      } catch {
        // retry on next tick
      }
    }, 600);
    return () => window.clearInterval(interval);
  }, [activeTx, loadWallets]);

  if (loading) return <LoadingPanel label="Loading wallets for transfer…" />;

  const sourceWallet = wallets.find((w) => w.id === sourceId);
  const destWallet = wallets.find((w) => w.id === destId);
  const amountMinor = parseAmountToMinor(amountInput);

  const handleReview = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitError(null);
    if (!sourceWallet || !destWallet) {
      setFormError('Select both source and destination wallets.');
      return;
    }
    if (sourceWallet.id === destWallet.id) {
      setFormError('Source and destination wallets must be different.');
      return;
    }
    if (sourceWallet.currency !== destWallet.currency) {
      setFormError(
        `Currency mismatch: ${sourceWallet.owner_name} is ${sourceWallet.currency} while ${destWallet.owner_name} is ${destWallet.currency}.`,
      );
      return;
    }
    if (!amountMinor) {
      setFormError('Enter a valid positive amount with up to 2 decimal places.');
      return;
    }
    setConfirmOpen(true);
  };

  const handleSubmit = async () => {
    if (!sourceWallet || !destWallet || !amountMinor) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const tx = await transactionApi.createTransfer(
        {
          source_wallet_id: sourceWallet.id,
          destination_wallet_id: destWallet.id,
          amount_minor: amountMinor,
          currency: sourceWallet.currency,
          description: description.trim() || `Transfer from ${sourceWallet.owner_name} to ${destWallet.owner_name}`,
        },
        idempotencyKey,
      );
      setActiveTx(tx);
      setConfirmOpen(false);
      // Generate fresh idempotency key for next distinct transfer intent
      setIdempotencyKey(newIdempotencyKey('tx'));
      setAmountInput('');
      setDescription('');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Transfer submission failed');
      setConfirmOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid-2" style={{ alignItems: 'start' }}>
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Initiate Transfer Saga</h2>
            <p className="card-description">
              Requests return <strong className="mono">202 Accepted</strong> as <strong className="mono">PENDING</strong>. Kafka workers coordinate Reserve → Settle asynchronously.
            </p>
          </div>
        </div>

        <form className="form-grid" onSubmit={handleReview}>
          {formError && (
            <div className="alert alert-error">
              <AlertCircle size={16} />
              <span>{formError}</span>
            </div>
          )}
          {submitError && (
            <div className="alert alert-error">
              <AlertCircle size={16} />
              <span>{submitError}</span>
            </div>
          )}

          <div className="field">
            <label htmlFor="srcWallet">Source Wallet</label>
            <select id="srcWallet" className="select" value={sourceId} onChange={(e) => setSourceId(e.target.value)}>
              <option value="">Select source wallet…</option>
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.owner_name} ({w.wallet_code}) — {formatMoney(w.available_balance_minor, w.currency)} [{w.status}]
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="dstWallet">Destination Wallet</label>
            <select id="dstWallet" className="select" value={destId} onChange={(e) => setDestId(e.target.value)}>
              <option value="">Select destination wallet…</option>
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.owner_name} ({w.wallet_code}) — {formatMoney(w.available_balance_minor, w.currency)} [{w.status}]
                </option>
              ))}
            </select>
          </div>

          <div className="form-row-2">
            <div className="field">
              <label htmlFor="txAmount">Amount ({sourceWallet?.currency ?? 'INR'})</label>
              <input
                id="txAmount"
                className="input mono"
                inputMode="decimal"
                placeholder="2000.00"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                required
              />
              {amountMinor && sourceWallet && (
                <span className="field-hint mono">Exact minor units: {amountMinor} {sourceWallet.currency}</span>
              )}
            </div>
            <div className="field">
              <label htmlFor="idemKey">Idempotency Key</label>
              <input
                id="idemKey"
                className="input mono"
                value={idempotencyKey}
                onChange={(e) => setIdempotencyKey(e.target.value)}
              />
              <span className="field-hint">Protects against duplicate HTTP retries.</span>
            </div>
          </div>

          <div className="field">
            <label htmlFor="txDesc">Description</label>
            <input
              id="txDesc"
              className="input"
              placeholder="e.g., Invoice settlement or rent split"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={255}
            />
          </div>

          <button type="submit" className="btn btn-primary">
            <Send size={15} /> Review &amp; Confirm Transfer
          </button>
        </form>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Live Saga Tracker</h2>
            <p className="card-description">Real-time status polling directly from transaction_db</p>
          </div>
          {activeTx && <StatusBadge status={activeTx.status} />}
        </div>

        {!activeTx ? (
          <div className="alert alert-info">
            <Info size={17} />
            <div>
              <strong>How asynchronous settlement works:</strong>
              <ol style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 12.5 }}>
                <li>Transaction Service atomically writes <span className="mono">PENDING</span> + outbox command.</li>
                <li>Outbox worker publishes <span className="mono">ReserveFundsRequested</span> to Kafka.</li>
                <li>Wallet Service reserves funds and emits <span className="mono">FundsReserved</span>.</li>
                <li>Saga issues <span className="mono">SettleFundsRequested</span>; ledger posts balanced entries.</li>
                <li>Transaction converges to <span className="mono">COMPLETED</span> (or compensates via release).</li>
              </ol>
            </div>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 14 }}>
            <div
              className={`alert ${
                activeTx.status === 'COMPLETED'
                  ? 'alert-success'
                  : activeTx.status === 'FAILED' || activeTx.status === 'EXPIRED'
                    ? 'alert-error'
                    : 'alert-warning'
              }`}
            >
              {activeTx.status === 'COMPLETED' ? (
                <CheckCircle2 size={17} />
              ) : activeTx.status === 'FAILED' || activeTx.status === 'EXPIRED' ? (
                <AlertCircle size={17} />
              ) : (
                <span className="spinner" />
              )}
              <div>
                <strong>
                  {activeTx.status === 'COMPLETED'
                    ? 'Transfer Completed & Settled in Ledger'
                    : activeTx.status === 'FAILED' || activeTx.status === 'EXPIRED'
                      ? `Transfer ${activeTx.status}`
                      : `Request Accepted — Processing (${activeTx.status})`}
                </strong>
                {activeTx.failure_reason && <div style={{ marginTop: 2 }}>{activeTx.failure_reason}</div>}
              </div>
            </div>

            <div className="kv-grid">
              <div className="kv-item">
                <span>Transaction ID</span>
                <strong className="mono">{activeTx.id}</strong>
              </div>
              <div className="kv-item">
                <span>Amount</span>
                <strong className="mono">{formatMoney(activeTx.amount_minor, activeTx.currency)}</strong>
              </div>
              <div className="kv-item">
                <span>Reservation ID</span>
                <strong className="mono">{activeTx.reservation_id ?? '—'}</strong>
              </div>
              <div className="kv-item">
                <span>Journal ID</span>
                <strong className="mono">{activeTx.journal_id ?? '—'}</strong>
              </div>
            </div>

            <LifecycleTimeline tx={activeTx} />
          </div>
        )}
      </div>

      <Modal
        open={confirmOpen}
        title="Confirm Transfer Submission"
        onClose={() => setConfirmOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setConfirmOpen(false)}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary" disabled={submitting} onClick={handleSubmit}>
              {submitting ? <span className="spinner" /> : <ArrowRight size={15} />}
              Confirm &amp; Submit
            </button>
          </>
        }
      >
        {sourceWallet && destWallet && amountMinor && (
          <div style={{ display: 'grid', gap: 14 }}>
            <div style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border-default)', borderRadius: 10, padding: 16, textAlign: 'center' }}>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Transfer Amount</div>
              <div className="mono" style={{ fontSize: 28, fontWeight: 700, margin: '4px 0' }}>
                {formatMoney(amountMinor, sourceWallet.currency)}
              </div>
              <div style={{ fontSize: 13.5 }}>
                <strong>{sourceWallet.owner_name}</strong> → <strong>{destWallet.owner_name}</strong>
              </div>
            </div>
            <div className="kv-grid">
              <div className="kv-item">
                <span>Source Available</span>
                <strong className="mono">{formatMoney(sourceWallet.available_balance_minor, sourceWallet.currency)}</strong>
              </div>
              <div className="kv-item">
                <span>Idempotency Key</span>
                <strong className="mono">{idempotencyKey}</strong>
              </div>
            </div>
            <div className="alert alert-warning">
              <Info size={16} />
              <span>Submission accepts the transfer asynchronously (<span className="mono">202 Accepted</span>). Final settlement occurs after reservation and double-entry posting succeed.</span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
