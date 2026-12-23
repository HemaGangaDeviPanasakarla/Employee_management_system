"""
File: backend/app/routes/__init__.py
Purpose: Combines all individual route modules into a single api_router.
"""

from fastapi import APIRouter

try:
    from app.routes import (
        health,
        auth,
        employees,
        timesheets,
        tasks,
        attendance,
        leaves,
        dashboard,
        manager,
    )
except ImportError:
    from routes import (
        health,
        auth,
        employees,
        timesheets,
        tasks,
        attendance,
        leaves,
        dashboard,
        manager,
    )

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(employees.router)
api_router.include_router(timesheets.router)
api_router.include_router(tasks.router)
api_router.include_router(attendance.router)
api_router.include_router(leaves.router)
api_router.include_router(dashboard.router)
api_router.include_router(manager.router)

__all__ = ["api_router"]
