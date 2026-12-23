"""
File: backend/app/routes/employees.py
Purpose: Employee directory API routes protected by RBAC.
"""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Employee
from app.schemas import EmployeeResponse
from app.security import build_employee_response_dict, ensure_self_or_direct_manager, get_current_user

router = APIRouter(tags=["Employees"])


@router.get("/employees/{employee_id}", response_model=EmployeeResponse)
def get_employee_by_id_api(
    employee_id: int,
    db: Session = Depends(get_db),
    current_user: Employee = Depends(get_current_user),
):
    """Get a single employee by ID (self or their direct reporting manager only)."""
    employee = ensure_self_or_direct_manager(employee_id, current_user, db)
    return build_employee_response_dict(employee, db)
