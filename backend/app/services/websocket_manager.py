"""
WebSocket connection manager.
Broadcasts real-time monitoring updates to connected dashboard clients.
"""
import json
from typing import List
from fastapi import WebSocket
from app.utils.logger import get_logger

logger = get_logger(__name__)


class ConnectionManager:
    def __init__(self):
        self.active: List[WebSocket] = []

    async def connect(self, ws: WebSocket):
        await ws.accept()
        self.active.append(ws)
        logger.info(f"WS connected. Total: {len(self.active)}")

    def disconnect(self, ws: WebSocket):
        if ws in self.active:
            self.active.remove(ws)
        logger.info(f"WS disconnected. Total: {len(self.active)}")

    async def broadcast(self, data: dict):
        """Send JSON payload to all connected clients."""
        if not self.active:
            return
        payload = json.dumps(data)
        dead = []
        for ws in self.active:
            try:
                await ws.send_text(payload)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ws)

    async def broadcast_log(self, log_data: dict):
        await self.broadcast({"type": "log_update", "data": log_data})

    async def broadcast_dashboard(self, summary: dict):
        await self.broadcast({"type": "dashboard_update", "data": summary})


# Global singleton — imported by routes and scheduler
manager = ConnectionManager()
