"""
File: backend/app/routes/manager.py
Purpose: Manager-only My Team API routes with strict RBAC and manager-team isolation.
"""

from datetime import datetime
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Employee, Project, Task, Leave, Timesheet
from app.schemas import (
    ProjectResponse,
    ProjectUpsertRequest,
    TeamMemberItem,
    IndividualMemberDetailResponse,
    TaskCreate,
    TaskResponse,
    LeaveResponse,
    TimesheetResponse,
)
from app.security import (
    build_employee_response_dict,
    ensure_manager_self,
    get_current_user,
)

router = APIRouter(tags=["Manager - My Team"])


@router.get("/manager/{manager_id}/projects", response_model=List[ProjectResponse])
def get_manager_projects_api(
    manager_id: int,
    db: Session = Depends(get_db),
    current_user: Employee = Depends(get_current_user),
):
    """Get projects associated exclusively with the logged-in manager's team."""
    manager = ensure_manager_self(manager_id, current_user)

    projects = db.query(Project).filter(Project.manager_id == manager_id).order_by(Project.id.asc()).all()
    team_members = (
        db.query(Employee)
        .filter(Employee.manager_id == manager_id, Employee.id != manager_id)
        .all()
    )

    results = []
    for p in projects:
        proj_members = [
            build_employee_response_dict(m, db)
            for m in team_members
            if (
                (m.project_name and m.project_name.strip().lower() == p.name.strip().lower())
                or (not m.project_name and len(projects) == 1)
            )
        ]
        results.append(
            ProjectResponse(
                id=p.id,
                name=p.name,
                description=p.description or None,
                department=p.department or None,
                status=p.status or None,
                progress=p.progress or 0,
                start_date=p.start_date or None,
                due_date=p.due_date or None,
                manager_id=p.manager_id,
                team_members_count=len(proj_members),
                team_members=proj_members,
            )
        )
    return results


@router.put("/manager/{manager_id}/project", response_model=ProjectResponse)
def upsert_manager_project_api(
    manager_id: int,
    project_in: ProjectUpsertRequest,
    db: Session = Depends(get_db),
    current_user: Employee = Depends(get_current_user),
):
    """Set or update the logged-in manager's assigned project and sync it to their team members."""
    manager = ensure_manager_self(manager_id, current_user)
    clean_name = project_in.name.strip()
    if not clean_name:
        raise HTTPException(status_code=400, detail="Project name cannot be empty.")

    old_project_name = manager.project_name.strip() if manager.project_name else None
    manager.project_name = clean_name

    # Find existing primary project for this manager (matching old name or first managed project)
    project = None
    if old_project_name:
        project = (
            db.query(Project)
            .filter(Project.manager_id == manager_id, Project.name.ilike(old_project_name))
            .first()
        )
    if not project:
        project = db.query(Project).filter(Project.manager_id == manager_id).order_by(Project.id.asc()).first()

    start_date = project_in.start_date.strip() if project_in.start_date and project_in.start_date.strip() else None
    due_date = project_in.due_date.strip() if project_in.due_date and project_in.due_date.strip() else None
    if start_date and due_date and due_date < start_date:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Project due date cannot be earlier than start date.",
        )

    description = project_in.description.strip() if project_in.description and project_in.description.strip() else None
    department = project_in.department.strip() if project_in.department and project_in.department.strip() else None
    proj_status = project_in.status.strip() if project_in.status and project_in.status.strip() else None

    if project:
        project.name = clean_name
        project.description = description
        project.department = department
        project.status = proj_status
        if project_in.progress is not None:
            project.progress = project_in.progress
        project.start_date = start_date
        project.due_date = due_date
    else:
        project = Project(
            name=clean_name,
            description=description,
            department=department,
            status=proj_status,
            progress=project_in.progress if project_in.progress is not None else 0,
            start_date=start_date,
            due_date=due_date,
            manager_id=manager_id,
        )
        db.add(project)

    # Sync direct reports who have no project yet or were assigned to this manager's previous project
    team_members = (
        db.query(Employee)
        .filter(Employee.manager_id == manager_id, Employee.id != manager_id)
        .all()
    )
    for member in team_members:
        if (
            not member.project_name
            or (old_project_name and member.project_name.strip().lower() == old_project_name.lower())
        ):
            member.project_name = clean_name

    db.commit()
    db.refresh(project)

    member_dicts = [
        build_employee_response_dict(m, db)
        for m in team_members
        if m.project_name and m.project_name.strip().lower() == clean_name.lower()
    ]

    return ProjectResponse(
        id=project.id,
        name=project.name,
        description=project.description or None,
        department=project.department or None,
        status=project.status or None,
        progress=project.progress or 0,
        start_date=project.start_date or None,
        due_date=project.due_date or None,
        manager_id=project.manager_id,
        team_members_count=len(member_dicts),
        team_members=member_dicts,
    )


