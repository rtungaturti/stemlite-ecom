"""
backend/main.py -- Stemlite Ecommerce FastAPI
Serves React SPA + REST API + SQLite DB
Deploy target: Render.com (single web service)
"""

from __future__ import annotations

import os
import sqlite3
import uuid
import hashlib
import hmac
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from fastapi import Depends, FastAPI, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, EmailStr

# ---- config -----------------------------------------------------------------

DB_PATH    = Path(os.getenv("DB_PATH", "./stemlite_ecom.db"))
SECRET_KEY = os.getenv("SECRET_KEY", "stemlite-dev-secret-change-in-prod-32chars")
STATIC_DIR = Path(os.getenv("STATIC_DIR", "./frontend/dist"))
PORT       = int(os.getenv("PORT", "8000"))

# ---- simple JWT-like token (no extra deps) ----------------------------------

def make_token(user_id: int) -> str:
    expiry = int((datetime.now(timezone.utc) + timedelta(days=7)).timestamp())
    payload = f"{user_id}:{expiry}"
    sig = hmac.new(SECRET_KEY.encode(), payload.encode(), hashlib.sha256).hexdigest()
    return f"{payload}:{sig}"

def verify_token(token: str) -> int | None:
    try:
        parts = token.split(":")
        user_id, expiry, sig = parts[0], parts[1], parts[2]
        expected = hmac.new(SECRET_KEY.encode(), f"{user_id}:{expiry}".encode(), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(sig, expected):
            return None
        if int(expiry) < int(datetime.now(timezone.utc).timestamp()):
            return None
        return int(user_id)
    except Exception:
        return None

def hash_password(pw: str) -> str:
    return hashlib.sha256(f"{SECRET_KEY}{pw}".encode()).hexdigest()

# ---- DB ---------------------------------------------------------------------

@contextmanager
def get_db_ctx():
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()

def get_db():
    if not DB_PATH.exists():
        raise HTTPException(status_code=503, detail=f"DB not found: {DB_PATH}")
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()

def rows(cur: sqlite3.Cursor) -> list[dict]:
    return [dict(r) for r in cur.fetchall()]

def get_current_user(request: Request, db: sqlite3.Connection = Depends(get_db)) -> dict:
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Not authenticated")
    token = auth[7:]
    user_id = verify_token(token)
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    cur = db.cursor()
    cur.execute("SELECT user_id, full_name, email, mobile_no, dob, gender, created_at FROM users WHERE user_id=? AND is_active=1", (user_id,))
    user = cur.fetchone()
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return dict(user)

def maybe_user(request: Request, db: sqlite3.Connection = Depends(get_db)) -> dict | None:
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        return None
    token = auth[7:]
    user_id = verify_token(token)
    if not user_id:
        return None
    cur = db.cursor()
    cur.execute("SELECT user_id, full_name, email FROM users WHERE user_id=? AND is_active=1", (user_id,))
    user = cur.fetchone()
    return dict(user) if user else None

# ---- Pydantic models --------------------------------------------------------

class RegisterIn(BaseModel):
    full_name: str
    email: str
    mobile_no: str
    password: str
    dob: str | None = None
    gender: str | None = None

class LoginIn(BaseModel):
    email: str
    password: str

class CartAddIn(BaseModel):
    product_id: int
    quantity: int = 1

class CartUpdateIn(BaseModel):
    quantity: int

class AddressIn(BaseModel):
    address_type: str
    full_name: str
    mobile_no: str
    address_line1: str
    address_line2: str | None = None
    city: str
    state: str
    pincode: str
    landmark: str | None = None
    is_default: bool = False

class OrderIn(BaseModel):
    shipping_address_id: int
    billing_address_id: int
    payment_method: str

class ReviewIn(BaseModel):
    product_id: int
    rating: int
    review_text: str | None = None

class WishlistIn(BaseModel):
    product_id: int

# ---- app --------------------------------------------------------------------

app = FastAPI(
    title="Stemlite Ecommerce API",
    description="Full ecommerce REST API over stemlite_ecom.db",
    version="1.0.0",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---- health -----------------------------------------------------------------

@app.get("/health", tags=["system"])
def health():
    with get_db_ctx() as conn:
        cur = conn.cursor()
        cur.execute("SELECT COUNT(*) FROM products WHERE is_active=1")
        pc = cur.fetchone()[0]
        cur.execute("SELECT COUNT(*) FROM users WHERE is_active=1")
        uc = cur.fetchone()[0]
    return {"status": "ok", "db": str(DB_PATH), "products": pc, "users": uc}

# ---- auth -------------------------------------------------------------------

@app.post("/api/auth/register", tags=["auth"])
def register(body: RegisterIn, request: Request, db: sqlite3.Connection = Depends(get_db)):
    cur = db.cursor()
    cur.execute("SELECT user_id FROM users WHERE email=?", (body.email,))
    if cur.fetchone():
        raise HTTPException(status_code=409, detail="Email already registered")
    pw_hash = hash_password(body.password)
    cur.execute(
        "INSERT INTO users (full_name, email, mobile_no, password_hash, dob, gender) VALUES (?,?,?,?,?,?)",
        (body.full_name, body.email, body.mobile_no, pw_hash, body.dob, body.gender)
    )
    user_id = cur.lastrowid
    token = make_token(user_id)
    return {"token": token, "user": {"user_id": user_id, "full_name": body.full_name, "email": body.email}}

@app.post("/api/auth/login", tags=["auth"])
def login(body: LoginIn, db: sqlite3.Connection = Depends(get_db)):
    cur = db.cursor()
    pw_hash = hash_password(body.password)
    cur.execute(
        "SELECT user_id, full_name, email, mobile_no FROM users WHERE email=? AND password_hash=? AND is_active=1",
        (body.email, pw_hash)
    )
    user = cur.fetchone()
    if not user:
        raise HTTPException(status_code=401, detail="Invalid email or password")
    user = dict(user)
    cur.execute("UPDATE users SET last_login=CURRENT_TIMESTAMP WHERE user_id=?", (user["user_id"],))
    token = make_token(user["user_id"])
    return {"token": token, "user": user}

@app.get("/api/auth/me", tags=["auth"])
def me(user: dict = Depends(get_current_user)):
    return user

# ---- products ---------------------------------------------------------------

@app.get("/api/products", tags=["products"])
def list_products(
    category: str | None = None,
    search: str | None = None,
    sort: str = "created_at",
    order: str = "desc",
    limit: int = 20,
    offset: int = 0,
    db: sqlite3.Connection = Depends(get_db)
):
    cur = db.cursor()
    wheres = ["is_active=1"]
    params: list[Any] = []
    if category:
        wheres.append("category=?")
        params.append(category)
    if search:
        wheres.append("(name LIKE ? OR description LIKE ?)")
        params += [f"%{search}%", f"%{search}%"]
    safe_sort = sort if sort in ("price", "name", "created_at", "stock_quantity") else "created_at"
    safe_order = "ASC" if order.lower() == "asc" else "DESC"
    where_sql = "WHERE " + " AND ".join(wheres)
    cur.execute(
        f"SELECT *, (SELECT AVG(rating) FROM product_reviews WHERE product_id=p.product_id) AS avg_rating,"
        f"(SELECT COUNT(*) FROM product_reviews WHERE product_id=p.product_id) AS review_count "
        f"FROM products p {where_sql} ORDER BY {safe_sort} {safe_order} LIMIT ? OFFSET ?",
        params + [limit, offset]
    )
    products = rows(cur)
    cur.execute(f"SELECT COUNT(*) FROM products p {where_sql}", params)
    total = cur.fetchone()[0]
    return {"total": total, "products": products}

@app.get("/api/products/categories", tags=["products"])
def get_categories(db: sqlite3.Connection = Depends(get_db)):
    cur = db.cursor()
    cur.execute("SELECT category, COUNT(*) as count FROM products WHERE is_active=1 GROUP BY category ORDER BY category")
    return rows(cur)

@app.get("/api/products/{product_id}", tags=["products"])
def get_product(product_id: int, db: sqlite3.Connection = Depends(get_db)):
    cur = db.cursor()
    cur.execute(
        "SELECT p.*, "
        "(SELECT AVG(rating) FROM product_reviews WHERE product_id=p.product_id) AS avg_rating,"
        "(SELECT COUNT(*) FROM product_reviews WHERE product_id=p.product_id) AS review_count "
        "FROM products p WHERE p.product_id=? AND p.is_active=1",
        (product_id,)
    )
    p = cur.fetchone()
    if not p:
        raise HTTPException(status_code=404, detail="Product not found")
    product = dict(p)
    cur.execute(
        "SELECT r.*, u.full_name FROM product_reviews r "
        "JOIN users u ON r.user_id=u.user_id "
        "WHERE r.product_id=? ORDER BY r.created_at DESC",
        (product_id,)
    )
    product["reviews"] = rows(cur)
    return product

@app.post("/api/products/{product_id}/reviews", tags=["products"])
def add_review(
    product_id: int, body: ReviewIn,
    user: dict = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db)
):
    if not (1 <= body.rating <= 5):
        raise HTTPException(status_code=400, detail="Rating must be 1-5")
    cur = db.cursor()
    cur.execute(
        "SELECT 1 FROM orders o WHERE o.user_id=? AND o.order_status='delivered'", (user["user_id"],)
    )
    cur.execute(
        "INSERT OR REPLACE INTO product_reviews (user_id, product_id, rating, review_text) VALUES (?,?,?,?)",
        (user["user_id"], product_id, body.rating, body.review_text)
    )
    return {"message": "Review submitted"}

# ---- cart -------------------------------------------------------------------

@app.get("/api/cart", tags=["cart"])
def get_cart(user: dict = Depends(get_current_user), db: sqlite3.Connection = Depends(get_db)):
    cur = db.cursor()
    cur.execute(
        "SELECT c.cart_id, c.product_id, c.quantity, c.added_at, "
        "p.name, p.price, p.image_url, p.stock_quantity "
        "FROM cart c JOIN products p ON c.product_id=p.product_id "
        "WHERE c.user_id=?",
        (user["user_id"],)
    )
    items = rows(cur)
    subtotal = sum(i["price"] * i["quantity"] for i in items)
    return {"items": items, "subtotal": subtotal, "item_count": len(items)}

@app.post("/api/cart", tags=["cart"])
def add_to_cart(
    body: CartAddIn,
    user: dict = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db)
):
    cur = db.cursor()
    cur.execute("SELECT stock_quantity FROM products WHERE product_id=? AND is_active=1", (body.product_id,))
    prod = cur.fetchone()
    if not prod:
        raise HTTPException(status_code=404, detail="Product not found")
    if prod["stock_quantity"] < body.quantity:
        raise HTTPException(status_code=400, detail="Insufficient stock")
    cur.execute(
        "INSERT INTO cart (user_id, product_id, quantity) VALUES (?,?,?) "
        "ON CONFLICT(user_id, product_id) DO UPDATE SET quantity=quantity+excluded.quantity",
        (user["user_id"], body.product_id, body.quantity)
    )
    return {"message": "Added to cart"}

