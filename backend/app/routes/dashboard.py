"""
File: backend/app/routes/dashboard.py
Purpose: Dashboard summary API route.
"""

from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

try:
    from app.database import get_db
    from app.models import Employee, Task, Timesheet, Attendance, Leave
    from app.schemas import (
        DashboardSummaryResponse,
        DashboardStats,
        TaskResponse,
        TimesheetResponse,
    )
except ImportError:
    from database import get_db
    from models import Employee, Task, Timesheet, Attendance, Leave
    from schemas import (
        DashboardSummaryResponse,
        DashboardStats,
        TaskResponse,
        TimesheetResponse,
    )

router = APIRouter(tags=["Dashboard"])


@router.get("/employees/{employee_id}/dashboard-summary", response_model=DashboardSummaryResponse)
def get_dashboard_summary_api(employee_id: int, db: Session = Depends(get_db)):
    """Personal dashboard stats and recent activity for the logged-in user."""
    employee = db.query(Employee).filter(Employee.id == employee_id).first()
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")

    tasks = db.query(Task).filter(Task.employee_id == employee_id).all()
    total_tasks = len(tasks)
    pending_tasks = sum(1 for t in tasks if t.status == "Pending")
    in_progress_tasks = sum(1 for t in tasks if t.status == "In Progress")
    completed_tasks = sum(1 for t in tasks if t.status == "Completed")
    manager_assigned = sum(1 for t in tasks if t.assigned_by_role == "Manager")
    self_created = sum(1 for t in tasks if t.assigned_by_role != "Manager")

    attendance_records = db.query(Attendance).filter(Attendance.employee_id == employee_id).all()
    total_present = sum(1 for a in attendance_records if a.status in ["Present", "Late", "WFH"])
    attendance_rate = int((total_present / max(len(attendance_records), 1)) * 100) if attendance_records else 100

    today_str = datetime.now().strftime("%Y-%m-%d")
    today_attendance = (
        db.query(Attendance)
        .filter(Attendance.employee_id == employee_id, Attendance.date == today_str)
        .first()
    )

    leaves = db.query(Leave).filter(Leave.employee_id == employee_id).all()
    leaves_used = sum(l.days for l in leaves if l.status == "Approved")
    leaves_pending = sum(l.days for l in leaves if l.status == "Pending")
    total_leave_balance = max(0, 24 - leaves_used)

    timesheets = (
        db.query(Timesheet)
        .filter(Timesheet.employee_id == employee_id)
        .order_by(Timesheet.date.desc(), Timesheet.id.desc())
        .all()
    )

    stats = DashboardStats(
        total_tasks=total_tasks,
        pending_tasks=pending_tasks,
        in_progress_tasks=in_progress_tasks,
        completed_tasks=completed_tasks,
        manager_assigned_tasks=manager_assigned,
        self_created_tasks=self_created,
        attendance_rate=attendance_rate,
        total_present_days=total_present,
        total_leave_balance=total_leave_balance,
        leaves_used=leaves_used,
        leaves_pending=leaves_pending,
        timesheets_count=len(timesheets),
    )

    raw_recent_tasks = (
        db.query(Task)
        .filter(Task.employee_id == employee_id)
        .order_by(Task.id.desc())
        .limit(5)
        .all()
    )
    recent_tasks = [
        TaskResponse(
            id=t.id,
            employee_id=t.employee_id,
            employee_name=employee.name,
            employee_department=employee.department,
            created_by_id=t.created_by_id,
            assigned_by_role=t.assigned_by_role or "Self",
            project_id=t.project_id,
            project_name=t.project_name or "General",
            title=t.title,
            description=t.description or "",
            priority=t.priority,
            status=t.status,
            assigned_date=t.assigned_date,
            due_date=t.due_date,
        )
        for t in raw_recent_tasks
    ]

    recent_timesheets = [
        TimesheetResponse(
            id=ts.id,
            employee_id=ts.employee_id,
            employee_name=employee.name,
            date=ts.date,
            project_name=ts.project_name,
            work_description=ts.work_description,
            hours_worked=ts.hours_worked,
            created_at=ts.created_at,
        )
        for ts in timesheets[:4]
    ]

    return DashboardSummaryResponse(
        employee=employee,
        stats=stats,
        recent_tasks=recent_tasks,
        today_attendance=today_attendance,
        recent_timesheets=recent_timesheets,
    )
