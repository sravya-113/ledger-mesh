import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, ArrowDownCircle, ArrowUpCircle, CheckCircle2 } from 'lucide-react';
import { transactionApi, walletApi } from '../api/client';
import type { Transaction, Wallet } from '../types/api';
import { formatMoney, newIdempotencyKey, parseAmountToMinor } from '../utils/money';
import { Modal } from '../components/Modal';
import { StatusBadge } from '../components/StatusBadge';
import { LoadingPanel } from '../components/EmptyState';

export function DepositWithdrawPage() {
  const [mode, setMode] = useState<'DEPOSIT' | 'WITHDRAWAL'>('DEPOSIT');
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [loading, setLoading] = useState(true);

  const [walletId, setWalletId] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [resultTx, setResultTx] = useState<Transaction | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const loadWallets = useCallback(async () => {
    try {
      const res = await walletApi.listWallets({ limit: 100 });
      setWallets(res.items);
      if (res.items.length > 0) {
        setWalletId((prev) => prev || res.items[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWallets();
  }, [loadWallets]);

  if (loading) return <LoadingPanel label="Loading wallets…" />;

  const wallet = wallets.find((w) => w.id === walletId);
  const amountMinor = parseAmountToMinor(amountInput);

  const handleReview = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitError(null);
    if (!wallet) {
      setFormError('Select a wallet.');
      return;
    }
    if (!amountMinor) {
      setFormError('Enter a positive amount with up to 2 decimal places.');
      return;
    }
    if (mode === 'WITHDRAWAL' && wallet.available_balance_minor < amountMinor) {
      setFormError(
        `Insufficient available balance (${formatMoney(wallet.available_balance_minor, wallet.currency)}).`,
      );
      return;
    }
    setConfirmOpen(true);
  };

  const handleConfirm = async () => {
    if (!wallet || !amountMinor) return;
    setBusy(true);
    setSubmitError(null);
    try {
      const key = newIdempotencyKey(mode === 'DEPOSIT' ? 'dep' : 'wd');
      const payload = {
        wallet_id: wallet.id,
        amount_minor: amountMinor,
        currency: wallet.currency,
        description: description.trim() || `Simulated ${mode.toLowerCase()}`,
      };
      const tx =
        mode === 'DEPOSIT'
          ? await transactionApi.createDeposit(payload, key)
          : await transactionApi.createWithdrawal(payload, key);
      setResultTx(tx);
      setConfirmOpen(false);
      setAmountInput('');
      setDescription('');
      await loadWallets();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Operation failed');
      setConfirmOpen(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid-2" style={{ alignItems: 'start' }}>
      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Clearing Operations</h2>
            <p className="card-description">Simulated deposits and withdrawals posted against the system clearing account.</p>
          </div>
        </div>

        <div className="tabs" style={{ marginBottom: 18 }}>
          <button
            type="button"
            className={`tab-btn${mode === 'DEPOSIT' ? ' active' : ''}`}
            onClick={() => {
              setMode('DEPOSIT');
              setFormError(null);
              setSubmitError(null);
            }}
          >
            Deposit Funds
          </button>
          <button
            type="button"
            className={`tab-btn${mode === 'WITHDRAWAL' ? ' active' : ''}`}
            onClick={() => {
              setMode('WITHDRAWAL');
              setFormError(null);
              setSubmitError(null);
            }}
          >
            Withdraw Funds
          </button>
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
            <label htmlFor="dwWallet">Target Wallet</label>
            <select id="dwWallet" className="select" value={walletId} onChange={(e) => setWalletId(e.target.value)}>
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.owner_name} ({w.wallet_code}) — {formatMoney(w.available_balance_minor, w.currency)} [{w.status}]
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="dwAmount">Amount ({wallet?.currency ?? 'INR'})</label>
            <input
              id="dwAmount"
              className="input mono"
              inputMode="decimal"
              placeholder="1000.00"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              required
            />
            {wallet && (
              <span className="field-hint">
                Available: <strong className="mono">{formatMoney(wallet.available_balance_minor, wallet.currency)}</strong>
              </span>
            )}
          </div>

          <div className="field">
            <label htmlFor="dwDesc">Description</label>
            <input
              id="dwDesc"
              className="input"
              placeholder={mode === 'DEPOSIT' ? 'Simulated top-up' : 'Simulated cash-out'}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary">
            {mode === 'DEPOSIT' ? <ArrowDownCircle size={16} /> : <ArrowUpCircle size={16} />}
            Review {mode === 'DEPOSIT' ? 'Deposit' : 'Withdrawal'}
          </button>
        </form>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Operation Accounting</h2>
            <p className="card-description">Double-entry postings enforced inside wallet_db</p>
          </div>
        </div>

        <div className="alert alert-info" style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 12.5 }}>
            {mode === 'DEPOSIT' ? (
              <>
                <strong>Deposit Journal:</strong> DEBIT <span className="mono">SYS-CLEARING-{wallet?.currency ?? 'INR'}</span> / CREDIT customer wallet.
              </>
            ) : (
              <>
                <strong>Withdrawal Journal:</strong> DEBIT customer wallet / CREDIT <span className="mono">SYS-CLEARING-{wallet?.currency ?? 'INR'}</span>. Customer balance can never go negative.
              </>
            )}
          </div>
        </div>

        {resultTx && (
          <div style={{ display: 'grid', gap: 12 }}>
            <div className="alert alert-success">
              <CheckCircle2 size={17} />
              <div>
                <strong>{resultTx.transaction_type} posted successfully</strong>
                <div className="mono" style={{ fontSize: 12 }}>
                  {formatMoney(resultTx.amount_minor, resultTx.currency)}
                </div>
              </div>
            </div>
            <div className="kv-grid">
              <div className="kv-item">
                <span>Transaction ID</span>
                <strong className="mono">{resultTx.id}</strong>
              </div>
              <div className="kv-item">
                <span>Journal ID</span>
                <strong className="mono">{resultTx.journal_id ?? '—'}</strong>
              </div>
              <div className="kv-item">
                <span>Status</span>
                <StatusBadge status={resultTx.status} />
              </div>
            </div>
          </div>
        )}
      </div>

      <Modal
        open={confirmOpen}
        title={`Confirm ${mode === 'DEPOSIT' ? 'Deposit' : 'Withdrawal'}`}
        onClose={() => setConfirmOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setConfirmOpen(false)}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary" disabled={busy} onClick={handleConfirm}>
              {busy && <span className="spinner" />}
              Confirm {mode === 'DEPOSIT' ? 'Deposit' : 'Withdrawal'}
            </button>
          </>
        }
      >
        {wallet && amountMinor && (
          <div style={{ textAlign: 'center', padding: '12px 0' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {mode === 'DEPOSIT' ? 'Crediting wallet' : 'Debiting wallet'}
            </div>
            <div className="mono" style={{ fontSize: 28, fontWeight: 700, margin: '6px 0' }}>
              {formatMoney(amountMinor, wallet.currency)}
            </div>
            <div>
              <strong>{wallet.owner_name}</strong> ({wallet.wallet_code})
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
