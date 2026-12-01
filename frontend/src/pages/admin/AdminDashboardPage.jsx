import { Activity, ArrowLeftRight, CheckCircle, Receipt, RefreshCw, Store, Wallet, XCircle } from 'lucide-react';
import StatCard from '../../components/shared/StatCard';
import TransactionTable from '../../components/shared/TransactionTable';
import { formatMoney } from '../../utils/format';

export default function AdminDashboardPage({ data, profileName, transactions, onViewTransactions, onProcess, onSettle, onReconcile, onViewDirectory }) {
  return (
    <>
      <div className="welcome admin-welcome">
        <div>
          <span className="eyebrow">OPERATIONS CONTROL CENTER</span>
          <h3>Good day, {profileName}</h3>
          <p>Monitor payment activity, settlement and financial integrity.</p>
        </div>
        <div className="admin-actions">
          <button className="secondary" onClick={onViewDirectory}>Accounts directory</button>
          <button className="primary" onClick={onSettle}>＋ Create settlement</button>
          <button className="secondary" onClick={onReconcile}>Run reconciliation</button>
        </div>
      </div>
      <div className="stats">
        <StatCard label="Customers" value={data.customers} icon={Activity} />
        <StatCard label="Merchants" value={data.merchants} icon={Store} />
        <StatCard label="Transactions" value={data.transactions} icon={Receipt} />
        <StatCard label="Payment volume" value={formatMoney(data.volume)} icon={Wallet} />
        <StatCard label="Successful" value={data.successful} icon={CheckCircle} />
        <StatCard label="Pending" value={data.pending} icon={RefreshCw} />
        <StatCard label="Failed" value={data.failed} icon={XCircle} />
        <StatCard label="Merchant payable" value={formatMoney(data.merchant_payable)} icon={ArrowLeftRight} />
        <StatCard label="Settlement batches" value={data.settlement_batches} icon={ArrowLeftRight} sub={data.settlement_status} />
        <StatCard label="Simulated settlements" value={formatMoney(data.settlement_total)} icon={Wallet} />
      </div>
      <section className="panel">
        <div className="panel-head">
          <div><h3>Latest transactions</h3><p>Review and process pending payment callbacks</p></div>
          <button className="text-btn" onClick={onViewTransactions}>All transactions →</button>
        </div>
        <TransactionTable rows={transactions.slice(0, 8)} admin onProcess={onProcess} />
      </section>
    </>
  );
}
