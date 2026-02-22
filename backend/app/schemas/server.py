from pydantic import BaseModel
from typing import Optional
from datetime import datetime


class ServerCreate(BaseModel):
    name: str
    host: str
    port: int = 22
    username: str
    password: str
    cpu_threshold: float = 85.0
    ram_threshold: float = 85.0
    disk_threshold: float = 90.0


class ServerUpdate(BaseModel):
    name: Optional[str] = None
    host: Optional[str] = None
    port: Optional[int] = None
    username: Optional[str] = None
    password: Optional[str] = None
    cpu_threshold: Optional[float] = None
    ram_threshold: Optional[float] = None
    disk_threshold: Optional[float] = None
    maintenance_mode: Optional[bool] = None


class ServerResponse(BaseModel):
    id: int
    name: str
    host: str
    port: int
    username: str
    cpu_threshold: float
    ram_threshold: float
    disk_threshold: float
    maintenance_mode: bool = False
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True
