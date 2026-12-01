import SettlementTable from '../components/shared/SettlementTable';

export default function SettlementsPage({ role, batches, onCreateSettlement }) {
  const isAdmin = role === 'ADMIN';

  return (
    <section className="panel">
      <div className="panel-head">
        <div><h3>Settlement batches</h3><p>Simulated settlement records. No bank transfer is performed.</p></div>
        {isAdmin && <button className="primary" onClick={onCreateSettlement}>＋ Create settlement</button>}
      </div>
      <SettlementTable batches={batches} role={role} />
    </section>
  );
}
