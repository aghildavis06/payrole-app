import os, uuid
from collections import defaultdict
from pathlib import Path
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from enum import Enum

from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from jose import jwt, JWTError
from passlib.context import CryptContext
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import (create_engine, Column, Integer, String, DateTime, ForeignKey,
                        Numeric, Enum as SAEnum, Boolean, UniqueConstraint, func)
from sqlalchemy.orm import declarative_base, relationship, sessionmaker, Session

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://postgres:aghil@localhost:5432/payflow")
SECRET_KEY = os.getenv("SECRET_KEY", "dev-only-change-me")
ALGORITHM = "HS256"
TOKEN_MINUTES = int(os.getenv("ACCESS_TOKEN_MINUTES", "480"))

engine = create_engine(DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
Base = declarative_base()
pwd = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2 = OAuth2PasswordBearer(tokenUrl="/api/auth/login")

class Role(str, Enum):
    CUSTOMER = "CUSTOMER"
    MERCHANT = "MERCHANT"
    ADMIN = "ADMIN"

class PaymentStatus(str, Enum):
    PROVIDER_PENDING = "PROVIDER_PENDING"
    LEDGER_POSTED = "LEDGER_POSTED"
    FAILED = "FAILED"

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True)
    identifier = Column(String(80), unique=True, nullable=False, index=True)
    full_name = Column(String(120), nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(SAEnum(Role), nullable=False)
    active = Column(Boolean, default=True, nullable=False)

class Customer(Base):
    __tablename__ = "customers"
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True, nullable=False)
    mobile = Column(String(30), nullable=False)
    wallet_id = Column(String(40), unique=True, nullable=False)
    balance = Column(Numeric(14,2), default=Decimal("1000.00"), nullable=False)
    user = relationship("User")
    wallet = relationship("Wallet", back_populates="customer", uselist=False)

class Wallet(Base):
    __tablename__ = "wallets"
    id = Column(Integer, primary_key=True)
    customer_id = Column(Integer, ForeignKey("customers.id"), unique=True, nullable=False)
    wallet_id = Column(String(40), unique=True, nullable=False)
    balance = Column(Numeric(14,2), default=Decimal("1000.00"), nullable=False)
    customer = relationship("Customer", back_populates="wallet")

class PaymentCategory(Base):
    __tablename__ = "payment_categories"
    id = Column(Integer, primary_key=True)
    name = Column(String(20), unique=True, nullable=False)

class Merchant(Base):
    __tablename__ = "merchants"
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True, nullable=False)
    merchant_code = Column(String(40), unique=True, nullable=False)
    pos_status = Column(String(20), default="ACTIVE")
    payable_balance = Column(Numeric(14,2), default=Decimal("0.00"), nullable=False)
    user = relationship("User")

