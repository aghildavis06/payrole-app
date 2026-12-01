import { useState } from 'react';
import TransactionTable from '../components/shared/TransactionTable';

export default function TransactionsPage({ role, transactions, onProcess }) {
  const [filter, setFilter] = useState('ALL');
  const [query, setQuery] = useState('');
  const isAdmin = role === 'ADMIN';
  const normalizedQuery = query.trim().toLowerCase();
  const filteredTransactions = transactions.filter((transaction) => {
    const matchesStatus = filter === 'ALL' || transaction.status === filter;
    const matchesQuery = !normalizedQuery || [
      transaction.id,
      transaction.reference,
      transaction.customer,
      transaction.merchant,
      transaction.amount,
      transaction.category,
    ].some((value) => String(value || '').toLowerCase().includes(normalizedQuery));
    return matchesStatus && matchesQuery;
  });

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h3>{isAdmin ? 'All transactions' : 'Payment history'}</h3>
          <p>Search and review payment status across the workflow.</p>
        </div>
        <div className="table-filters">
          <input
            className="filter-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search ID, merchant, category…"
            aria-label="Search transactions"
          />
          <select className="filter" value={filter} onChange={(event) => setFilter(event.target.value)}>
            <option value="ALL">All statuses</option>
            <option>PROVIDER_PENDING</option>
            <option>LEDGER_POSTED</option>
            <option>FAILED</option>
          </select>
        </div>
      </div>
      <TransactionTable
        rows={filteredTransactions}
        admin={isAdmin}
        showCustomer={role === 'MERCHANT'}
        showSettlement={role === 'MERCHANT'}
        onProcess={onProcess}
      />
    </section>
  );
}
