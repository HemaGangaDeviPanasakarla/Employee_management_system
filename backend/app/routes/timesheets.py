"""
File: backend/app/routes/timesheets.py
Purpose: Timesheet CRUD API routes protected by RBAC.
"""

from datetime import datetime
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Employee, Timesheet
from app.schemas import TimesheetCreate, TimesheetUpdate, TimesheetResponse
from app.security import ensure_self, ensure_self_or_direct_manager, get_current_user

router = APIRouter(tags=["Timesheets"])


@router.get("/employees/{employee_id}/timesheets", response_model=List[TimesheetResponse])
def get_employee_timesheets_api(
    employee_id: int,
    db: Session = Depends(get_db),
    current_user: Employee = Depends(get_current_user),
):
    """Retrieve timesheet records (self or direct reporting manager only)."""
    emp = ensure_self_or_direct_manager(employee_id, current_user, db)

    records = (
        db.query(Timesheet)
        .filter(Timesheet.employee_id == employee_id)
        .order_by(Timesheet.date.desc(), Timesheet.id.desc())
        .all()
    )
    return [
        TimesheetResponse(
            id=t.id,
            employee_id=t.employee_id,
            employee_name=emp.name,
            date=t.date,
            project_name=t.project_name,
            work_description=t.work_description,
            hours_worked=t.hours_worked,
            created_at=t.created_at,
        )
        for t in records
    ]


@router.post("/employees/{employee_id}/timesheets", response_model=TimesheetResponse, status_code=status.HTTP_201_CREATED)
def add_timesheet_api(
    employee_id: int,
    entry_in: TimesheetCreate,
    db: Session = Depends(get_db),
    current_user: Employee = Depends(get_current_user),
):
    """Submit a daily timesheet entry for the logged-in user."""
    emp = ensure_self(employee_id, current_user, db)

    new_timesheet = Timesheet(
        employee_id=employee_id,
        date=entry_in.date,
        project_name=entry_in.project_name,
        work_description=entry_in.work_description,
        hours_worked=entry_in.hours_worked or "8.0",
        created_at=datetime.now().strftime("%Y-%m-%d %H:%M"),
    )
    db.add(new_timesheet)
    db.commit()
    db.refresh(new_timesheet)

    return TimesheetResponse(
        id=new_timesheet.id,
        employee_id=new_timesheet.employee_id,
        employee_name=emp.name,
        date=new_timesheet.date,
        project_name=new_timesheet.project_name,
        work_description=new_timesheet.work_description,
        hours_worked=new_timesheet.hours_worked,
        created_at=new_timesheet.created_at,
    )


@router.put("/timesheets/{timesheet_id}", response_model=TimesheetResponse)
def update_timesheet_api(
    timesheet_id: int,
    entry_update: TimesheetUpdate,
    db: Session = Depends(get_db),
    current_user: Employee = Depends(get_current_user),
):
    """Edit an existing timesheet entry (owner only)."""
    entry = db.query(Timesheet).filter(Timesheet.id == timesheet_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Timesheet entry not found")

    emp = ensure_self(entry.employee_id, current_user, db)

    if entry_update.date is not None:
        entry.date = entry_update.date
    if entry_update.project_name is not None:
        entry.project_name = entry_update.project_name
    if entry_update.work_description is not None:
        entry.work_description = entry_update.work_description
    if entry_update.hours_worked is not None:
        entry.hours_worked = entry_update.hours_worked

    db.commit()
    db.refresh(entry)

    return TimesheetResponse(
        id=entry.id,
        employee_id=entry.employee_id,
        employee_name=emp.name,
        date=entry.date,
        project_name=entry.project_name,
        work_description=entry.work_description,
        hours_worked=entry.hours_worked,
        created_at=entry.created_at,
    )


@router.delete("/timesheets/{timesheet_id}")
def delete_timesheet_api(
    timesheet_id: int,
    db: Session = Depends(get_db),
    current_user: Employee = Depends(get_current_user),
):
    """Delete a timesheet entry (owner only)."""
    entry = db.query(Timesheet).filter(Timesheet.id == timesheet_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Timesheet entry not found")

    ensure_self(entry.employee_id, current_user, db)
    db.delete(entry)
    db.commit()
    return {"message": "Timesheet entry deleted successfully"}
