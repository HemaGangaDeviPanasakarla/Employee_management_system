"""
File: backend/app/main.py
Purpose: FastAPI application entry point containing only app setup, middleware,
database initialization, and router registration. All API endpoints live in app/routes/.
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

try:
    from app.database import init_db
    from app.routes import api_router
except ImportError:
    from database import init_db
    from routes import api_router


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="Employee & Manager Management System API",
    description="Role-based FastAPI backend supporting Employee & Manager workflows.",
    version="4.0.0",
    lifespan=lifespan,
)

# CORS configuration (allows local dev origins on any port, e.g. 5173, 5174)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
    ],
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register all organized API endpoints from app/routes/
app.include_router(api_router)