@app.put("/api/cart/{product_id}", tags=["cart"])
def update_cart(
    product_id: int, body: CartUpdateIn,
    user: dict = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db)
):
    cur = db.cursor()
    if body.quantity <= 0:
        cur.execute("DELETE FROM cart WHERE user_id=? AND product_id=?", (user["user_id"], product_id))
    else:
        cur.execute(
            "UPDATE cart SET quantity=? WHERE user_id=? AND product_id=?",
            (body.quantity, user["user_id"], product_id)
        )
    return {"message": "Cart updated"}

@app.delete("/api/cart/{product_id}", tags=["cart"])
def remove_from_cart(
    product_id: int,
    user: dict = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db)
):
    cur = db.cursor()
    cur.execute("DELETE FROM cart WHERE user_id=? AND product_id=?", (user["user_id"], product_id))
    return {"message": "Removed from cart"}

# ---- addresses --------------------------------------------------------------

@app.get("/api/addresses", tags=["addresses"])
def get_addresses(user: dict = Depends(get_current_user), db: sqlite3.Connection = Depends(get_db)):
    cur = db.cursor()
    cur.execute("SELECT * FROM user_addresses WHERE user_id=? ORDER BY is_default DESC", (user["user_id"],))
    return rows(cur)

@app.post("/api/addresses", tags=["addresses"])
def add_address(
    body: AddressIn,
    user: dict = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db)
):
    cur = db.cursor()
    if body.is_default:
        cur.execute(
            "UPDATE user_addresses SET is_default=0 WHERE user_id=? AND address_type=?",
            (user["user_id"], body.address_type)
        )
    cur.execute(
        "INSERT INTO user_addresses (user_id, address_type, full_name, mobile_no, "
        "address_line1, address_line2, city, state, pincode, landmark, is_default) "
        "VALUES (?,?,?,?,?,?,?,?,?,?,?)",
        (user["user_id"], body.address_type, body.full_name, body.mobile_no,
         body.address_line1, body.address_line2, body.city, body.state,
         body.pincode, body.landmark, int(body.is_default))
    )
    return {"address_id": cur.lastrowid, "message": "Address added"}

