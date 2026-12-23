"""
File: backend/app/routes/leaves.py
Purpose: Leave application API routes.
"""

from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Employee, Leave
from app.schemas import LeaveResponse, LeaveCreate

router = APIRouter(tags=["Leaves"])


@router.get("/employees/{employee_id}/leaves", response_model=List[LeaveResponse])
def get_employee_leaves_api(employee_id: int, db: Session = Depends(get_db)):
    """Get all leave applications for an employee."""
    emp = db.query(Employee).filter(Employee.id == employee_id).first()
    if not emp:
        raise HTTPException(status_code=404, detail="Employee not found")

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
def apply_leave_api(employee_id: int, leave_in: LeaveCreate, db: Session = Depends(get_db)):
    """Submit a new leave application."""
    emp = db.query(Employee).filter(Employee.id == employee_id).first()
    if not emp:
        raise HTTPException(status_code=404, detail="Employee not found")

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
