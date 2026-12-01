import { useEffect, useState } from 'react';
import PortalLayout from '../components/layout/PortalLayout';
import AdminDashboardPage from '../pages/admin/AdminDashboardPage';
import AdminDirectoryPage from '../pages/admin/AdminDirectoryPage';
import LedgerPage from '../pages/admin/LedgerPage';
import ReconciliationPage from '../pages/admin/ReconciliationPage';
import CustomerDashboardPage from '../pages/customer/CustomerDashboardPage';
import PaymentPage from '../pages/customer/PaymentPage';
import LoginPage from '../pages/LoginPage';
import MerchantDashboardPage from '../pages/merchant/MerchantDashboardPage';
import SettlementsPage from '../pages/SettlementsPage';
import TransactionsPage from '../pages/TransactionsPage';
import { login, request } from '../services/api';

const routes = {
  CUSTOMER: {
    dashboard: '/customer/dashboard',
    pay: '/customer/payments',
    transactions: '/customer/transactions',
  },
  MERCHANT: {
    dashboard: '/merchant/dashboard',
    transactions: '/merchant/transactions',
    settlements: '/merchant/settlements',
  },
  ADMIN: {
    dashboard: '/admin/dashboard',
    transactions: '/admin/transactions',
    directory: '/admin/accounts',
    ledger: '/admin/ledger',
    settlements: '/admin/settlements',
    reconciliation: '/admin/reconciliation',
  },
};

