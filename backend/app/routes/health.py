"""
File: backend/app/routes/health.py
Purpose: Health check API route.
"""

from fastapi import APIRouter

router = APIRouter(tags=["Health"])


@router.get("/")
def health_check_api():
    return {
        "status": "online",
        "system": "Employee & Manager Management System",
        "roles": ["Employee", "Manager"],
        "docs_url": "http://127.0.0.1:8000/docs",
    }
