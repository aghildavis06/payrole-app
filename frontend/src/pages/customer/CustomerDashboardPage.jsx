import { Activity, CheckCircle, RefreshCw } from 'lucide-react';
import StatCard from '../../components/shared/StatCard';
import TransactionTable from '../../components/shared/TransactionTable';
import { formatMoney } from '../../utils/format';

export default function CustomerDashboardPage({ data, onViewTransactions }) {
  return (
    <>
      <div className="welcome">
        <div>
          <span className="eyebrow">YOUR WALLET</span>
          <h3>Hello, {data.name.split(' ')[0]} 👋</h3>
          <p>Here is what's happening with your wallet today.</p>
        </div>
        <div className="wallet-balance">
          <small>AVAILABLE BALANCE</small>
          <strong>{formatMoney(data.balance)}</strong>
          <span>{data.wallet_id}</span>
          <small className="account-mobile">Mobile: {data.mobile}</small>
        </div>
      </div>
      <div className="stats">
        <StatCard label="Total transactions" value={data.total_transactions} icon={Activity} />
        <StatCard label="Successful payments" value={data.successful} icon={CheckCircle} />
        <StatCard label="Pending payments" value={data.pending} icon={RefreshCw} />
      </div>
      <section className="panel">
        <div className="panel-head">
          <div><h3>Recent activity</h3><p>Your latest wallet transactions</p></div>
          <button className="text-btn" onClick={onViewTransactions}>View all →</button>
        </div>
        <TransactionTable rows={data.recent} />
      </section>
    </>
  );
}