function routeForPath(path) {
  for (const [role, pages] of Object.entries(routes)) {
    for (const [page, route] of Object.entries(pages)) {
      if (route === path) return { role, page };
    }
  }
  return null;
}

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [profile, setProfile] = useState(null);
  const [authLoading, setAuthLoading] = useState(() => Boolean(localStorage.getItem('token')));
  const [page, setPage] = useState(() => routeForPath(window.location.pathname)?.page || 'dashboard');
  const [data, setData] = useState(null);
  const [merchants, setMerchants] = useState([]);
  const [categories, setCategories] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [directoryMerchants, setDirectoryMerchants] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [batches, setBatches] = useState([]);
  const [ledger, setLedger] = useState(null);
  const [reconciliations, setReconciliations] = useState([]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const role = profile?.role;

  function flash(message) {
    setNotice(message);
    setError('');
    setTimeout(() => setNotice(''), 3500);
  }

  function fail(requestError) {
    setError(requestError.message);
    setNotice('');
  }

  function navigate(nextPage, replace = false) {
    const destination = routes[role]?.[nextPage];
    if (!destination) return;
    setPage(nextPage);
    if (window.location.pathname !== destination) {
      window.history[replace ? 'replaceState' : 'pushState']({}, '', destination);
    }
  }

  async function load() {
    if (!token || !profile) return;

    try {
      if (role === 'CUSTOMER') {
        const dashboard = await request('/customer/dashboard', token);
        setData(dashboard);
        setTransactions(await request('/customer/transactions', token));
        setMerchants(await request('/merchants', token));
        setCategories(await request('/payment-categories', token));
      } else if (role === 'MERCHANT') {
        const dashboard = await request('/merchant/dashboard', token);
        setData(dashboard);
        setTransactions(dashboard.transactions);
        setBatches(await request('/merchant/settlements', token));
      } else {
        setData(await request('/admin/overview', token));
        setTransactions(await request('/admin/transactions', token));
        setBatches(await request('/admin/settlements', token));
        setLedger(await request('/admin/ledger', token));
        setCustomers(await request('/admin/customers', token));
        setDirectoryMerchants(await request('/admin/merchants', token));
        setReconciliations(await request('/admin/reconciliations', token));
      }
    } catch (requestError) {
      fail(requestError);
    }
  }

  useEffect(() => {
    if (!token) {
      setAuthLoading(false);
      return undefined;
    }

    let cancelled = false;
    setAuthLoading(true);
    request('/auth/me', token)
      .then((authenticatedProfile) => {
        if (!cancelled) setProfile(authenticatedProfile);
      })
      .catch(() => {
        if (!cancelled) logout();
      })
      .finally(() => {
        if (!cancelled) setAuthLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    if (!profile) return undefined;
    const handlePopState = () => {
      const currentRoute = routeForPath(window.location.pathname);
      if (!currentRoute || currentRoute.role !== profile.role) {
        navigate('dashboard', true);
        return;
      }
      setPage(currentRoute.page);
    };
    handlePopState();
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [profile]);

  useEffect(() => {
    load();
  }, [profile, page]);

  useEffect(() => {
    if (!token || !profile) return undefined;
    const timer = setInterval(load, 10000);
    return () => clearInterval(timer);
  }, [token, profile]);

  function logout() {
    localStorage.removeItem('token');
    setToken('');
    setProfile(null);
    setData(null);
    setMerchants([]);
    setCategories([]);
    setCustomers([]);
    setDirectoryMerchants([]);
    setTransactions([]);
    setBatches([]);
    setLedger(null);
    setReconciliations([]);
    setPage('dashboard');
    window.history.replaceState({}, '', '/login');
    setNotice('');
    setError('');
    setBusy(false);
    setAuthLoading(false);
  }

  async function handleLogin(identifier, password) {
    setBusy(true);
    setError('');

    try {
      const result = await login(identifier, password);
      localStorage.setItem('token', result.access_token);
      setToken(result.access_token);
      setProfile({ name: result.name, role: result.role, identifier });
      const landingRoute = routeForPath(result.landing_page);
      const landingPage = landingRoute?.role === result.role ? landingRoute.page : 'dashboard';
      window.history.replaceState({}, '', result.landing_page || routes[result.role].dashboard);
      setPage(landingPage);
      setNotice('');
    } catch (requestError) {
      fail(requestError);
    } finally {
      setBusy(false);
    }
  }

  async function handlePayment(payment) {
    setBusy(true);
    try {
      await request('/customer/payments', token, {
        method: 'POST',
        body: JSON.stringify(payment),
      });
      flash('Payment initiated. Status: PROVIDER_PENDING');
      await load();
      return true;
    } catch (requestError) {
      fail(requestError);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function processPayment(id, outcome) {
    if (!window.confirm(`Confirm simulated ${outcome.toLowerCase()} for this payment?`)) return;
    try {
      await request(`/admin/transactions/${id}/process?outcome=${outcome}`, token, { method: 'POST' });
      flash(`Payment ${outcome.toLowerCase()} processed`);
      await load();
    } catch (requestError) {
      fail(requestError);
    }
  }

  async function createSettlement() {
    if (!window.confirm('Create settlement batches for all eligible posted payments?')) return;
    try {
      const result = await request('/admin/settlements', token, { method: 'POST' });
      flash(result.message);
      await load();
    } catch (requestError) {
      fail(requestError);
    }
  }

  async function runReconciliation() {
    try {
      const result = await request('/admin/reconcile', token, { method: 'POST' });
      flash(`Reconciliation ${result.transaction_status} / ${result.ledger_status} · ${result.reference}`);
      navigate('reconciliation');
      setReconciliations(await request('/admin/reconciliations', token));
    } catch (requestError) {
      fail(requestError);
    }
  }

  function renderPage() {
    if (page === 'dashboard' && role === 'CUSTOMER' && data) {
      return <CustomerDashboardPage data={data} onViewTransactions={() => navigate('transactions')} />;
    }
    if (page === 'pay' && role === 'CUSTOMER') {
      return <PaymentPage merchants={merchants} categories={categories} busy={busy} onPay={handlePayment} />;
    }
    if (page === 'dashboard' && role === 'MERCHANT' && data) {
      return <MerchantDashboardPage data={data} />;
    }
    if (page === 'dashboard' && role === 'ADMIN' && data) {
      return (
        <AdminDashboardPage
          data={data}
          profileName={profile.name}
          transactions={transactions}
          onViewTransactions={() => navigate('transactions')}
          onProcess={processPayment}
          onSettle={createSettlement}
          onReconcile={runReconciliation}
          onViewDirectory={() => navigate('directory')}
        />
      );
    }
    if (page === 'transactions') {
      return <TransactionsPage role={role} transactions={transactions} onProcess={processPayment} />;
    }
    if (page === 'directory' && role === 'ADMIN') {
      return <AdminDirectoryPage customers={customers} merchants={directoryMerchants} />;
    }
    if (page === 'ledger' && role === 'ADMIN' && ledger) {
      return <LedgerPage ledger={ledger} />;
    }
    if (page === 'settlements') {
      return <SettlementsPage role={role} batches={batches} onCreateSettlement={createSettlement} />;
    }
    if (page === 'reconciliation' && role === 'ADMIN') {
      return <ReconciliationPage records={reconciliations} onRun={runReconciliation} />;
    }
    return null;
  }

  if (authLoading && !profile) {
    return <main className="session-loading" role="status">Restoring your session…</main>;
  }

  if (!profile) {
    return <LoginPage busy={busy} error={error} onLogin={handleLogin} onClearMessage={() => { setError(''); setNotice(''); }} />;
  }

  return (
    <PortalLayout
      profile={profile}
      page={page}
      setPage={navigate}
      onLogout={logout}
      onRefresh={load}
      notice={notice}
      error={error}
    >
      {renderPage()}
    </PortalLayout>
  );
}
