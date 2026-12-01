import StatusBadge from '../../components/shared/StatusBadge';

export default function ReconciliationPage({ records, onRun }) {
  const latest = records[0];

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h3>Payment and ledger reconciliation</h3>
          <p>Compare successful transactions, ledger postings, and simulated settlements.</p>
        </div>
        <button className="primary" onClick={onRun}>Run reconciliation</button>
      </div>
      {latest && (
        <div className="reconciliation-result">
          <div>
            <b>Latest run · {latest.reference}</b>
            <span>{new Date(latest.created_at).toLocaleString()}</span>
          </div>
          <div className="reconciliation-statuses">
            <span>Transactions <StatusBadge status={latest.transaction_status} /></span>
            <span>Ledger <StatusBadge status={latest.ledger_status} /></span>
            <span>Settlement <StatusBadge status={latest.settlement_status} /></span>
          </div>
          <p className={latest.transaction_status === 'MISMATCH' || latest.ledger_status === 'UNBALANCED' || latest.settlement_status === 'MISMATCH' ? 'reconciliation-issue' : ''}>
            {latest.details}
          </p>
        </div>
      )}
      <div className="table-wrap">
        <table>
          <thead><tr><th>Reference</th><th>Transactions</th><th>Ledger</th><th>Settlement</th><th>Details</th><th>Run at</th></tr></thead>
          <tbody>
            {records.map((record) => (
              <tr key={record.reference}>
                <td className="mono">{record.reference}</td>
                <td><StatusBadge status={record.transaction_status} /></td>
                <td><StatusBadge status={record.ledger_status} /></td>
                <td><StatusBadge status={record.settlement_status} /></td>
                <td>{record.details}</td>
                <td>{new Date(record.created_at).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!records.length && <div className="empty">No reconciliation runs yet. Run one to verify payment consistency.</div>}
      </div>
    </section>
  );
}
