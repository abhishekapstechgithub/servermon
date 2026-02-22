import os
import base64
from cryptography.fernet import Fernet
from app.config import settings


def _get_fernet() -> Fernet:
    key = settings.ENCRYPTION_KEY
    if not key:
        # Generate a key and warn - in production always set ENCRYPTION_KEY
        key = Fernet.generate_key().decode()
        settings.ENCRYPTION_KEY = key
    try:
        return Fernet(key.encode() if isinstance(key, str) else key)
    except Exception:
        # If key isn't valid Fernet format, derive one
        padded = (key + "=" * 32)[:32].encode()
        b64_key = base64.urlsafe_b64encode(padded)
        return Fernet(b64_key)


def encrypt_value(value: str) -> str:
    f = _get_fernet()
    return f.encrypt(value.encode()).decode()


def decrypt_value(encrypted: str) -> str:
    f = _get_fernet()
    return f.decrypt(encrypted.encode()).decode()