# ---- orders -----------------------------------------------------------------

@app.get("/api/orders", tags=["orders"])
def get_orders(user: dict = Depends(get_current_user), db: sqlite3.Connection = Depends(get_db)):
    cur = db.cursor()
    cur.execute(
        "SELECT o.*, a.city, a.state, a.pincode "
        "FROM orders o LEFT JOIN user_addresses a ON o.shipping_address_id=a.address_id "
        "WHERE o.user_id=? ORDER BY o.created_at DESC",
        (user["user_id"],)
    )
    return rows(cur)

@app.post("/api/orders", tags=["orders"])
def place_order(
    body: OrderIn,
    request: Request,
    user: dict = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db)
):
    cur = db.cursor()
    # Validate address belongs to user
    cur.execute("SELECT 1 FROM user_addresses WHERE address_id=? AND user_id=?", (body.shipping_address_id, user["user_id"]))
    if not cur.fetchone():
        raise HTTPException(status_code=400, detail="Invalid shipping address")
    # Get cart
    cur.execute(
        "SELECT c.product_id, c.quantity, p.price, p.stock_quantity, p.name "
        "FROM cart c JOIN products p ON c.product_id=p.product_id WHERE c.user_id=?",
        (user["user_id"],)
    )
    cart_items = rows(cur)
    if not cart_items:
        raise HTTPException(status_code=400, detail="Cart is empty")
    # Check stock
    for item in cart_items:
        if item["stock_quantity"] < item["quantity"]:
            raise HTTPException(status_code=400, detail=f"Insufficient stock for {item['name']}")
    total = sum(i["price"] * i["quantity"] for i in cart_items)
    order_id = f"ORD{datetime.now().strftime('%Y%m%d%H%M%S')}{user['user_id']:03d}"
    ip = request.client.host if request.client else "0.0.0.0"
    cur.execute(
        "INSERT INTO orders (order_id, user_id, order_status, shipping_address_id, "
        "billing_address_id, total_amount, payment_method, ip_address) "
        "VALUES (?,?,?,?,?,?,?,?)",
        (order_id, user["user_id"], "confirmed", body.shipping_address_id,
         body.billing_address_id, total, body.payment_method, ip)
    )
    # Deduct stock and clear cart
    for item in cart_items:
        cur.execute(
            "UPDATE products SET stock_quantity=stock_quantity-? WHERE product_id=?",
            (item["quantity"], item["product_id"])
        )
    cur.execute("DELETE FROM cart WHERE user_id=?", (user["user_id"],))
    return {"order_id": order_id, "total": total, "status": "confirmed", "message": "Order placed successfully"}

