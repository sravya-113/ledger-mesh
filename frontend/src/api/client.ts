import type {
  JournalListResponse,
  ReconciliationResponse,
  Transaction,
  TransactionListResponse,
  TransactionOpsStatus,
  TransactionSummary,
  Wallet,
  WalletListResponse,
  WalletOpsStatus,
  WalletStatus,
} from '../types/api';

const WALLET_BASE = (import.meta.env.VITE_WALLET_API_URL as string | undefined) || '/api/wallet';
const TX_BASE = (import.meta.env.VITE_TRANSACTION_API_URL as string | undefined) || '/api/transaction';

export class ApiError extends Error {
  code: string;
  status: number;
  details?: Record<string, unknown>;
  correlationId?: string;

  constructor(
    message: string,
    status: number,
    code = 'API_ERROR',
    details?: Record<string, unknown>,
    correlationId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.correlationId = correlationId;
  }
}

async function request<T>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const resp = await fetch(url, { ...options, headers });
  const correlationId = resp.headers.get('X-Correlation-ID') ?? undefined;

  if (!resp.ok) {
    let code = 'HTTP_ERROR';
    let message = `Request failed (${resp.status})`;
    let details: Record<string, unknown> | undefined;
    try {
      const data = (await resp.json()) as {
        error?: { code?: string; message?: string; details?: Record<string, unknown> };
      };
      if (data?.error) {
        code = data.error.code ?? code;
        message = data.error.message ?? message;
        details = data.error.details;
      }
    } catch {
      // keep default error text
    }
    throw new ApiError(message, resp.status, code, details, correlationId);
  }
  return (await resp.json()) as T;
}

export const walletApi = {
  listWallets(params?: { currency?: string; status?: string; include_system?: boolean; limit?: number; offset?: number }) {
    const q = new URLSearchParams();
    if (params?.currency) q.set('currency', params.currency);
    if (params?.status) q.set('status', params.status);
    if (params?.include_system) q.set('include_system', 'true');
    if (params?.limit) q.set('limit', String(params.limit));
    if (params?.offset !== undefined) q.set('offset', String(params.offset));
    const qs = q.toString();
    return request<WalletListResponse>(`${WALLET_BASE}/api/v1/wallets${qs ? `?${qs}` : ''}`);
  },

  getWallet(walletId: string) {
    return request<Wallet>(`${WALLET_BASE}/api/v1/wallets/${walletId}`);
  },

  createWallet(body: { owner_name: string; currency: string; wallet_code?: string }, idempotencyKey: string) {
    return request<Wallet>(`${WALLET_BASE}/api/v1/wallets`, {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify(body),
    });
  },

  updateStatus(walletId: string, status: WalletStatus, reason = '') {
    return request<Wallet>(`${WALLET_BASE}/api/v1/wallets/${walletId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, reason }),
    });
  },

  listWalletJournals(walletId: string, limit = 20, offset = 0) {
    return request<JournalListResponse>(`${WALLET_BASE}/api/v1/wallets/${walletId}/journals?limit=${limit}&offset=${offset}`);
  },

  listJournals(params?: {
    wallet_id?: string;
    transaction_id?: string;
    journal_type?: string;
    currency?: string;
    limit?: number;
    offset?: number;
  }) {
    const q = new URLSearchParams();
    if (params?.wallet_id) q.set('wallet_id', params.wallet_id);
    if (params?.transaction_id) q.set('transaction_id', params.transaction_id);
    if (params?.journal_type) q.set('journal_type', params.journal_type);
    if (params?.currency) q.set('currency', params.currency);
    if (params?.limit) q.set('limit', String(params.limit));
    if (params?.offset !== undefined) q.set('offset', String(params.offset));
    const qs = q.toString();
    return request<JournalListResponse>(`${WALLET_BASE}/api/v1/ledger/journals${qs ? `?${qs}` : ''}`);
  },

  reconcile() {
    return request<ReconciliationResponse>(`${WALLET_BASE}/api/v1/ledger/reconcile`);
  },

  opsStatus() {
    return request<WalletOpsStatus>(`${WALLET_BASE}/api/v1/ops/status`);
  },
};

export const transactionApi = {
  summary() {
    return request<TransactionSummary>(`${TX_BASE}/api/v1/transactions/summary`);
  },

  listTransactions(params?: {
    status?: string;
    type?: string;
    currency?: string;
    wallet_id?: string;
    search?: string;
    limit?: number;
    offset?: number;
  }) {
    const q = new URLSearchParams();
    if (params?.status) q.set('status', params.status);
    if (params?.type) q.set('type', params.type);
    if (params?.currency) q.set('currency', params.currency);
    if (params?.wallet_id) q.set('wallet_id', params.wallet_id);
    if (params?.search) q.set('search', params.search);
    if (params?.limit) q.set('limit', String(params.limit));
    if (params?.offset !== undefined) q.set('offset', String(params.offset));
    const qs = q.toString();
    return request<TransactionListResponse>(`${TX_BASE}/api/v1/transactions${qs ? `?${qs}` : ''}`);
  },

  getTransaction(transactionId: string) {
    return request<Transaction>(`${TX_BASE}/api/v1/transactions/${transactionId}`);
  },

  createTransfer(
    body: {
      source_wallet_id: string;
      destination_wallet_id: string;
      amount_minor: number;
      currency: string;
      description: string;
    },
    idempotencyKey: string,
  ) {
    return request<Transaction>(`${TX_BASE}/api/v1/transactions/transfers`, {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify(body),
    });
  },

  createDeposit(
    body: { wallet_id: string; amount_minor: number; currency: string; description: string },
    idempotencyKey: string,
  ) {
    return request<Transaction>(`${TX_BASE}/api/v1/transactions/deposits`, {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify(body),
    });
  },

  createWithdrawal(
    body: { wallet_id: string; amount_minor: number; currency: string; description: string },
    idempotencyKey: string,
  ) {
    return request<Transaction>(`${TX_BASE}/api/v1/transactions/withdrawals`, {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify(body),
    });
  },

  reverseTransaction(transactionId: string, reason: string, idempotencyKey: string) {
    return request<Transaction>(`${TX_BASE}/api/v1/transactions/${transactionId}/reverse`, {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify({ reason }),
    });
  },

  opsStatus() {
    return request<TransactionOpsStatus>(`${TX_BASE}/api/v1/ops/status`);
  },
};