@router.get("/manager/{manager_id}/team", response_model=List[TeamMemberItem])
def get_manager_team_api(
    manager_id: int,
    db: Session = Depends(get_db),
    current_user: Employee = Depends(get_current_user),
):
    """Get all direct reporting team members exclusively for the logged-in manager."""
    manager = ensure_manager_self(manager_id, current_user)

    members = (
        db.query(Employee)
        .filter(Employee.manager_id == manager_id, Employee.id != manager_id)
        .order_by(Employee.name.asc(), Employee.id.asc())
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

        resolved_project = m.project_name or manager.project_name or "Unassigned"
        results.append(
            TeamMemberItem(
                id=m.id,
                name=m.name,
                email=m.email,
                role=m.role,
                designation=m.designation,
                department=m.department,
                project_name=resolved_project,
                task_summary=summary_txt,
                total_tasks=total_t,
                completed_tasks=comp_t,
                in_progress_tasks=inp_t,
                pending_tasks=pend_t,
            )
        )
    return results


@router.get("/manager/{manager_id}/team/{employee_id}", response_model=IndividualMemberDetailResponse)
def get_individual_member_details_api(
    manager_id: int,
    employee_id: int,
    db: Session = Depends(get_db),
    current_user: Employee = Depends(get_current_user),
):
    """Get full profile, tasks, and leaves for a direct reporting team member only."""
    manager = ensure_manager_self(manager_id, current_user)

    emp = db.query(Employee).filter(Employee.id == employee_id).first()
    if not emp:
        raise HTTPException(status_code=404, detail="Team member not found.")

    if emp.manager_id != manager_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. This employee does not report to you.",
        )

    tasks = db.query(Task).filter(Task.employee_id == employee_id).order_by(Task.id.desc()).all()
    leaves = db.query(Leave).filter(Leave.employee_id == employee_id).order_by(Leave.id.desc()).all()
    timesheets = (
        db.query(Timesheet)
        .filter(Timesheet.employee_id == employee_id)
        .order_by(Timesheet.date.desc(), Timesheet.id.desc())
        .all()
    )
    emp_dict = build_employee_response_dict(emp, db)
    assigned_project = emp_dict["project_name"] or manager.project_name or "Unassigned"

    task_responses = [
        TaskResponse(
            id=t.id,
            employee_id=t.employee_id,
            employee_name=emp.name,
            employee_department=emp.department,
            created_by_id=t.created_by_id,
            assigned_by_role=t.assigned_by_role or "Self",
            project_id=t.project_id,
            project_name=t.project_name or assigned_project,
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

    timesheet_responses = [
        TimesheetResponse(
            id=ts.id,
            employee_id=ts.employee_id,
            employee_name=emp.name,
            date=ts.date,
            project_name=ts.project_name,
            work_description=ts.work_description,
            hours_worked=ts.hours_worked,
            created_at=ts.created_at,
        )
        for ts in timesheets
    ]

    return IndividualMemberDetailResponse(
        employee=emp_dict,
        assigned_project=assigned_project,
        stats={
            "total_tasks": len(tasks),
            "completed_tasks": sum(1 for t in tasks if t.status == "Completed"),
            "in_progress_tasks": sum(1 for t in tasks if t.status == "In Progress"),
            "pending_tasks": sum(1 for t in tasks if t.status == "Pending"),
        },
        tasks=task_responses,
        leaves=leave_responses,
        timesheets=timesheet_responses,
    )


@router.post("/manager/{manager_id}/assign-task", response_model=TaskResponse, status_code=status.HTTP_201_CREATED)
def manager_assign_task_api(
    manager_id: int,
    task_in: TaskCreate,
    db: Session = Depends(get_db),
    current_user: Employee = Depends(get_current_user),
):
    """Assign a task from a manager to one of their direct reporting team members only."""
    manager = ensure_manager_self(manager_id, current_user)

    if not task_in.employee_id:
        raise HTTPException(status_code=400, detail="Employee selection is required.")

    emp = db.query(Employee).filter(Employee.id == task_in.employee_id).first()
    if not emp:
        raise HTTPException(status_code=404, detail="Assignee employee not found.")

    if emp.manager_id != manager_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied. You can only assign tasks to employees reporting to you.",
        )

    today_str = datetime.now().strftime("%Y-%m-%d")
    new_task = Task(
        employee_id=task_in.employee_id,
        created_by_id=manager_id,
        assigned_by_role="Manager",
        project_name=task_in.project_name or emp.project_name or manager.project_name or "General",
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
