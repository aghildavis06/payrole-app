import { useState } from 'react';
import { ShieldCheck, Store, Wallet } from 'lucide-react';

const demoAccounts = {
  CUSTOMER: { identifier: '+231770000001', password: '1234' },
  MERCHANT: { identifier: 'mer_demo_001', password: '1234' },
  ADMIN: { identifier: 'admin', password: 'admin123' },
};

const roleContent = {
  CUSTOMER: {
    eyebrow: 'CUSTOMER WALLET',
    title: 'Welcome back',
    description: 'Manage your balance and make simulated payments.',
    Icon: Wallet,
  },
  MERCHANT: {
    eyebrow: 'MERCHANT CONSOLE',
    title: 'Merchant workspace',
    description: 'Track incoming payments and settlement activity.',
    Icon: Store,
  },
  ADMIN: {
    eyebrow: 'OPERATIONS CONTROL',
    title: 'Operations sign in',
    description: 'Monitor transactions, ledger and reconciliation.',
    Icon: ShieldCheck,
  },
};

export default function LoginPage({ busy, error, onLogin, onClearMessage }) {
  const [role, setRole] = useState('CUSTOMER');
  const [identifier, setIdentifier] = useState(demoAccounts.CUSTOMER.identifier);
  const [password, setPassword] = useState(demoAccounts.CUSTOMER.password);
  const { eyebrow, title, description, Icon } = roleContent[role];

  function chooseRole(nextRole) {
    setRole(nextRole);
    setIdentifier(demoAccounts[nextRole].identifier);
    setPassword(demoAccounts[nextRole].password);
    onClearMessage();
  }

  function submit(event) {
    event.preventDefault();
    onLogin(identifier, password);
  }

  return (
    <div className={`login-wrap login-${role.toLowerCase()}`}>
      <div className="login-card">
        <div className="brand-mark"><Icon size={27} /></div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p className="muted">{description}</p>
        <div className="role-switch" aria-label="Choose login role">
          {Object.keys(roleContent).map((loginRole) => (
            <button
              key={loginRole}
              type="button"
              className={role === loginRole ? 'chosen' : ''}
              onClick={() => chooseRole(loginRole)}
            >
              {loginRole === 'ADMIN' ? 'Admin' : loginRole[0] + loginRole.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
        <form onSubmit={submit}>
          <label htmlFor="login-identifier">Login identifier</label>
          <input
            id="login-identifier"
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
            required
          />
          <label htmlFor="login-password">Password / PIN</label>
          <input
            id="login-password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
          <button className="primary full" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'} <span>→</span>
          </button>
        </form>
        {error && <div className="alert error">{error}</div>}
        <div className="demo">
          <b>Demo access</b>
          <span>Customer: +231770000001 / 1234</span>
          <span>Merchant: mer_demo_001 / 1234</span>
          <span>Admin: admin / admin123</span>
        </div>
      </div>
    </div>
  );
}
