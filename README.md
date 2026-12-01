# PayFlow — Digital Wallet & Settlement Simulator

A machine-test implementation using React + Vite, FastAPI, SQLAlchemy and PostgreSQL.
All payments and settlements are simulated; no real money or banking integrations.

The application has separate customer, merchant, and admin experiences. Successful login
uses role-specific URLs; backend authorization remains authoritative for protected data.

## Requirements
- Python 3.10+
- Node.js 18+
- PostgreSQL 14+

## 1. Backend
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env   # Windows; use cp on macOS/Linux
```
Create a PostgreSQL database named `payflow`, then set `DATABASE_URL` and a generated
`SECRET_KEY` in `.env`. The backend loads that file at startup.
```bash
alembic upgrade head
uvicorn app.main:app --reload
```
API docs: http://localhost:8000/docs

Alembic migrations create and version the database schema. Run `alembic upgrade head`
from the `backend` directory before starting the API. Startup seeds payment categories
and demo accounts and backfills wallet rows for existing customers; it does not modify
the schema.

For an existing database whose tables were created before Alembic was added, back it up
and verify that its schema matches the initial migration before running
`alembic stamp head`. Stamping only records the current migration version; it does not
create or alter tables.

For later model changes, create and review a migration, then apply it:
```bash
alembic revision --autogenerate -m "describe schema change"
alembic upgrade head
```
Commit migration files with the application code and run `alembic upgrade head` as a
deployment/release step before starting the API.

## 2. Frontend
```bash
cd frontend
npm install
npm run dev
```
Open http://localhost:5173

## Portal modules

| Role | Main features |
|---|---|
| Customer | Wallet and mobile details, Food/Water payment initiation with confirmation, own transaction history and statuses |
| Merchant | Incoming payments with customer details, payable balance, per-payment settlement state, settlement history |
| Admin | Customer/merchant directory, searchable and status-filtered transactions, success/failure simulation, settlement batches, ledger inspector, reconciliation history |

The frontend routes after login are `/customer/dashboard`, `/merchant/dashboard`, and
`/admin/dashboard`. Other navigation items also use role-specific URLs and redirect to the
role's dashboard if opened under the wrong role. Merchant updates poll every 10 seconds.

## Frontend structure
```text
frontend/src/
├── app/                 # App state, API orchestration, and page selection
├── components/
│   ├── layout/          # Shared portal shell and navigation
│   └── shared/          # Reusable cards, tables, and status badges
├── pages/
│   ├── admin/           # Admin dashboard and ledger
│   ├── customer/        # Customer dashboard and payment form
│   ├── merchant/        # Merchant dashboard
│   ├── LoginPage.jsx
│   ├── SettlementsPage.jsx
│   └── TransactionsPage.jsx
├── services/            # REST API client
├── utils/               # Formatting helpers
├── main.jsx             # React entry point
└── style.css            # Global styles
```

## Demo credentials
| Role | Identifier | Password / PIN |
|---|---|---|
| Customer | +231770000001 | 1234 |
| Merchant | mer_demo_001 | 1234 |
| Admin | admin | admin123 |

## Implemented workflow
1. Customer creates payment; transaction starts as `PROVIDER_PENDING`.
2. Admin approves it (`LEDGER_POSTED`) or marks it `FAILED`.
3. Success debits the customer wallet, credits merchant payable and creates balanced double-entry ledger records.
4. Admin creates a settlement batch from eligible, not-yet-settled posted transactions.
5. Admin runs reconciliation across successful transactions, per-transaction debit/credit entries, and settlement batch totals. Mismatches are reported in the reconciliation page and retained in history.

## Important implementation notes
- Money is stored as `Numeric(14,2)` (never float).
- Financial state changes run inside database transactions.
- Admin payment processing locks the transaction row where supported and rejects duplicate processing.
- Settlement rows have a unique transaction constraint to prevent double inclusion.
- API endpoints enforce role access on the backend.
- This is a demonstration simulator, not a production financial system.
- Database schema changes are managed through Alembic migrations in `backend/alembic/versions/`.

## Suggested interview demo
Log in as customer and create a Food payment. Log in as admin and simulate success. Show the updated customer wallet and merchant payable. Create a settlement batch and run reconciliation. Repeat with a failed payment to show that balances and ledger are unchanged.
