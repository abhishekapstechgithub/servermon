# ServerMon Backend

FastAPI-based server monitoring backend with SQLite, APScheduler, Paramiko SSH, JWT auth, and email alerts.

## Setup

```bash
cd backend

# Create virtual environment
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env with your settings

# Generate encryption key (Python):
# python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
# Paste the output as ENCRYPTION_KEY in .env

# Run development server
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

## Default Admin
- Username: `admin`
- Password: `admin123`

⚠️ **Change the admin password immediately after first login!**

## API Docs
Visit http://localhost:8000/docs for interactive Swagger UI.

## Environment Variables

| Variable | Description |
|----------|-------------|
| `SECRET_KEY` | JWT secret key (min 32 chars) |
| `ALGORITHM` | JWT algorithm (HS256) |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Token expiry (default: 60) |
| `DATABASE_URL` | SQLite path (sqlite:///./servermon.db) |
| `ENCRYPTION_KEY` | Fernet encryption key for passwords |
| `CORS_ORIGINS` | JSON array of allowed origins |

## Production Deployment

```bash
# Install gunicorn
pip install gunicorn

# Run with multiple workers
gunicorn app.main:app -w 4 -k uvicorn.workers.UvicornWorker --bind 0.0.0.0:8000
```
