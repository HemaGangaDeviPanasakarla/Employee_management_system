"""
File: backend/app/routes/dashboard.py
Purpose: Dashboard summary API route protected by RBAC.
"""

from datetime import datetime

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Employee, Task, Attendance, Leave
from app.schemas import DashboardSummaryResponse, DashboardStats, TaskResponse
from app.security import build_employee_response_dict, ensure_self_or_direct_manager, get_current_user

router = APIRouter(tags=["Dashboard"])


@router.get("/employees/{employee_id}/dashboard-summary", response_model=DashboardSummaryResponse)
def get_dashboard_summary_api(
    employee_id: int,
    db: Session = Depends(get_db),
    current_user: Employee = Depends(get_current_user),
):
    """Personal dashboard stats and recent activity (self or direct manager only)."""
    employee = ensure_self_or_direct_manager(employee_id, current_user, db)

    tasks = db.query(Task).filter(Task.employee_id == employee_id).all()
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

    stats = DashboardStats(
        total_tasks=len(tasks),
        pending_tasks=sum(1 for t in tasks if t.status == "Pending"),
        in_progress_tasks=sum(1 for t in tasks if t.status == "In Progress"),
        completed_tasks=sum(1 for t in tasks if t.status == "Completed"),
        attendance_rate=attendance_rate,
        total_present_days=total_present,
        total_leave_balance=max(0, 24 - leaves_used),
        leaves_used=leaves_used,
        leaves_pending=leaves_pending,
    )

    raw_recent_tasks = (
        db.query(Task)
        .filter(Task.employee_id == employee_id)
        .order_by(Task.id.desc())
        .limit(5)
        .all()
    )
    emp_dict = build_employee_response_dict(employee, db)
    resolved_project = emp_dict["project_name"] or "General"

    recent_tasks = [
        TaskResponse(
            id=t.id,
            employee_id=t.employee_id,
            employee_name=employee.name,
            employee_department=employee.department,
            created_by_id=t.created_by_id,
            assigned_by_role=t.assigned_by_role or "Self",
            project_id=t.project_id,
            project_name=t.project_name or resolved_project,
            title=t.title,
            description=t.description or "",
            priority=t.priority,
            status=t.status,
            assigned_date=t.assigned_date,
            due_date=t.due_date,
        )
        for t in raw_recent_tasks
    ]

    return DashboardSummaryResponse(
        employee=emp_dict,
        stats=stats,
        recent_tasks=recent_tasks,
        today_attendance=today_attendance,
    )
