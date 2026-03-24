# Deploying Stemlite Ecommerce to Render.com

## What gets deployed

Single Render web service that:
- Runs FastAPI on uvicorn
- Builds and serves the React frontend as static files
- Uses stemlite_ecom.db (SQLite, committed to repo)
- Auto-scales to zero on free plan (spins up on first request)

## Step-by-step

### 1. Push to GitHub

```bash
cd stemlite-ecom
git init
git add .
git commit -m "Initial Stemlite ecommerce app"
git remote add origin https://github.com/yourusername/stemlite-ecom.git
git push -u origin main
```

Make sure stemlite_ecom.db is committed (it IS in .gitignore by default -- remove it):
```bash
# In .gitignore, ensure this line is NOT present or is commented:
# *.db

git add stemlite_ecom.db
git commit -m "Add stemlite SQLite database"
```

### 2. Create Render service

Option A -- Automatic (using render.yaml):
1. Go to https://dashboard.render.com
2. Click "New" > "Blueprint"
3. Connect your GitHub repo
4. Render detects render.yaml automatically
5. Click "Apply"

Option B -- Manual setup:
1. Go to https://dashboard.render.com
2. Click "New" > "Web Service"
3. Connect your GitHub repo
4. Fill in:
   - Name: stemlite-ecom
   - Region: Singapore (closest to India)
   - Runtime: Python 3
   - Build Command:
     ```
     pip install -r requirements.txt && cd frontend && npm ci --legacy-peer-deps && npm run build
     ```
   - Start Command:
     ```
     uvicorn backend.main:app --host 0.0.0.0 --port $PORT
     ```

### 3. Set environment variables in Render dashboard

Go to your service > Environment > Add these:

| Key         | Value                        |
|-------------|------------------------------|
| DB_PATH     | ./stemlite_ecom.db           |
| STATIC_DIR  | ./frontend/dist              |
| SECRET_KEY  | (generate a random 32+ char string) |

PORT is automatically set by Render -- do not add it manually.

Generate SECRET_KEY:
```bash
python3 -c "import secrets; print(secrets.token_hex(32))"
```

### 4. Deploy

Click "Deploy" or push a new commit to trigger auto-deploy.

Build takes ~3-5 minutes on first run (npm install + vite build).

### 5. Get your live URL

Render assigns: https://stemlite-ecom.onrender.com (or similar)

Update .env.stemlite:
```env
CLIENT_API_BASE=https://stemlite-ecom.onrender.com
CLIENT_PORTAL_URL=https://stemlite-ecom.onrender.com
```

Then redeploy the DPDP audit for live mode:
```powershell
.\dpdp.ps1 deploy -Client stemlite -Mode live -Day 1
```

## API endpoints available after deployment

| Endpoint             | Description                    |
|----------------------|--------------------------------|
| /                    | React ecommerce frontend       |
| /api/docs            | FastAPI interactive docs       |
| /health              | Health check + DB status       |
| /api/products        | Product listing + search       |
| /api/auth/login      | Login                          |
| /api/auth/register   | Register                       |
| /api/cart            | Cart CRUD                      |
| /api/orders          | Place + view orders            |
| /api/wishlist        | Wishlist toggle                |
| /api/consent         | DPDP consent management        |

## Free plan notes

- Spins down after 15 minutes of inactivity
- First request after spin-down takes 30-60 seconds
- 750 hours/month free (enough for one service)
- SQLite data persists as long as the service is not redeployed
  (for production, migrate to Render PostgreSQL)

## Upgrading to PostgreSQL (when ready)

1. Add Render PostgreSQL database (free tier: 90-day trial)
2. Update requirements.txt: add psycopg2-binary, alembic
3. Replace sqlite3 with SQLAlchemy async engine in main.py
4. Set DATABASE_URL env var from Render PostgreSQL connection string
5. Run migration script to copy SQLite data to PostgreSQL
