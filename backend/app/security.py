"""
File: backend/app/security.py
Purpose: Password hashing, HMAC-SHA256 bearer token authentication, and RBAC dependencies.
"""

import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from typing import Optional

from fastapi import Depends, Header, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db, POSTGRES_DB, POSTGRES_HOST, POSTGRES_PASSWORD, POSTGRES_PORT
from app.models import Employee


TOKEN_EXPIRY_SECONDS = 60 * 60 * 24 * 7  # 7 days


def _get_signing_key() -> bytes:
    configured = os.environ.get("SECRET_KEY")
    if configured:
        return configured.encode("utf-8")
    # Stable per-environment fallback derived from the configured DB secret
    derived = hmac.new(
        POSTGRES_PASSWORD.encode("utf-8"),
        f"ems-token-key:{POSTGRES_HOST}:{POSTGRES_PORT}:{POSTGRES_DB}".encode("utf-8"),
        hashlib.sha256,
    ).digest()
    return derived


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(encoded: str) -> bytes:
    padding = "=" * (-len(encoded) % 4)
    return base64.urlsafe_b64decode(encoded + padding)


def hash_password(password: str) -> str:
    salt = secrets.token_hex(8)
    hashed = hashlib.sha256((salt + password).encode("utf-8")).hexdigest()
    return f"{salt}${hashed}"


def verify_password(password: str, hashed: Optional[str]) -> bool:
    if not hashed:
        return True  # Allow initial login for legacy accounts without a password
    if "$" not in hashed:
        return hmac.compare_digest(password, hashed)
    salt, expected_hash = hashed.split("$", 1)
    candidate = hashlib.sha256((salt + password).encode("utf-8")).hexdigest()
    return hmac.compare_digest(candidate, expected_hash)


def create_access_token(user_id: int, role: str) -> str:
    header = _b64url_encode(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode("utf-8"))
    payload = _b64url_encode(
        json.dumps(
            {
                "sub": str(user_id),
                "role": role,
                "exp": int(time.time()) + TOKEN_EXPIRY_SECONDS,
            },
            separators=(",", ":"),
        ).encode("utf-8")
    )
    signing_input = f"{header}.{payload}".encode("ascii")
    signature = _b64url_encode(hmac.new(_get_signing_key(), signing_input, hashlib.sha256).digest())
    return f"{header}.{payload}.{signature}"


def decode_access_token(token: str) -> dict:
    parts = token.split(".")
    if len(parts) != 3:
        raise ValueError("Invalid token format")
    header_b64, payload_b64, sig_b64 = parts
    signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
    expected_sig = _b64url_encode(hmac.new(_get_signing_key(), signing_input, hashlib.sha256).digest())
    if not hmac.compare_digest(sig_b64, expected_sig):
        raise ValueError("Invalid token signature")
    payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
    if int(payload.get("exp", 0)) < int(time.time()):
        raise ValueError("Token expired")
    return payload


def get_current_user(
    authorization: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
) -> Employee:
    """Resolve and verify the authenticated Employee/Manager from the Bearer token."""
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please sign in.",
        )

    token = authorization.split(" ", 1)[1].strip()
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token is missing.",
        )

    try:
        payload = decode_access_token(token)
        user_id = int(payload["sub"])
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session token. Please sign in again.",
        )

    user = db.query(Employee).filter(Employee.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authenticated user no longer exists.",
        )
    return user


def ensure_self_or_direct_manager(
    target_employee_id: int,
    current_user: Employee,
    db: Session,
) -> Employee:
    """Allow access only to the employee themselves or their direct reporting manager."""
    target = db.query(Employee).filter(Employee.id == target_employee_id).first()
    if not target:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Employee not found")

    if current_user.id == target.id:
        return target

    if current_user.role == "Manager" and target.manager_id == current_user.id:
        return target

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Access denied. You do not have permission to view this user's data.",
    )


def ensure_self(target_employee_id: int, current_user: Employee, db: Session) -> Employee:
    """Allow write access only to the logged-in user for their own record."""
    if current_user.id != target_employee_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. You can only modify your own data.",
        )
    target = db.query(Employee).filter(Employee.id == target_employee_id).first()
    if not target:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Employee not found")
    return target


def ensure_manager_self(manager_id: int, current_user: Employee) -> Employee:
    """Allow access only when the logged-in user is the requested Manager."""
    if current_user.role != "Manager":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. Manager role required.",
        )
    if current_user.id != manager_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. You can only access your own team data.",
        )
    return current_user


def build_employee_response_dict(employee: Employee, db: Session) -> dict:
    """Serialize an Employee record with dynamically resolved manager_name and project_name."""
    manager_name: Optional[str] = None
    project_name: Optional[str] = employee.project_name

    if employee.manager_id:
        manager = db.query(Employee).filter(Employee.id == employee.manager_id).first()
        if manager:
            manager_name = manager.name
            if not project_name and manager.project_name:
                project_name = manager.project_name

    return {
        "id": employee.id,
        "name": employee.name,
        "email": employee.email,
        "department": employee.department,
        "role": employee.role or "Employee",
        "designation": employee.designation,
        "manager_id": employee.manager_id,
        "manager_name": manager_name,
        "project_name": project_name,
    }
