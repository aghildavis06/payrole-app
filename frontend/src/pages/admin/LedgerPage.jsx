import { ArrowLeftRight } from 'lucide-react';
import StatCard from '../../components/shared/StatCard';
import StatusBadge from '../../components/shared/StatusBadge';
import { formatMoney } from '../../utils/format';

export default function LedgerPage({ ledger }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <div><h3>Double-entry ledger</h3><p>Every successful payment must have equal debit and credit entries.</p></div>
        <StatusBadge status={ledger.status} />
      </div>
      <div className="stats compact">
        <StatCard label="Total debit" value={formatMoney(ledger.total_debit)} icon={ArrowLeftRight} />
        <StatCard label="Total credit" value={formatMoney(ledger.total_credit)} icon={ArrowLeftRight} />
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Entry ID</th><th>Transaction reference</th><th>Account</th><th>Debit</th><th>Credit</th><th>Date</th><th>Description</th></tr></thead>
          <tbody>
            {ledger.entries.map((entry) => (
              <tr key={entry.id}>
                <td>#{entry.id}</td>
                <td className="mono">{entry.transaction_reference}</td>
                <td>{entry.account}</td>
                <td>{formatMoney(entry.debit)}</td>
                <td>{formatMoney(entry.credit)}</td>
                <td>{new Date(entry.created_at).toLocaleString()}</td>
                <td>{entry.description}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!ledger.entries.length && <div className="empty">No ledger postings yet.</div>}
      </div>
    </section>
  );
}
