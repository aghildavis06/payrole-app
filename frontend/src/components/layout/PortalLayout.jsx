import {
  ArrowLeftRight,
  BookOpen,
  CreditCard,
  ClipboardCheck,
  LayoutDashboard,
  LogOut,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Store,
  Users,
  Wallet,
} from 'lucide-react';

const navigation = {
  CUSTOMER: [
    ['dashboard', 'Overview', LayoutDashboard],
    ['pay', 'Make a payment', CreditCard],
    ['transactions', 'Transactions', Receipt],
  ],
  MERCHANT: [
    ['dashboard', 'Overview', LayoutDashboard],
    ['transactions', 'Incoming payments', Receipt],
    ['settlements', 'Settlements', ArrowLeftRight],
  ],
  ADMIN: [
    ['dashboard', 'Overview', LayoutDashboard],
    ['transactions', 'Transactions', Receipt],
    ['directory', 'Accounts', Users],
    ['ledger', 'Ledger inspector', BookOpen],
    ['settlements', 'Settlements', ArrowLeftRight],
    ['reconciliation', 'Reconciliation', ClipboardCheck],
  ],
};

function pageTitle(page, role) {
  if (page === 'dashboard') return 'Overview';
  if (page === 'pay') return 'Make a payment';
  if (page === 'transactions') return role === 'MERCHANT' ? 'Incoming payments' : 'Transactions';
  if (page === 'directory') return 'Customer & merchant accounts';
  if (page === 'ledger') return 'Ledger inspector';
  if (page === 'settlements') return 'Settlement management';
  return 'Reconciliation';
}

export default function PortalLayout({ profile, page, setPage, onLogout, onRefresh, notice, error, children }) {
  const role = profile.role;

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="logo"><span><Wallet /></span> PayFlow</div>
        <div className="side-label">WORKSPACE</div>
        <nav>
          {navigation[role].map(([key, label, Icon]) => (
            <button key={key} className={page === key ? 'active' : ''} onClick={() => setPage(key)}>
              <Icon size={18} />{label}
            </button>
          ))}
        </nav>
        <div className="side-bottom">
          <div className="secure">
            <ShieldCheck size={17} />
            <span><b>Demo environment</b><small>Simulated transactions only</small></span>
          </div>
          <button className="logout" onClick={onLogout}><LogOut size={17} /> Sign out</button>
        </div>
      </aside>
      <main className="main">
        <header>
          <div>
            <div className="eyebrow">{role} PORTAL</div>
            <h2>{pageTitle(page, role)}</h2>
          </div>
          <div className="user">
            <div className="avatar">{profile.name?.[0]}</div>
            <div><b>{profile.name}</b><small>{role?.toLowerCase()}</small></div>
            <button className="icon-btn" onClick={onRefresh} title="Refresh"><RefreshCw size={17} /></button>
          </div>
        </header>
        {notice && <div className="alert success-alert">{notice}</div>}
        {error && <div className="alert error">{error}</div>}
        {children}
        <footer>PayFlow · Digital Wallet &amp; Settlement Simulator <span>Demo only · No real funds transferred</span></footer>
      </main>
    </div>
  );
}
