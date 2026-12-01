import { CheckCircle, XCircle } from 'lucide-react';
import { formatMoney } from '../../utils/format';
import StatusBadge from './StatusBadge';

export default function TransactionTable({ rows, admin = false, showCustomer = false, showSettlement = false, onProcess }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Reference</th>
            {(admin || showCustomer) && <th>Customer</th>}
            <th>Merchant</th>
            <th>Amount</th>
            <th>Category</th>
            <th>Date</th>
            <th>Status</th>
            {showSettlement && <th>Settlement</th>}
            {admin && <th>Action</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((transaction) => (
            <tr key={transaction.id}>
              <td>#{transaction.id}</td>
              <td className="mono">{transaction.reference}</td>
              {(admin || showCustomer) && <td>{transaction.customer}</td>}
              <td>{transaction.merchant}</td>
              <td>{formatMoney(transaction.amount)}</td>
              <td>{transaction.category}</td>
              <td>{new Date(transaction.created_at).toLocaleString()}</td>
              <td><StatusBadge status={transaction.status} /></td>
              {showSettlement && (
                <td>
                  {transaction.settlement_status ? (
                    <>
                      <StatusBadge status={transaction.settlement_status} />
                      {transaction.settlement_reference && (
                        <small className="table-subtext">{transaction.settlement_reference}</small>
                      )}
                    </>
                  ) : '—'}
                </td>
              )}
              {admin && (
                <td>
                  {transaction.status === 'PROVIDER_PENDING' ? (
                    <div className="actions">
                      <button className="tiny success" onClick={() => onProcess(transaction.id, 'SUCCESS')}>
                        <CheckCircle size={14} /> Success
                      </button>
                      <button className="tiny danger" onClick={() => onProcess(transaction.id, 'FAILED')}>
                        <XCircle size={14} /> Fail
                      </button>
                    </div>
                  ) : '—'}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <div className="empty">No records found yet.</div>}
    </div>
  );
}
