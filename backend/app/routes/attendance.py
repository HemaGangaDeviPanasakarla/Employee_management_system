"""
File: backend/app/routes/attendance.py
Purpose: Attendance check-in, check-out, and history API routes protected by RBAC.
"""

from datetime import datetime
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Employee, Attendance
from app.schemas import AttendanceResponse, ClockInRequest
from app.security import ensure_self, ensure_self_or_direct_manager, get_current_user

router = APIRouter(tags=["Attendance"])


@router.get("/employees/{employee_id}/attendance", response_model=List[AttendanceResponse])
def get_employee_attendance_api(
    employee_id: int,
    db: Session = Depends(get_db),
    current_user: Employee = Depends(get_current_user),
):
    """Get attendance history (self or direct reporting manager only)."""
    ensure_self_or_direct_manager(employee_id, current_user, db)
    return (
        db.query(Attendance)
        .filter(Attendance.employee_id == employee_id)
        .order_by(Attendance.date.desc(), Attendance.id.desc())
        .all()
    )


@router.post("/employees/{employee_id}/attendance/clock-in", response_model=AttendanceResponse)
def clock_in_api(
    employee_id: int,
    clock_data: Optional[ClockInRequest] = None,
    db: Session = Depends(get_db),
    current_user: Employee = Depends(get_current_user),
):
    """Record check-in time for the logged-in user and prevent duplicate check-ins."""
    ensure_self(employee_id, current_user, db)

    today_str = clock_data.date if (clock_data and clock_data.date) else datetime.now().strftime("%Y-%m-%d")
    time_str = clock_data.time if (clock_data and clock_data.time) else datetime.now().strftime("%I:%M %p")

    record = (
        db.query(Attendance)
        .filter(Attendance.employee_id == employee_id, Attendance.date == today_str)
        .first()
    )

    if record and record.check_in and record.check_in != "--":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"You have already checked in today at {record.check_in}. Duplicate check-in is not permitted.",
        )

    if not record:
        record = Attendance(
            employee_id=employee_id,
            date=today_str,
            check_in=time_str,
            check_out="--",
            status="Present",
            work_hours="In Progress",
        )
        db.add(record)
    else:
        record.check_in = time_str
        record.status = "Present"
        record.work_hours = "In Progress"

    db.commit()
    db.refresh(record)
    return record


@router.post("/employees/{employee_id}/attendance/clock-out", response_model=AttendanceResponse)
def clock_out_api(
    employee_id: int,
    clock_data: Optional[ClockInRequest] = None,
    db: Session = Depends(get_db),
    current_user: Employee = Depends(get_current_user),
):
    """Record check-out time for the logged-in user and prevent invalid check-outs."""
    ensure_self(employee_id, current_user, db)

    today_str = clock_data.date if (clock_data and clock_data.date) else datetime.now().strftime("%Y-%m-%d")
    time_str = clock_data.time if (clock_data and clock_data.time) else datetime.now().strftime("%I:%M %p")

    record = (
        db.query(Attendance)
        .filter(Attendance.employee_id == employee_id, Attendance.date == today_str)
        .first()
    )

    if not record or not record.check_in or record.check_in == "--":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot check out: You have not checked in for today yet.",
        )

    if record.check_out and record.check_out != "--":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"You have already checked out today at {record.check_out}.",
        )

    record.check_out = time_str
    record.work_hours = "8.5 hrs"
    db.commit()
    db.refresh(record)
    return record
