import { useState } from 'react';
import { CreditCard } from 'lucide-react';

export default function PaymentPage({ merchants, categories, busy, onPay }) {
  const [merchantId, setMerchantId] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Food');

  async function submit(event) {
    event.preventDefault();
    const merchant = merchants.find((item) => item.id === Number(merchantId));
    if (!merchant) return;
    const confirmed = window.confirm(
      `Confirm simulated payment?\n\nMerchant: ${merchant.name}\nAmount: LRD ${amount}\nCategory: ${category}`,
    );
    if (!confirmed) return;
    const succeeded = await onPay({ merchant_id: Number(merchantId), amount, category });
    if (succeeded) setAmount('');
  }

  return (
    <div className="form-panel">
      <div className="form-intro">
        <div className="stat-icon"><CreditCard /></div>
        <h3>Send a payment</h3>
        <p>Choose a registered merchant and confirm your simulated payment.</p>
      </div>
      <form onSubmit={submit}>
        <label htmlFor="payment-merchant">Merchant</label>
        <select id="payment-merchant" required value={merchantId} onChange={(event) => setMerchantId(event.target.value)}>
          <option value="">Select merchant</option>
          {merchants.map((merchant) => (
            <option key={merchant.id} value={merchant.id}>{merchant.name} · {merchant.code}</option>
          ))}
        </select>
        <label htmlFor="payment-amount">Payment amount (LRD)</label>
        <input
          id="payment-amount"
          type="number"
          min="0.01"
          step="0.01"
          placeholder="0.00"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          required
        />
        <label>Payment category</label>
        <div className="category-picks" role="group" aria-label="Payment category">
          {categories.map((paymentCategory) => (
            <button
              key={paymentCategory}
              type="button"
              className={category === paymentCategory ? 'chosen' : ''}
              aria-pressed={category === paymentCategory}
              onClick={() => setCategory(paymentCategory)}
            >
              {paymentCategory === 'Food' ? '🍽️' : '💧'} {paymentCategory}
            </button>
          ))}
        </div>
        <div className="note">
          Payments start as <b>PROVIDER_PENDING</b>. Your wallet is only debited after an administrator simulates success.
        </div>
        <button className="primary" disabled={busy || !merchantId}>
          {busy ? 'Processing…' : 'Continue to payment'} →
        </button>
      </form>
    </div>
  );
}
