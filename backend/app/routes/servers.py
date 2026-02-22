from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.database import get_db
from app.models.server import Server
from app.schemas.server import ServerCreate, ServerUpdate, ServerResponse
from app.auth.auth import require_admin, get_current_user
from app.utils.encryption import encrypt_value

router = APIRouter(prefix="/api/servers", tags=["servers"])


@router.get("", response_model=List[ServerResponse])
@router.get("/", response_model=List[ServerResponse], include_in_schema=False)
def list_servers(db: Session = Depends(get_db), _=Depends(get_current_user)):
    return db.query(Server).all()


@router.get("/{server_id}", response_model=ServerResponse)
def get_server(server_id: int, db: Session = Depends(get_db), _=Depends(get_current_user)):
    server = db.query(Server).filter(Server.id == server_id).first()
    if not server:
        raise HTTPException(status_code=404, detail="Server not found")
    return server


@router.post("", response_model=ServerResponse)
@router.post("/", response_model=ServerResponse, include_in_schema=False)
def create_server(body: ServerCreate, db: Session = Depends(get_db), _=Depends(require_admin)):
    server = Server(
        name=body.name,
        host=body.host,
        port=body.port,
        username=body.username,
        encrypted_password=encrypt_value(body.password),
        cpu_threshold=body.cpu_threshold,
        ram_threshold=body.ram_threshold,
        disk_threshold=body.disk_threshold,
    )
    db.add(server)
    db.commit()
    db.refresh(server)
    return server


@router.put("/{server_id}", response_model=ServerResponse)
def update_server(server_id: int, body: ServerUpdate, db: Session = Depends(get_db), _=Depends(require_admin)):
    server = db.query(Server).filter(Server.id == server_id).first()
    if not server:
        raise HTTPException(status_code=404, detail="Server not found")
    for field, val in body.model_dump(exclude_none=True).items():
        if field == "password":
            server.encrypted_password = encrypt_value(val)
        else:
            setattr(server, field, val)
    db.commit()
    db.refresh(server)
    return server


@router.delete("/{server_id}")
def delete_server(server_id: int, db: Session = Depends(get_db), _=Depends(require_admin)):
    server = db.query(Server).filter(Server.id == server_id).first()
    if not server:
        raise HTTPException(status_code=404, detail="Server not found")
    db.delete(server)
    db.commit()
    return {"message": "Deleted"}
