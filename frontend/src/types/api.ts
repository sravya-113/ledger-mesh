export type CurrencyCode = 'INR' | 'USD';
export type WalletStatus = 'ACTIVE' | 'FROZEN' | 'CLOSED';
export type WalletType = 'CUSTOMER' | 'SYSTEM_CLEARING';
export type TransactionType = 'TRANSFER' | 'REVERSAL' | 'DEPOSIT' | 'WITHDRAWAL';
export type TransactionStatus =
  | 'PENDING'
  | 'RESERVING'
  | 'RESERVED'
  | 'SETTLING'
  | 'RELEASING'
  | 'COMPLETED'
  | 'FAILED'
  | 'EXPIRED';

export interface Wallet {
  id: string;
  owner_name: string;
  wallet_code: string;
  wallet_type: WalletType;
  currency: string;
  available_balance_minor: number;
  reserved_balance_minor: number;
  total_balance_minor: number;
  status: WalletStatus;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface WalletListResponse {
  items: Wallet[];
  total: number;
  limit: number;
  offset: number;
}

export interface LedgerEntry {
  id: string;
  journal_id: string;
  wallet_id: string;
  wallet_code: string | null;
  owner_name: string | null;
  direction: 'DEBIT' | 'CREDIT';
  amount_minor: number;
  currency: string;
  created_at: string;
}

export interface Journal {
  id: string;
  transaction_id: string;
  operation_key: string;
  journal_type: 'DEPOSIT' | 'WITHDRAWAL' | 'TRANSFER' | 'REVERSAL';
  currency: string;
  description: string;
  reversal_of_journal_id: string | null;
  posted_at: string;
  debit_total_minor: number;
  credit_total_minor: number;
  is_balanced: boolean;
  entries: LedgerEntry[];
}

export interface JournalListResponse {
  items: Journal[];
  total: number;
  limit: number;
  offset: number;
}

export interface ReconciliationItem {
  wallet_id: string;
  wallet_code: string;
  currency: string;
  projected_total_minor: number;
  ledger_net_minor: number;
  difference_minor: number;
  reconciled: boolean;
}

export interface ReconciliationResponse {
  all_reconciled: boolean;
  currency_sums: Record<string, number>;
  wallets_checked: number;
  discrepancies: ReconciliationItem[];
  checked_at: string;
}

export interface TransactionEvent {
  id: string;
  transaction_id: string;
  from_status: string | null;
  to_status: string;
  event_type: string;
  source: string;
  details: Record<string, unknown>;
  correlation_id: string;
  created_at: string;
}

export interface Transaction {
  id: string;
  transaction_type: TransactionType;
  source_wallet_id: string | null;
  destination_wallet_id: string | null;
  amount_minor: number;
  currency: string;
  description: string;
  status: TransactionStatus;
  failure_code: string | null;
  failure_reason: string | null;
  correlation_id: string;
  reversal_of_transaction_id: string | null;
  reservation_id: string | null;
  journal_id: string | null;
  version: number;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  events: TransactionEvent[];
}

export interface TransactionListResponse {
  items: Transaction[];
  total: number;
  limit: number;
  offset: number;
}

export interface TransactionSummary {
  total_transactions: number;
  completed_count: number;
  failed_count: number;
  expired_count: number;
  in_flight_count: number;
  status_distribution: Record<string, number>;
  type_distribution: Record<string, number>;
  volume_by_currency: Record<string, number>;
}

export interface WorkerHeartbeat {
  worker_name: string;
  status: string;
  details: Record<string, unknown>;
  last_seen_at: string;
}

export interface DlqEntry {
  id: string;
  event_id: string | null;
  topic: string;
  event_type: string | null;
  error_message: string;
  attempt_count: number;
  created_at: string;
}

export interface OutboxFailureEntry {
  id: string;
  event_type: string;
  status: string;
  attempt_count: number;
  last_error: string | null;
  created_at: string;
}

export interface ReservationItem {
  id: string;
  transaction_id: string;
  source_wallet_id: string;
  destination_wallet_id: string;
  amount_minor: number;
  currency: string;
  status: 'ACTIVE' | 'SETTLED' | 'RELEASED' | 'EXPIRED';
  reason: string | null;
  expires_at: string;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface WalletOpsStatus {
  service: string;
  db_ready: boolean;
  kafka_configured: boolean;
  outbox_pending: number;
  outbox_processing: number;
  outbox_published: number;
  outbox_failed: number;
  inbox_processed: number;
  inbox_duplicates: number;
  active_reservations: number;
  dlq_count: number;
  recent_dlq: DlqEntry[];
  workers: WorkerHeartbeat[];
  recent_outbox_failures: OutboxFailureEntry[];
  active_reservation_items: ReservationItem[];
}

export interface TransactionOpsStatus {
  service: string;
  db_ready: boolean;
  wallet_service_ready: boolean;
  kafka_configured: boolean;
  outbox_pending: number;
  outbox_processing: number;
  outbox_published: number;
  outbox_failed: number;
  inbox_processed: number;
  inbox_duplicates: number;
  dlq_count: number;
  stuck_transactions_count: number;
  stuck_transactions: Transaction[];
  recent_dlq: DlqEntry[];
  recent_outbox_failures: OutboxFailureEntry[];
  workers: WorkerHeartbeat[];
}
