"""
File: backend/app/routes/leaves.py
Purpose: Leave application API routes protected by RBAC.
"""

from typing import List

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Employee, Leave
from app.schemas import LeaveResponse, LeaveCreate
from app.security import ensure_self, ensure_self_or_direct_manager, get_current_user

router = APIRouter(tags=["Leaves"])


@router.get("/employees/{employee_id}/leaves", response_model=List[LeaveResponse])
def get_employee_leaves_api(
    employee_id: int,
    db: Session = Depends(get_db),
    current_user: Employee = Depends(get_current_user),
):
    """Get all leave applications (self or direct reporting manager only)."""
    emp = ensure_self_or_direct_manager(employee_id, current_user, db)

    leaves = db.query(Leave).filter(Leave.employee_id == employee_id).order_by(Leave.id.desc()).all()
    return [
        LeaveResponse(
            id=l.id,
            employee_id=l.employee_id,
            employee_name=emp.name,
            department=emp.department,
            leave_type=l.leave_type,
            start_date=l.start_date,
            end_date=l.end_date,
            days=l.days,
            reason=l.reason,
            status=l.status,
        )
        for l in leaves
    ]


@router.post("/employees/{employee_id}/leaves", response_model=LeaveResponse, status_code=status.HTTP_201_CREATED)
def apply_leave_api(
    employee_id: int,
    leave_in: LeaveCreate,
    db: Session = Depends(get_db),
    current_user: Employee = Depends(get_current_user),
):
    """Submit a new leave application for the logged-in user."""
    emp = ensure_self(employee_id, current_user, db)

    new_leave = Leave(
        employee_id=employee_id,
        leave_type=leave_in.leave_type,
        start_date=leave_in.start_date,
        end_date=leave_in.end_date,
        days=leave_in.days,
        reason=leave_in.reason,
        status="Pending",
    )
    db.add(new_leave)
    db.commit()
    db.refresh(new_leave)

    return LeaveResponse(
        id=new_leave.id,
        employee_id=new_leave.employee_id,
        employee_name=emp.name,
        department=emp.department,
        leave_type=new_leave.leave_type,
        start_date=new_leave.start_date,
        end_date=new_leave.end_date,
        days=new_leave.days,
        reason=new_leave.reason,
        status=new_leave.status,
    )
