#!/usr/bin/env bash
# setup.sh — One-time setup helper for ServerMon Docker deployment
set -e

echo ""
echo "╔══════════════════════════════════════╗"
echo "║   ServerMon — Docker Setup Helper    ║"
echo "╚══════════════════════════════════════╝"
echo ""

# Check for .env
if [ ! -f ".env" ]; then
  cp .env.example .env
  echo "✅ Created .env from .env.example"
fi

# Generate SECRET_KEY if still default
if grep -q "change-me-in-production" .env; then
  SECRET=$(openssl rand -hex 32 2>/dev/null || python3 -c "import secrets; print(secrets.token_hex(32))")
  sed -i.bak "s|SECRET_KEY=.*|SECRET_KEY=${SECRET}|" .env && rm -f .env.bak
  echo "✅ Generated SECRET_KEY"
fi

# Generate ENCRYPTION_KEY if empty
if grep -q "^ENCRYPTION_KEY=$" .env; then
  ENCKEY=$(python3 -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())" 2>/dev/null || echo "")
  if [ -n "$ENCKEY" ]; then
    sed -i.bak "s|^ENCRYPTION_KEY=.*|ENCRYPTION_KEY=${ENCKEY}|" .env && rm -f .env.bak
    echo "✅ Generated ENCRYPTION_KEY"
  else
    echo "⚠️  Could not generate ENCRYPTION_KEY automatically."
    echo "   Run: python3 -c \"from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())\""
    echo "   Then paste into .env as ENCRYPTION_KEY=..."
  fi
fi

echo ""
echo "🐳 Starting ServerMon with Docker Compose..."
echo ""
docker compose up --build -d

echo ""
echo "✅ ServerMon is starting up!"
echo ""
echo "   Frontend:  http://localhost:$(grep PORT .env | cut -d= -f2 | tr -d ' ' || echo 3000)"
echo "   API Docs:  http://localhost:$(grep PORT .env | cut -d= -f2 | tr -d ' ' || echo 3000)/docs"
echo ""
echo "   Default login: admin / admin123"
echo "   ⚠️  Change the admin password after first login!"
echo ""
echo "   To view logs:  docker compose logs -f"
echo "   To stop:       docker compose down"
echo ""
