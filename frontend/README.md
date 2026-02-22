# ServerMon Frontend

React + Vite + Tailwind CSS dark-theme monitoring dashboard.

## Setup

```bash
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev
# Runs on http://localhost:3000

# Build for production
npm run build
npm run preview
```

## Features

- Dark-themed enterprise-style UI
- Live dashboard with Recharts (CPU/RAM/Disk/Status charts)
- Auto-refresh every 30 seconds
- Role-based UI (Admin sees Users, Settings pages)
- Log export to CSV with filtering
- Responsive layout
- JWT auth with persistent sessions
