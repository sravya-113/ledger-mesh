import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Lock, Plus, RefreshCw, ShieldCheck, Unlock, Wallet as WalletIcon } from 'lucide-react';
import { walletApi } from '../api/client';
import type { Journal, Wallet, WalletStatus } from '../types/api';
import { formatMoney, formatTimestamp, newIdempotencyKey, shortId } from '../utils/money';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { EmptyState, LoadingPanel } from '../components/EmptyState';

export function WalletsPage() {
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currencyFilter, setCurrencyFilter] = useState('');
  const [showSystem, setShowSystem] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [ownerName, setOwnerName] = useState('');
  const [newCurrency, setNewCurrency] = useState('INR');
  const [newCode, setNewCode] = useState('');
  const [createBusy, setCreateBusy] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [selectedWallet, setSelectedWallet] = useState<Wallet | null>(null);
  const [walletJournals, setWalletJournals] = useState<Journal[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const loadWallets = useCallback(async () => {
    setError(null);
    try {
      const res = await walletApi.listWallets({
        currency: currencyFilter || undefined,
        include_system: showSystem,
        limit: 100,
      });
      setWallets(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch wallets');
    } finally {
      setLoading(false);
    }
  }, [currencyFilter, showSystem]);

  useEffect(() => {
    loadWallets();
  }, [loadWallets]);

  const openDetails = async (wallet: Wallet) => {
    setSelectedWallet(wallet);
    setStatusError(null);
    setDetailLoading(true);
    try {
      const [fresh, journals] = await Promise.all([
        walletApi.getWallet(wallet.id),
        walletApi.listWalletJournals(wallet.id, 15, 0),
      ]);
      setSelectedWallet(fresh);
      setWalletJournals(journals.items);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Failed to load wallet details');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    if (!ownerName.trim()) {
      setCreateError('Owner name is required.');
      return;
    }
    setCreateBusy(true);
    try {
      await walletApi.createWallet(
        {
          owner_name: ownerName.trim(),
          currency: newCurrency,
          wallet_code: newCode.trim() || undefined,
        },
        newIdempotencyKey('wallet-create'),
      );
      setCreateOpen(false);
      setOwnerName('');
      setNewCode('');
      await loadWallets();
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Failed to create wallet');
    } finally {
      setCreateBusy(false);
    }
  };

  const handleStatusChange = async (target: WalletStatus) => {
    if (!selectedWallet) return;
    setStatusBusy(true);
    setStatusError(null);
    try {
      const updated = await walletApi.updateStatus(selectedWallet.id, target, `Changed from UI to ${target}`);
      setSelectedWallet(updated);
      await loadWallets();
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Failed to update wallet status');
    } finally {
      setStatusBusy(false);
    }
  };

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
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <select className="select" value={currencyFilter} onChange={(e) => setCurrencyFilter(e.target.value)}>
              <option value="">All Currencies</option>
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
            </select>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--text-secondary)', cursor: 'pointer' }}>
              <input type="checkbox" checked={showSystem} onChange={(e) => setShowSystem(e.target.checked)} />
              Show system clearing accounts
            </label>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={loadWallets}>
              <RefreshCw size={15} /> Refresh
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
              <Plus size={15} /> Create Wallet
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <LoadingPanel label="Loading wallets…" />
      ) : wallets.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<WalletIcon size={30} />}
            title="No wallets found"
            description="Create a wallet account in INR or USD to begin simulating deposits, withdrawals, and transfers."
            action={
              <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
                <Plus size={15} /> Create First Wallet
              </button>
            }
          />
        </div>
      ) : (
        <div className="grid-wallets">
          {wallets.map((w) => (
            <div key={w.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 16 }}>{w.owner_name}</div>
                  <div className="mono" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {w.wallet_code}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <span className="badge badge-info mono">{w.currency}</span>
                  <StatusBadge status={w.status} />
                </div>
              </div>

              <div style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border-default)', borderRadius: 10, padding: '12px 14px' }}>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Available Balance
                </div>
                <div className="mono" style={{ fontSize: 22, fontWeight: 700, marginTop: 2 }}>
                  {formatMoney(w.available_balance_minor, w.currency)}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, fontSize: 12, color: 'var(--text-secondary)' }}>
                  <span>Reserved hold</span>
                  <span className="mono" style={{ fontWeight: 600 }}>
                    {formatMoney(w.reserved_balance_minor, w.currency)}
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                  {w.wallet_type === 'SYSTEM_CLEARING' ? 'Clearing Contra' : `ID: ${shortId(w.id)}`}
                </span>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => openDetails(w)}>
                  Inspect Account
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Wallet Modal */}
      <Modal
        open={createOpen}
        title="Create New Wallet"
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </button>
            <button type="submit" form="create-wallet-form" className="btn btn-primary" disabled={createBusy}>
              {createBusy ? <span className="spinner" /> : <Plus size={15} />}
              Create Wallet
            </button>
          </>
        }
      >
        <form id="create-wallet-form" className="form-grid" onSubmit={handleCreate}>
          {createError && (
            <div className="alert alert-error">
              <AlertCircle size={16} />
              <span>{createError}</span>
            </div>
          )}
          <div className="field">
            <label htmlFor="ownerName">Account Holder Name</label>
            <input
              id="ownerName"
              className="input"
              placeholder="e.g., Priya"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              required
            />
          </div>
          <div className="form-row-2">
            <div className="field">
              <label htmlFor="newCurrency">Currency</label>
              <select
                id="newCurrency"
                className="select"
                value={newCurrency}
                onChange={(e) => setNewCurrency(e.target.value)}
              >
                <option value="INR">INR (Indian Rupee)</option>
                <option value="USD">USD (US Dollar)</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="newCode">Wallet Code (optional)</label>
              <input
                id="newCode"
                className="input mono"
                placeholder="Auto-generated"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value.toUpperCase())}
              />
            </div>
          </div>
          <div className="alert alert-info">
            <ShieldCheck size={16} />
            <span>New wallets start with zero balance and ACTIVE status. Fund them using Deposit &amp; Withdraw.</span>
          </div>
        </form>
      </Modal>

      {/* Wallet Details Modal */}
      <Modal
        open={Boolean(selectedWallet)}
        title={selectedWallet ? `Wallet: ${selectedWallet.owner_name}` : 'Wallet Details'}
        onClose={() => setSelectedWallet(null)}
        wide
      >
        {selectedWallet && (
          <div style={{ display: 'grid', gap: 18 }}>
            {statusError && (
              <div className="alert alert-error">
                <AlertCircle size={16} />
                <span>{statusError}</span>
              </div>
            )}

            <div className="kv-grid">
              <div className="kv-item">
                <span>Wallet ID</span>
                <strong className="mono">{selectedWallet.id}</strong>
              </div>
              <div className="kv-item">
                <span>Wallet Code</span>
                <strong className="mono">{selectedWallet.wallet_code}</strong>
              </div>
              <div className="kv-item">
                <span>Status</span>
                <StatusBadge status={selectedWallet.status} />
              </div>
              <div className="kv-item">
                <span>Currency</span>
                <strong className="mono">{selectedWallet.currency}</strong>
              </div>
              <div className="kv-item">
                <span>Available Balance</span>
                <strong className="mono">{formatMoney(selectedWallet.available_balance_minor, selectedWallet.currency)}</strong>
              </div>
              <div className="kv-item">
                <span>Reserved Balance</span>
                <strong className="mono">{formatMoney(selectedWallet.reserved_balance_minor, selectedWallet.currency)}</strong>
              </div>
            </div>

            {selectedWallet.wallet_type === 'CUSTOMER' && selectedWallet.status !== 'CLOSED' && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 6, borderTop: '1px solid var(--border-default)' }}>
                {selectedWallet.status === 'ACTIVE' && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={statusBusy}
                    onClick={() => handleStatusChange('FROZEN')}
                  >
                    <Lock size={14} /> Freeze Wallet
                  </button>
                )}
                {selectedWallet.status === 'FROZEN' && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={statusBusy}
                    onClick={() => handleStatusChange('ACTIVE')}
                  >
                    <Unlock size={14} /> Activate Wallet
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  disabled={statusBusy}
                  onClick={() => handleStatusChange('CLOSED')}
                >
                  Close Account
                </button>
              </div>
            )}

            <div>
              <h4 style={{ margin: '4px 0 10px', fontSize: 14 }}>Recent Ledger Journals</h4>
              {detailLoading ? (
                <LoadingPanel label="Loading ledger history…" />
              ) : walletJournals.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No ledger postings for this wallet yet.</p>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Journal</th>
                        <th>Type</th>
                        <th>Entry</th>
                        <th>Amount</th>
                        <th>Posted</th>
                      </tr>
                    </thead>
                    <tbody>
                      {walletJournals.map((j) => {
                        const myEntry = j.entries.find((e) => e.wallet_id === selectedWallet.id);
                        return (
                          <tr key={j.id}>
                            <td className="mono">{shortId(j.id)}</td>
                            <td><StatusBadge status={j.journal_type} /></td>
                            <td>{myEntry ? <StatusBadge status={myEntry.direction} /> : '—'}</td>
                            <td className="mono" style={{ fontWeight: 600 }}>
                              {myEntry ? formatMoney(myEntry.amount_minor, myEntry.currency) : '—'}
                            </td>
                            <td className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                              {formatTimestamp(j.posted_at)}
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
        )}
      </Modal>
    </div>
  );
}
