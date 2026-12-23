"""
File: backend/app/routes/manager.py
Purpose: Manager-only My Team API routes.
"""

from datetime import datetime
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

try:
    from app.database import get_db
    from app.models import Employee, Project, Task, Leave
    from app.schemas import (
        ProjectResponse,
        TeamMemberItem,
        IndividualMemberDetailResponse,
        TaskCreate,
        TaskResponse,
        LeaveResponse,
    )
except ImportError:
    from database import get_db
    from models import Employee, Project, Task, Leave
    from schemas import (
        ProjectResponse,
        TeamMemberItem,
        IndividualMemberDetailResponse,
        TaskCreate,
        TaskResponse,
        LeaveResponse,
    )

router = APIRouter(tags=["Manager - My Team"])


@router.get("/manager/{manager_id}/projects", response_model=List[ProjectResponse])
def get_manager_projects_api(manager_id: int, db: Session = Depends(get_db)):
    """Get projects associated with the logged-in manager's team."""
    manager = db.query(Employee).filter(Employee.id == manager_id, Employee.role == "Manager").first()
    if not manager:
        raise HTTPException(status_code=403, detail="Access denied. User is not a manager.")

    projects = db.query(Project).filter(Project.manager_id == manager_id).all()
    team_members = db.query(Employee).filter(Employee.manager_id == manager_id).all()

    results = []
    for p in projects:
        proj_members = [
            m for m in team_members
            if m.project_name and m.project_name.strip().lower() == p.name.strip().lower()
        ]
        results.append(
            ProjectResponse(
                id=p.id,
                name=p.name,
                description=p.description or "",
                department=p.department,
                status=p.status,
                progress=p.progress,
                start_date=p.start_date,
                due_date=p.due_date,
                manager_id=p.manager_id,
                team_members_count=len(proj_members),
                team_members=proj_members,
            )
        )
    return results


@router.get("/manager/{manager_id}/team", response_model=List[TeamMemberItem])
def get_manager_team_api(manager_id: int, db: Session = Depends(get_db)):
    """Get all direct reporting team members for a manager with task summaries."""
    manager = db.query(Employee).filter(Employee.id == manager_id, Employee.role == "Manager").first()
    if not manager:
        raise HTTPException(status_code=403, detail="Access denied. User is not a manager.")

    members = (
        db.query(Employee)
        .filter(Employee.manager_id == manager_id, Employee.id != manager_id)
        .all()
    )

    results = []
    for m in members:
        m_tasks = db.query(Task).filter(Task.employee_id == m.id).all()
        total_t = len(m_tasks)
        comp_t = sum(1 for t in m_tasks if t.status == "Completed")
        inp_t = sum(1 for t in m_tasks if t.status == "In Progress")
        pend_t = sum(1 for t in m_tasks if t.status == "Pending")

        summary_txt = (
            "No active tasks assigned yet."
            if total_t == 0
            else f"{comp_t}/{total_t} completed ({inp_t} in progress, {pend_t} pending)"
        )

        results.append(
            TeamMemberItem(
                id=m.id,
                name=m.name,
                email=m.email,
                role=m.role,
                project_name=m.project_name or "Unassigned",
                task_summary=summary_txt,
                total_tasks=total_t,
                completed_tasks=comp_t,
                in_progress_tasks=inp_t,
                pending_tasks=pend_t,
            )
        )
    return results


@router.get("/manager/{manager_id}/team/{employee_id}", response_model=IndividualMemberDetailResponse)
def get_individual_member_details_api(manager_id: int, employee_id: int, db: Session = Depends(get_db)):
    """Get full profile, task overview, tasks, and leave history for a team member."""
    manager = db.query(Employee).filter(Employee.id == manager_id, Employee.role == "Manager").first()
    if not manager:
        raise HTTPException(status_code=403, detail="Access denied. User is not a manager.")

    emp = db.query(Employee).filter(Employee.id == employee_id).first()
    if not emp:
        raise HTTPException(status_code=404, detail="Team member not found.")

    tasks = db.query(Task).filter(Task.employee_id == employee_id).order_by(Task.id.desc()).all()
    leaves = db.query(Leave).filter(Leave.employee_id == employee_id).order_by(Leave.id.desc()).all()

    task_responses = [
        TaskResponse(
            id=t.id,
            employee_id=t.employee_id,
            employee_name=emp.name,
            employee_department=emp.department,
            created_by_id=t.created_by_id,
            assigned_by_role=t.assigned_by_role or "Self",
            project_id=t.project_id,
            project_name=t.project_name or emp.project_name or "General",
            title=t.title,
            description=t.description or "",
            priority=t.priority,
            status=t.status,
            assigned_date=t.assigned_date,
            due_date=t.due_date,
        )
        for t in tasks
    ]

    leave_responses = [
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

    return IndividualMemberDetailResponse(
        employee=emp,
        assigned_project=emp.project_name or "Unassigned",
        stats={
            "total_tasks": len(tasks),
            "completed_tasks": sum(1 for t in tasks if t.status == "Completed"),
            "in_progress_tasks": sum(1 for t in tasks if t.status == "In Progress"),
            "pending_tasks": sum(1 for t in tasks if t.status == "Pending"),
        },
        tasks=task_responses,
        leaves=leave_responses,
    )


@router.post("/manager/{manager_id}/assign-task", response_model=TaskResponse, status_code=status.HTTP_201_CREATED)
def manager_assign_task_api(manager_id: int, task_in: TaskCreate, db: Session = Depends(get_db)):
    """Assign a task from a manager to a direct reporting team member."""
    manager = db.query(Employee).filter(Employee.id == manager_id, Employee.role == "Manager").first()
    if not manager:
        raise HTTPException(status_code=403, detail="Access denied. User is not a manager.")

    if not task_in.employee_id:
        raise HTTPException(status_code=400, detail="Employee selection is required.")

    emp = db.query(Employee).filter(Employee.id == task_in.employee_id).first()
    if not emp:
        raise HTTPException(status_code=404, detail="Assignee employee not found.")

    today_str = datetime.now().strftime("%Y-%m-%d")
    new_task = Task(
        employee_id=task_in.employee_id,
        created_by_id=manager_id,
        assigned_by_role="Manager",
        project_name=task_in.project_name or emp.project_name or "General",
        project_id=task_in.project_id,
        title=task_in.title,
        description=task_in.description or "",
        priority=task_in.priority or "Medium",
        status="Pending",
        assigned_date=task_in.assigned_date or today_str,
        due_date=task_in.due_date,
    )
    db.add(new_task)
    db.commit()
    db.refresh(new_task)

    return TaskResponse(
        id=new_task.id,
        employee_id=new_task.employee_id,
        employee_name=emp.name,
        employee_department=emp.department,
        created_by_id=manager_id,
        created_by_name=manager.name,
        assigned_by_role="Manager",
        project_id=new_task.project_id,
        project_name=new_task.project_name,
        title=new_task.title,
        description=new_task.description,
        priority=new_task.priority,
        status=new_task.status,
        assigned_date=new_task.assigned_date,
        due_date=new_task.due_date,
    )
