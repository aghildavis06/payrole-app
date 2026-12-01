export default function StatusBadge({ status }) {
  const color =
    status === 'LEDGER_POSTED' || status === 'BALANCED' || status === 'MATCHED'
      ? 'green'
      : status === 'FAILED' || status === 'UNBALANCED' || status === 'MISMATCH'
        ? 'red'
        : status === 'PROVIDER_PENDING' || status === 'PENDING_SETTLEMENT'
          ? 'amber'
          : 'blue';

  return <span className={`badge ${color}`}>{status}</span>;
}
