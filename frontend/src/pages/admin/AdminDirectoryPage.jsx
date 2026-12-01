import { formatMoney } from '../../utils/format';

export default function AdminDirectoryPage({ customers, merchants }) {
  return (
    <>
      <section className="panel">
        <div className="panel-head">
          <div><h3>Customers</h3><p>Registered customer accounts and wallet balances.</p></div>
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Customer</th><th>Identifier</th><th>Mobile</th><th>Wallet</th><th>Balance</th></tr></thead>
            <tbody>
              {customers.map((customer) => (
                <tr key={customer.id}>
                  <td>{customer.name}</td>
                  <td>{customer.identifier}</td>
                  <td>{customer.mobile}</td>
                  <td className="mono">{customer.wallet_id}</td>
                  <td>{formatMoney(customer.balance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!customers.length && <div className="empty">No customer accounts found.</div>}
        </div>
      </section>
      <section className="panel">
        <div className="panel-head">
          <div><h3>Merchants</h3><p>Registered merchant accounts and payable balances.</p></div>
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Merchant</th><th>Identifier</th><th>Merchant ID</th><th>POS status</th><th>Payable</th></tr></thead>
            <tbody>
              {merchants.map((merchant) => (
                <tr key={merchant.id}>
                  <td>{merchant.name}</td>
                  <td>{merchant.identifier}</td>
                  <td className="mono">{merchant.merchant_code}</td>
                  <td>{merchant.pos_status}</td>
                  <td>{formatMoney(merchant.payable_balance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!merchants.length && <div className="empty">No merchant accounts found.</div>}
        </div>
      </section>
    </>
  );
}
