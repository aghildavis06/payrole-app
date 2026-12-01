import { formatMoney } from '../../utils/format';
import StatusBadge from './StatusBadge';

export default function SettlementTable({ batches, role }) {
  const admin = role === 'ADMIN';

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Batch reference</th>
            {admin && <th>Merchant</th>}
            <th>Amount</th>
            <th>Status</th>
            <th>Created</th>
          </tr>
        </thead>
        <tbody>
          {batches.map((batch) => (
            <tr key={batch.id}>
              <td className="mono">{batch.reference}</td>
              {admin && <td>{batch.merchant}</td>}
              <td>{formatMoney(batch.amount)}</td>
              <td><StatusBadge status={batch.status} /></td>
              <td>{new Date(batch.created_at).toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!batches.length && <div className="empty">No settlement batches created.</div>}
    </div>
  );
}
