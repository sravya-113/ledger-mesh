import { useState } from 'react';
import { Layout, type PageKey } from './components/Layout';
import { DashboardPage } from './pages/DashboardPage';
import { WalletsPage } from './pages/WalletsPage';
import { TransferPage } from './pages/TransferPage';
import { DepositWithdrawPage } from './pages/DepositWithdrawPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { LedgerPage } from './pages/LedgerPage';
import { SystemOpsPage } from './pages/SystemOpsPage';

export function App() {
  const [page, setPage] = useState<PageKey>('dashboard');

  const renderPage = () => {
    switch (page) {
      case 'dashboard':
        return <DashboardPage onNavigate={setPage} />;
      case 'wallets':
        return <WalletsPage />;
      case 'transfer':
        return <TransferPage />;
      case 'deposit-withdraw':
        return <DepositWithdrawPage />;
      case 'transactions':
        return <TransactionsPage />;
      case 'ledger':
        return <LedgerPage />;
      case 'ops':
        return <SystemOpsPage />;
      default:
        return <DashboardPage onNavigate={setPage} />;
    }
  };

  return (
    <Layout activePage={page} onNavigate={setPage}>
      {renderPage()}
    </Layout>
  );
}

export default App;
