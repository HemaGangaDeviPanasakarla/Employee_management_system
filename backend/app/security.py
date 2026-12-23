"""
File: backend/app/security.py
Purpose: Password hashing and verification utilities.
"""

import hashlib
import secrets
from typing import Optional


def hash_password(password: str) -> str:
    salt = secrets.token_hex(8)
    hashed = hashlib.sha256((salt + password).encode("utf-8")).hexdigest()
    return f"{salt}${hashed}"


def verify_password(password: str, hashed: Optional[str]) -> bool:
    if not hashed:
        return True  # Allow initial login for legacy accounts without a password
    if "$" not in hashed:
        return password == hashed
    salt, expected_hash = hashed.split("$", 1)
    return hashlib.sha256((salt + password).encode("utf-8")).hexdigest() == expected_hash
