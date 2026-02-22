# ServerMon — Production-Ready Server Monitoring Platform

A full-stack server monitoring system with SSH-based checks, template-based monitoring, real-time dashboards, email alerts, and role-based access control.

## 🏗️ Architecture

```
servermon/
├── backend/              # FastAPI + SQLite + APScheduler
│   ├── app/
│   │   ├── main.py
│   │   ├── config.py
│   │   ├── database.py
│   │   ├── models/       # SQLAlchemy models
│   │   ├── schemas/      # Pydantic schemas
│   │   ├── routes/       # FastAPI routers
│   │   ├── services/     # SSH, Email, Monitoring logic
│   │   ├── auth/         # JWT + bcrypt
│   │   ├── scheduler/    # APScheduler
│   │   └── utils/        # Encryption, Logger
│   ├── requirements.txt
│   └── README.md
└── frontend/             # React + Vite + Tailwind
    ├── src/
    │   ├── pages/        # Login, Dashboard, Servers, etc.
    │   ├── components/   # Layout, Modal, StatusBadge
    │   ├── services/     # Axios API layer
    │   └── context/      # Auth context
    └── README.md
```

## 🚀 Quick Start — Docker (Recommended)

```bash
# Clone / extract the project, then:
cd servermon

# One-command setup (generates keys, builds images, starts containers)
bash setup.sh
```

Open **http://localhost:3000** — Login with `admin` / `admin123`

> API docs at **http://localhost:3000/docs**

### Manual Docker steps

```bash
# 1. Copy and configure env
cp .env.example .env

# 2. Generate SECRET_KEY
openssl rand -hex 32

# 3. Generate ENCRYPTION_KEY
python3 -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
# Paste both into .env

# 4. Build and start
docker compose up --build -d

# View logs
docker compose logs -f

# Stop
docker compose down

# Stop and remove data volume
docker compose down -v
```

## 🛠️ Local Development (No Docker)

### 1. Backend

```bash
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env  # edit with generated keys
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev   # http://localhost:3000
```

## 🔐 Security Checklist for Production

- [ ] Change `SECRET_KEY` in `.env`
- [ ] Change `ENCRYPTION_KEY` in `.env`
- [ ] Change default admin password immediately
- [ ] Set `CORS_ORIGINS` to your frontend domain only
- [ ] Enable HTTPS via reverse proxy (nginx/caddy)
- [ ] Run backend behind gunicorn with multiple workers
- [ ] Set up regular SQLite backups

## 📋 Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend API | FastAPI |
| Database | SQLite + SQLAlchemy ORM |
| Task Scheduler | APScheduler |
| SSH Execution | Paramiko |
| Auth | JWT (python-jose) + bcrypt |
| Password Encryption | Fernet (cryptography) |
| Email | aiosmtplib |
| Frontend | React + Vite |
| Styling | Tailwind CSS (dark theme) |
| Charts | Recharts |
| HTTP Client | Axios |
| Routing | React Router v6 |

## 🗂️ Database Schema

| Table | Purpose |
|-------|---------|
| `users` | Auth with roles (admin/user) |
| `servers` | SSH server configs (encrypted passwords) |
| `templates` | Command templates with match conditions |
| `assignments` | Server ↔ Template links with intervals |
| `monitoring_logs` | Check results, metrics, statuses |
| `email_settings` | SMTP config (encrypted password) |
| `audit_logs` | Admin action history |

## 🔄 How Monitoring Works

1. APScheduler runs every minute
2. For each assignment, checks if interval has elapsed
3. Connects via SSH (Paramiko, 3 retries)
4. Executes template command
5. Checks output against condition (contains/equals/not_contains/regex)
6. Collects CPU, RAM, Disk metrics
7. Determines status: OK / WARNING / CRITICAL
8. Saves to monitoring_logs
9. Sends email alert if status changed

## 🎛️ API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | /api/auth/login | Login |
| GET | /api/auth/me | Current user |
| GET | /api/servers | List servers |
| POST | /api/servers | Create server (admin) |
| GET | /api/templates | List templates |
| POST | /api/assignments | Create assignment (admin) |
| GET | /api/monitoring/dashboard | Summary stats |
| GET | /api/monitoring/latest | Latest check per assignment |
| GET | /api/monitoring/history | Filtered log history |
| GET | /api/monitoring/export/csv | CSV export |
| POST | /api/settings/email/test | Send test email |

Full docs at http://localhost:8000/docs