class Transaction(Base):
    __tablename__ = "transactions"
    id = Column(Integer, primary_key=True)
    reference = Column(String(40), unique=True, nullable=False, index=True)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=False)
    merchant_id = Column(Integer, ForeignKey("merchants.id"), nullable=False)
    amount = Column(Numeric(14,2), nullable=False)
    category = Column(String(20), ForeignKey("payment_categories.name"), nullable=False)
    status = Column(SAEnum(PaymentStatus), default=PaymentStatus.PROVIDER_PENDING, nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    processed_at = Column(DateTime(timezone=True), nullable=True)
    customer = relationship("Customer")
    merchant = relationship("Merchant")
    settlement_item = relationship("SettlementItem", back_populates="transaction", uselist=False)

class LedgerEntry(Base):
    __tablename__ = "ledger_entries"
    id = Column(Integer, primary_key=True)
    transaction_id = Column(Integer, ForeignKey("transactions.id"), nullable=False)
    account = Column(String(80), nullable=False)
    debit = Column(Numeric(14,2), default=Decimal("0.00"), nullable=False)
    credit = Column(Numeric(14,2), default=Decimal("0.00"), nullable=False)
    description = Column(String(255), nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    transaction = relationship("Transaction")

class SettlementBatch(Base):
    __tablename__ = "settlement_batches"
    id = Column(Integer, primary_key=True)
    reference = Column(String(40), unique=True, nullable=False)
    merchant_id = Column(Integer, ForeignKey("merchants.id"), nullable=False)
    amount = Column(Numeric(14,2), nullable=False)
    status = Column(String(40), default="SETTLEMENT_SIMULATED_ONLY")
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    merchant = relationship("Merchant")
    items = relationship("SettlementItem", back_populates="batch")

class SettlementItem(Base):
    __tablename__ = "settlement_items"
    id = Column(Integer, primary_key=True)
    batch_id = Column(Integer, ForeignKey("settlement_batches.id"), nullable=False)
    transaction_id = Column(Integer, ForeignKey("transactions.id"), nullable=False)
    __table_args__ = (UniqueConstraint("transaction_id", name="uq_settlement_transaction"),)
    batch = relationship("SettlementBatch", back_populates="items")
    transaction = relationship("Transaction", back_populates="settlement_item")

class Reconciliation(Base):
    __tablename__ = "reconciliations"
    id = Column(Integer, primary_key=True)
    reference = Column(String(40), unique=True, nullable=False)
    transaction_status = Column(String(20), nullable=False)
    ledger_status = Column(String(20), nullable=False)
    settlement_status = Column(String(30), nullable=False)
    details = Column(String(500), nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

def get_db():
    db = SessionLocal()
    try: yield db
    finally: db.close()

def serialize_tx(t):
    settlement_item = t.settlement_item
    settlement_batch = settlement_item.batch if settlement_item else None
    return {"id": t.id, "reference": t.reference, "customer": t.customer.user.full_name,
            "merchant": t.merchant.user.full_name, "merchant_id": t.merchant_id,
            "amount": str(t.amount), "category": t.category, "status": t.status.value,
            "created_at": t.created_at.isoformat(), "processed_at": t.processed_at.isoformat() if t.processed_at else None,
            "settlement_status": settlement_batch.status if settlement_batch else (
                "PENDING_SETTLEMENT" if t.status == PaymentStatus.LEDGER_POSTED else None),
            "settlement_reference": settlement_batch.reference if settlement_batch else None}

def serialize_batch(b):
    return {"id": b.id, "reference": b.reference, "merchant": b.merchant.user.full_name,
            "merchant_id": b.merchant_id, "amount": str(b.amount), "status": b.status,
            "created_at": b.created_at.isoformat()}

def current_user(token: str = Depends(oauth2), db: Session = Depends(get_db)):
    error = HTTPException(status_code=401, detail="Invalid or expired session",
                          headers={"WWW-Authenticate": "Bearer"})
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user = db.query(User).filter(User.id == int(payload["sub"]), User.active == True).first()
        if not user: raise error
        return user
    except (JWTError, KeyError, ValueError): raise error

def require(*roles):
    def checker(user: User = Depends(current_user)):
        if user.role not in roles: raise HTTPException(403, "You are not authorized for this operation")
        return user
    return checker

def seed(db):
    for category_name in ("Food", "Water"):
        if not db.query(PaymentCategory).filter_by(name=category_name).first():
            db.add(PaymentCategory(name=category_name))
    if not db.query(User).count():
        customer_user = User(identifier="+231770000001", full_name="Demo Customer",
                             password_hash=pwd.hash("1234"), role=Role.CUSTOMER)
        merchant_user = User(identifier="mer_demo_001", full_name="Market Stall",
                             password_hash=pwd.hash("1234"), role=Role.MERCHANT)
        admin_user = User(identifier="admin", full_name="Operations Admin",
                          password_hash=pwd.hash("admin123"), role=Role.ADMIN)
        db.add_all([customer_user, merchant_user, admin_user])
        db.flush()
        customer = Customer(user_id=customer_user.id, mobile="+231770000001",
                            wallet_id="WALLET-DEMO-001", balance=Decimal("1000.00"))
        db.add(customer)
        db.add(Merchant(user_id=merchant_user.id, merchant_code="mer_demo_001"))
        db.flush()
        db.add(Wallet(customer_id=customer.id, wallet_id=customer.wallet_id,
                      balance=customer.balance))
    db.flush()
    for customer in db.query(Customer).all():
        if not db.query(Wallet).filter_by(customer_id=customer.id).first():
            db.add(Wallet(customer_id=customer.id, wallet_id=customer.wallet_id,
                          balance=customer.balance))
    db.commit()

app = FastAPI(title="PayFlow Digital Wallet API", version="1.0.0")
frontend_origin = os.getenv("FRONTEND_ORIGIN", "http://localhost:5173")
frontend_origins = [frontend_origin]
if frontend_origin in ("http://localhost:5173", "http://127.0.0.1:5173"):
    frontend_origins = ["http://localhost:5173", "http://127.0.0.1:5173"]
app.add_middleware(CORSMiddleware, allow_origins=frontend_origins,
                   allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

@app.on_event("startup")
def startup():
    db = SessionLocal()
    try: seed(db)
    finally: db.close()

class PaymentIn(BaseModel):
    merchant_id: int
    amount: Decimal = Field(gt=0, max_digits=14, decimal_places=2)
    category: str

    @field_validator("category")
    @classmethod
    def validate_category(cls, category: str) -> str:
        if category not in ("Food", "Water"):
            raise ValueError("Category must be Food or Water")
        return category

@app.get("/api/health")
def health(): return {"status":"ok"}

@app.get("/api/payment-categories")
def payment_categories(user: User = Depends(current_user), db: Session = Depends(get_db)):
    return [category.name for category in db.query(PaymentCategory).order_by(PaymentCategory.id).all()]

@app.post("/api/auth/login")
def login(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.identifier == form.username, User.active == True).first()
    if not user or not pwd.verify(form.password, user.password_hash):
        raise HTTPException(401, "Invalid identifier or password")
    token = jwt.encode({"sub": str(user.id), "exp": datetime.now(timezone.utc)+timedelta(minutes=TOKEN_MINUTES)},
                       SECRET_KEY, algorithm=ALGORITHM)
    landing = {Role.CUSTOMER:"/customer/dashboard", Role.MERCHANT:"/merchant/dashboard",
               Role.ADMIN:"/admin/dashboard"}[user.role]
    return {"access_token":token, "token_type":"bearer", "role":user.role.value,
            "name":user.full_name, "landing_page":landing}

@app.get("/api/auth/me")
def me(user: User = Depends(current_user)):
    return {"id":user.id,"name":user.full_name,"role":user.role.value,"identifier":user.identifier}

@app.get("/api/customer/dashboard")
def customer_dashboard(user: User = Depends(require(Role.CUSTOMER)), db: Session = Depends(get_db)):
    c = db.query(Customer).filter_by(user_id=user.id).first()
    wallet = db.query(Wallet).filter_by(customer_id=c.id).first()
    txs = db.query(Transaction).filter_by(customer_id=c.id).order_by(Transaction.created_at.desc()).limit(5).all()
    all_txs = db.query(Transaction).filter_by(customer_id=c.id).all()
    return {"name":user.full_name,"mobile":c.mobile,"wallet_id":wallet.wallet_id,"balance":str(wallet.balance),
            "total_transactions":len(all_txs),
            "successful":sum(t.status == PaymentStatus.LEDGER_POSTED for t in all_txs),
            "pending":sum(t.status == PaymentStatus.PROVIDER_PENDING for t in all_txs),
            "recent":[serialize_tx(t) for t in txs]}

@app.get("/api/merchants")
def merchants(user: User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.query(Merchant).join(User).filter(User.active == True).all()
    return [{"id":m.id,"name":m.user.full_name,"code":m.merchant_code} for m in rows]

@app.post("/api/customer/payments")
def create_payment(data: PaymentIn, user: User = Depends(require(Role.CUSTOMER)), db: Session = Depends(get_db)):
    c = db.query(Customer).filter_by(user_id=user.id).with_for_update().first()
    wallet = db.query(Wallet).filter_by(customer_id=c.id).with_for_update().first()
    merchant = db.query(Merchant).filter_by(id=data.merchant_id).first()
    if not merchant: raise HTTPException(404,"Merchant not found")
    if data.amount <= 0: raise HTTPException(422,"Amount must be greater than zero")
    if data.amount > wallet.balance: raise HTTPException(400,"Insufficient wallet balance")
    tx = Transaction(reference="PAY-"+uuid.uuid4().hex[:12].upper(), customer_id=c.id,
                     merchant_id=merchant.id, amount=data.amount, category=data.category,
                     status=PaymentStatus.PROVIDER_PENDING)
    db.add(tx); db.commit(); db.refresh(tx)
    return serialize_tx(tx)

@app.get("/api/customer/transactions")
def customer_transactions(user: User = Depends(require(Role.CUSTOMER)), db: Session = Depends(get_db)):
    c = db.query(Customer).filter_by(user_id=user.id).first()
    return [serialize_tx(t) for t in db.query(Transaction).filter_by(customer_id=c.id).order_by(Transaction.created_at.desc()).all()]

@app.get("/api/merchant/dashboard")
def merchant_dashboard(user: User = Depends(require(Role.MERCHANT)), db: Session = Depends(get_db)):
    m = db.query(Merchant).filter_by(user_id=user.id).first()
    txs = db.query(Transaction).filter_by(merchant_id=m.id).order_by(Transaction.created_at.desc()).all()
    return {"name":user.full_name,"merchant_code":m.merchant_code,"pos_status":m.pos_status,
            "total_incoming":len(txs),"payable_balance":str(m.payable_balance),
            "pending":sum(t.status == PaymentStatus.PROVIDER_PENDING for t in txs),
            "successful":sum(t.status == PaymentStatus.LEDGER_POSTED for t in txs),
            "transactions":[serialize_tx(t) for t in txs]}

@app.get("/api/merchant/settlements")
def merchant_settlements(user: User = Depends(require(Role.MERCHANT)), db: Session = Depends(get_db)):
    m = db.query(Merchant).filter_by(user_id=user.id).first()
    return [serialize_batch(b) for b in db.query(SettlementBatch).filter_by(merchant_id=m.id).order_by(SettlementBatch.created_at.desc()).all()]

@app.get("/api/admin/overview")
def admin_overview(user: User = Depends(require(Role.ADMIN)), db: Session = Depends(get_db)):
    txs = db.query(Transaction).all()
    merchants_count = db.query(Merchant).count()
    customers_count = db.query(Customer).count()
    batches = db.query(SettlementBatch).all()
    settlement_total = sum((batch.amount for batch in batches), Decimal("0.00"))
    return {"customers":customers_count,"merchants":merchants_count,"transactions":len(txs),
            "successful":sum(t.status == PaymentStatus.LEDGER_POSTED for t in txs),
            "pending":sum(t.status == PaymentStatus.PROVIDER_PENDING for t in txs),
            "failed":sum(t.status == PaymentStatus.FAILED for t in txs),
            "volume":str(sum((t.amount for t in txs if t.status == PaymentStatus.LEDGER_POSTED),Decimal("0.00"))),
            "merchant_payable":str(sum((m.payable_balance for m in db.query(Merchant).all()),Decimal("0.00"))),
            "settlement_batches":len(batches),"settlement_total":str(settlement_total),
            "settlement_status":"SETTLEMENT_SIMULATED_ONLY" if batches else "NO_SETTLEMENTS"}

@app.get("/api/admin/customers")
def admin_customers(user: User = Depends(require(Role.ADMIN)), db: Session = Depends(get_db)):
    customers = db.query(Customer).join(User).order_by(User.full_name).all()
    return [{"id":customer.id,"name":customer.user.full_name,"identifier":customer.user.identifier,
             "mobile":customer.mobile,"wallet_id":customer.wallet.wallet_id,
             "balance":str(customer.wallet.balance)}
            for customer in customers]

@app.get("/api/admin/merchants")
def admin_merchants(user: User = Depends(require(Role.ADMIN)), db: Session = Depends(get_db)):
    merchants = db.query(Merchant).join(User).order_by(User.full_name).all()
    return [{"id":merchant.id,"name":merchant.user.full_name,"identifier":merchant.user.identifier,
             "merchant_code":merchant.merchant_code,"pos_status":merchant.pos_status,
             "payable_balance":str(merchant.payable_balance)} for merchant in merchants]

@app.get("/api/admin/transactions")
def admin_transactions(user: User = Depends(require(Role.ADMIN)), db: Session = Depends(get_db)):
    return [serialize_tx(t) for t in db.query(Transaction).order_by(Transaction.created_at.desc()).all()]

@app.post("/api/admin/transactions/{tx_id}/process")
def process_payment(tx_id: int, outcome: str, user: User = Depends(require(Role.ADMIN)), db: Session = Depends(get_db)):
    if outcome not in ("SUCCESS","FAILED"): raise HTTPException(422,"Outcome must be SUCCESS or FAILED")
    try:
        tx = db.query(Transaction).filter_by(id=tx_id).with_for_update().first()
        if not tx: raise HTTPException(404,"Transaction not found")
        if tx.status != PaymentStatus.PROVIDER_PENDING: raise HTTPException(409,"Transaction has already been processed")
        tx.processed_at = datetime.now(timezone.utc)
        if outcome == "FAILED":
            tx.status = PaymentStatus.FAILED
        else:
            customer = db.query(Customer).filter_by(id=tx.customer_id).with_for_update().first()
            wallet = db.query(Wallet).filter_by(customer_id=customer.id).with_for_update().first()
            merchant = db.query(Merchant).filter_by(id=tx.merchant_id).with_for_update().first()
            if wallet.balance < tx.amount: raise HTTPException(409,"Insufficient wallet balance at processing time")
            wallet.balance -= tx.amount
            customer.balance = wallet.balance
            merchant.payable_balance += tx.amount
            tx.status = PaymentStatus.LEDGER_POSTED
            db.add_all([
                LedgerEntry(transaction_id=tx.id, account=f"Customer wallet {wallet.wallet_id}",
                            debit=tx.amount, credit=Decimal("0.00"), description="Customer payment debit"),
                LedgerEntry(transaction_id=tx.id, account=f"Merchant payable {merchant.merchant_code}",
                            debit=Decimal("0.00"), credit=tx.amount, description="Merchant payable credit")
            ])
        db.commit()
        return {"message":f"Payment marked {tx.status.value}","transaction":serialize_tx(tx)}
    except Exception:
        db.rollback()
        raise

@app.post("/api/admin/settlements")
def create_settlement(user: User = Depends(require(Role.ADMIN)), db: Session = Depends(get_db)):
    try:
        settled_transaction_ids = db.query(SettlementItem.transaction_id)
        eligible = (db.query(Transaction)
                    .filter(Transaction.status==PaymentStatus.LEDGER_POSTED,
                            ~Transaction.id.in_(settled_transaction_ids))
                    .with_for_update(of=Transaction).all())
        if not eligible: raise HTTPException(400,"No eligible transactions awaiting settlement")
        by_merchant = {}
        for tx in eligible: by_merchant.setdefault(tx.merchant_id, []).append(tx)
        created=[]
        for merchant_id, txs in by_merchant.items():
            total=sum((t.amount for t in txs),Decimal("0.00"))
            batch=SettlementBatch(reference="SET-"+uuid.uuid4().hex[:10].upper(),
                                  merchant_id=merchant_id,amount=total)
            db.add(batch); db.flush()
            for tx in txs: db.add(SettlementItem(batch_id=batch.id,transaction_id=tx.id))
            created.append(serialize_batch(batch))
        db.commit()
        return {"message":"Settlement batches simulated successfully","batches":created}
    except Exception:
        db.rollback()
        raise

@app.get("/api/admin/ledger")
def ledger(user: User = Depends(require(Role.ADMIN)), db: Session = Depends(get_db)):
    entries=db.query(LedgerEntry).order_by(LedgerEntry.created_at.desc()).all()
    debit=sum((e.debit for e in entries),Decimal("0.00"))
    credit=sum((e.credit for e in entries),Decimal("0.00"))
    return {"entries":[{"id":e.id,"transaction_id":e.transaction_id,"account":e.account,
        "debit":str(e.debit),"credit":str(e.credit),"description":e.description,
        "transaction_reference":e.transaction.reference,"created_at":e.created_at.isoformat()} for e in entries],
        "total_debit":str(debit),"total_credit":str(credit),"status":"BALANCED" if debit==credit else "UNBALANCED"}

@app.get("/api/admin/settlements")
def admin_settlements(user: User = Depends(require(Role.ADMIN)), db: Session = Depends(get_db)):
    return [serialize_batch(b) for b in db.query(SettlementBatch).order_by(SettlementBatch.created_at.desc()).all()]

@app.get("/api/admin/reconciliations")
def reconciliation_history(user: User = Depends(require(Role.ADMIN)), db: Session = Depends(get_db)):
    rows = db.query(Reconciliation).order_by(Reconciliation.created_at.desc()).limit(50).all()
    return [{"reference":row.reference,"transaction_status":row.transaction_status,
             "ledger_status":row.ledger_status,"settlement_status":row.settlement_status,
             "details":row.details,"created_at":row.created_at.isoformat()} for row in rows]

@app.post("/api/admin/reconcile")
def reconcile(user: User = Depends(require(Role.ADMIN)), db: Session = Depends(get_db)):
    posted_transactions = db.query(Transaction).filter(
        Transaction.status == PaymentStatus.LEDGER_POSTED).all()
    transactions_by_id = {transaction.id: transaction for transaction in posted_transactions}
    ledger_entries = db.query(LedgerEntry).all()
    entries_by_transaction = defaultdict(list)
    for entry in ledger_entries:
        entries_by_transaction[entry.transaction_id].append(entry)

    debit_total = sum((entry.debit for entry in ledger_entries), Decimal("0.00"))
    credit_total = sum((entry.credit for entry in ledger_entries), Decimal("0.00"))
    posted_total = sum((transaction.amount for transaction in posted_transactions), Decimal("0.00"))
    issues = []
    actual_posted_ids = {transaction_id for transaction_id, entries in entries_by_transaction.items()
                         if entries}
    missing_ledger = set(transactions_by_id) - actual_posted_ids
    unexpected_ledger = actual_posted_ids - set(transactions_by_id)
    if missing_ledger:
        references = [transactions_by_id[transaction_id].reference for transaction_id in sorted(missing_ledger)]
        issues.append(f"Posted transactions missing ledger entries: {', '.join(references)}")
    if unexpected_ledger:
        issues.append("Ledger entries exist for transactions that are not LEDGER_POSTED")

    ledger_balanced = debit_total == credit_total == posted_total
    for transaction_id, transaction in transactions_by_id.items():
        tx_entries = entries_by_transaction.get(transaction_id, [])
        tx_debit = sum((entry.debit for entry in tx_entries), Decimal("0.00"))
        tx_credit = sum((entry.credit for entry in tx_entries), Decimal("0.00"))
        if len(tx_entries) != 2 or tx_debit != transaction.amount or tx_credit != transaction.amount:
            ledger_balanced = False
            issues.append(f"Ledger entries do not balance for {transaction.reference}")
    if debit_total != credit_total:
        issues.append("Total ledger debits do not equal total credits")
    if debit_total != posted_total or credit_total != posted_total:
        issues.append("Ledger totals do not match successful payment volume")

    batches = db.query(SettlementBatch).all()
    batches_by_id = {batch.id: batch for batch in batches}
    settlement_items = db.query(SettlementItem).all()
    items_by_batch = defaultdict(list)
    all_transactions = {transaction.id: transaction for transaction in db.query(Transaction).all()}
    settlement_balanced = True
    for item in settlement_items:
        items_by_batch[item.batch_id].append(item)
        transaction = all_transactions.get(item.transaction_id)
        batch = batches_by_id.get(item.batch_id)
        if (transaction is None or batch is None or
                transaction.status != PaymentStatus.LEDGER_POSTED or
                transaction.merchant_id != batch.merchant_id or
                batch.status != "SETTLEMENT_SIMULATED_ONLY"):
            settlement_balanced = False
            issues.append(f"Invalid transaction included in settlement batch {item.batch_id}")
    for batch in batches:
        items = items_by_batch.get(batch.id, [])
        item_total = sum((all_transactions[item.transaction_id].amount for item in items
                          if item.transaction_id in all_transactions), Decimal("0.00"))
        if not items or item_total != batch.amount:
            settlement_balanced = False
            issues.append(f"Settlement batch {batch.reference} total does not match its transactions")

    transactions_match = (
        not missing_ledger and not unexpected_ledger and
        all(len(entries_by_transaction.get(transaction.id, [])) == 2 and
            sum((entry.debit for entry in entries_by_transaction[transaction.id]), Decimal("0.00")) == transaction.amount and
            sum((entry.credit for entry in entries_by_transaction[transaction.id]), Decimal("0.00")) == transaction.amount
            for transaction in posted_transactions)
    )
    transaction_status = "MATCHED" if transactions_match else "MISMATCH"
    ledger_status = "BALANCED" if ledger_balanced else "UNBALANCED"
    settlement_status = "SIMULATED_ONLY" if settlement_balanced else "MISMATCH"
    details = ("Successful transactions, ledger entries, and settlement batches are consistent."
               if not issues else "; ".join(dict.fromkeys(issues)))[:500]
    row = Reconciliation(reference="REC-"+uuid.uuid4().hex[:10].upper(),
        transaction_status=transaction_status,ledger_status=ledger_status,
        settlement_status=settlement_status,details=details)
    db.add(row)
    db.commit()
    return {"reference":row.reference,"transaction_status":row.transaction_status,
            "ledger_status":row.ledger_status,"settlement_status":row.settlement_status,
            "details":row.details,"posted_transactions":len(posted_transactions),
            "settled_transactions":len(settlement_items),"debit_total":str(debit_total),
            "credit_total":str(credit_total)}
