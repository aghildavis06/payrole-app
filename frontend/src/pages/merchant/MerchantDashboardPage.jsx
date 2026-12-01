import { ArrowLeftRight, CheckCircle, RefreshCw } from 'lucide-react';
import StatCard from '../../components/shared/StatCard';
import TransactionTable from '../../components/shared/TransactionTable';
import { formatMoney } from '../../utils/format';

export default function MerchantDashboardPage({ data }) {
  return (
    <>
      <div className="welcome">
        <div>
          <span className="eyebrow">MERCHANT WORKSPACE</span>
          <h3>Welcome, {data.name}</h3>
          <p>Monitor incoming customer payments and settlements.</p>
        </div>
        <div className="wallet-balance">
          <small>PAYABLE BALANCE</small>
          <strong>{formatMoney(data.payable_balance)}</strong>
          <span>{data.merchant_code} · POS {data.pos_status}</span>
        </div>
      </div>
      <div className="stats">
        <StatCard label="Incoming payments" value={data.total_incoming} icon={ArrowLeftRight} />
        <StatCard label="Successful payments" value={data.successful} icon={CheckCircle} />
        <StatCard label="Pending payments" value={data.pending} icon={RefreshCw} />
      </div>
      <section className="panel">
        <div className="panel-head">
          <div><h3>Recent incoming payments</h3><p>Payment status updates automatically every 10 seconds</p></div>
        </div>
        <TransactionTable rows={data.transactions.slice(0, 8)} showCustomer showSettlement />
      </section>
    </>
  );
}