# ---- wishlist ---------------------------------------------------------------

@app.get("/api/wishlist", tags=["wishlist"])
def get_wishlist(user: dict = Depends(get_current_user), db: sqlite3.Connection = Depends(get_db)):
    cur = db.cursor()
    cur.execute(
        "SELECT w.wishlist_id, w.product_id, w.added_at, p.name, p.price, p.image_url, p.stock_quantity "
        "FROM wishlists w JOIN products p ON w.product_id=p.product_id WHERE w.user_id=?",
        (user["user_id"],)
    )
    return rows(cur)

@app.post("/api/wishlist", tags=["wishlist"])
def toggle_wishlist(
    body: WishlistIn,
    user: dict = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db)
):
    cur = db.cursor()
    cur.execute("SELECT wishlist_id FROM wishlists WHERE user_id=? AND product_id=?", (user["user_id"], body.product_id))
    existing = cur.fetchone()
    if existing:
        cur.execute("DELETE FROM wishlists WHERE wishlist_id=?", (existing["wishlist_id"],))
        return {"action": "removed", "product_id": body.product_id}
    cur.execute("INSERT INTO wishlists (user_id, product_id) VALUES (?,?)", (user["user_id"], body.product_id))
    return {"action": "added", "product_id": body.product_id}

# ---- consent (DPDP Sec 7) ---------------------------------------------------

