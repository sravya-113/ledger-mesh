import { useState, type ReactNode } from 'react';
import {
  Activity,
  ArrowLeftRight,
  ArrowUpDown,
  BookOpenCheck,
  LayoutDashboard,
  Menu,
  ReceiptText,
  Wallet,
} from 'lucide-react';

export type PageKey =
  | 'dashboard'
  | 'wallets'
  | 'transfer'
  | 'deposit-withdraw'
  | 'transactions'
  | 'ledger'
  | 'ops';

const NAV_ITEMS: Array<{ key: PageKey; label: string; group: string; icon: ReactNode }> = [
  { key: 'dashboard', label: 'Dashboard', group: 'Overview', icon: <LayoutDashboard size={17} /> },
  { key: 'wallets', label: 'Wallets', group: 'Accounts', icon: <Wallet size={17} /> },
  { key: 'transfer', label: 'Transfer Funds', group: 'Accounts', icon: <ArrowLeftRight size={17} /> },
  { key: 'deposit-withdraw', label: 'Deposit & Withdraw', group: 'Accounts', icon: <ArrowUpDown size={17} /> },
  { key: 'transactions', label: 'Transactions', group: 'Audit & Control', icon: <ReceiptText size={17} /> },
  { key: 'ledger', label: 'Ledger', group: 'Audit & Control', icon: <BookOpenCheck size={17} /> },
  { key: 'ops', label: 'System Operations', group: 'Infrastructure', icon: <Activity size={17} /> },
];

const PAGE_META: Record<PageKey, { title: string; subtitle: string }> = {
  dashboard: { title: 'Dashboard', subtitle: 'Live overview across isolated Wallet & Transaction services' },
  wallets: { title: 'Wallet Management', subtitle: 'Manage customer accounts, balances, and account statuses' },
  transfer: { title: 'Transfer Funds', subtitle: 'Asynchronous Kafka-coordinated Saga transfer workflow' },
  'deposit-withdraw': { title: 'Deposit & Withdraw', subtitle: 'Simulated clearing-account deposits and withdrawals' },
  transactions: { title: 'Transactions', subtitle: 'Searchable history, Saga lifecycle inspection, and reversals' },
  ledger: { title: 'Double-Entry Ledger', subtitle: 'Immutable balanced accounting journals and reconciliation' },
  ops: { title: 'System Operations', subtitle: 'Real service readiness, outbox/inbox queues, DLQ, and workers' },
};

interface LayoutProps {
  activePage: PageKey;
  onNavigate: (page: PageKey) => void;
  children: ReactNode;
}

export function Layout({ activePage, onNavigate, children }: LayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const meta = PAGE_META[activePage];
  const groups = ['Overview', 'Accounts', 'Audit & Control', 'Infrastructure'];

  return (
    <div className="app-shell">
      <div
        className={`sidebar-overlay${sidebarOpen ? ' open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />
      <aside className={`sidebar${sidebarOpen ? ' open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-mark">T</div>
          <div className="brand-text">
            <strong>Transactra</strong>
            <span>Distributed Ledger Sim</span>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Primary navigation">
          {groups.map((group) => (
            <div key={group}>
              <div className="nav-section-label">{group}</div>
              {NAV_ITEMS.filter((i) => i.group === group).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={`nav-item${activePage === item.key ? ' active' : ''}`}
                  onClick={() => {
                    onNavigate(item.key);
                    setSidebarOpen(false);
                  }}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="demo-pill">● Local Simulation</div>
          <div>Educational distributed-systems demo. No real banking or payment rails.</div>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label="Toggle navigation"
            >
              <Menu size={18} />
            </button>
            <div>
              <h1 className="topbar-title">{meta.title}</h1>
              <div className="topbar-subtitle">{meta.subtitle}</div>
            </div>
          </div>
          <div className="topbar-right">
            <span className="badge badge-neutral mono">INR · USD</span>
          </div>
        </header>

        <main className="content">{children}</main>
      </div>
    </div>
  );
}