@app.get("/api/consent", tags=["consent"])
def get_consent(user: dict = Depends(get_current_user), db: sqlite3.Connection = Depends(get_db)):
    cur = db.cursor()
    cur.execute("SELECT * FROM consent_preferences WHERE user_id=?", (user["user_id"],))
    return rows(cur)

@app.put("/api/consent/{consent_type}", tags=["consent"])
def update_consent(
    consent_type: str,
    request: Request,
    user: dict = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db)
):
    body = None
    valid = ["marketing_email", "marketing_sms", "data_sharing", "personalized_ads"]
    if consent_type not in valid:
        raise HTTPException(status_code=400, detail=f"Invalid consent type. Valid: {valid}")
    cur = db.cursor()
    cur.execute(
        "INSERT INTO consent_preferences (user_id, consent_type, consent_given) VALUES (?,?,1) "
        "ON CONFLICT(user_id, consent_type) DO UPDATE SET consent_given=NOT consent_given, updated_at=CURRENT_TIMESTAMP",
        (user["user_id"], consent_type)
    )
    cur.execute("SELECT consent_given FROM consent_preferences WHERE user_id=? AND consent_type=?", (user["user_id"], consent_type))
    val = cur.fetchone()
    return {"consent_type": consent_type, "consent_given": bool(val["consent_given"]) if val else True}

# ---- SPA static serving -----------------------------------------------------

if STATIC_DIR.exists():
    app.mount("/assets", StaticFiles(directory=str(STATIC_DIR / "assets")), name="assets")

@app.get("/{full_path:path}", include_in_schema=False)
async def serve_spa(full_path: str):
    if full_path.startswith(("api/", "health", "metrics", "docs", "redoc", "openapi")):
        raise HTTPException(status_code=404)
    static_file = STATIC_DIR / full_path
    if static_file.exists() and static_file.is_file():
        return FileResponse(str(static_file))
    index = STATIC_DIR / "index.html"
    if index.exists():
        return FileResponse(str(index))
    return JSONResponse({"message": "Frontend not built yet. API is at /api/docs"}, status_code=200)
