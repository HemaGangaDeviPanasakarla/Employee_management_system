"""
File: backend/app/routes/tasks.py
Purpose: Task management API routes protected by RBAC.
"""

from datetime import datetime
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Employee, Task
from app.schemas import TaskResponse, TaskCreate, TaskStatusUpdate
from app.security import ensure_self, ensure_self_or_direct_manager, get_current_user

router = APIRouter(tags=["Tasks"])


@router.get("/employees/{employee_id}/tasks", response_model=List[TaskResponse])
def get_employee_tasks_api(
    employee_id: int,
    db: Session = Depends(get_db),
    current_user: Employee = Depends(get_current_user),
):
    """Get all tasks for an employee (self or their direct reporting manager only)."""
    emp = ensure_self_or_direct_manager(employee_id, current_user, db)
    tasks = db.query(Task).filter(Task.employee_id == employee_id).order_by(Task.id.desc()).all()
    employees = {e.id: e for e in db.query(Employee).all()}

    return [
        TaskResponse(
            id=t.id,
            employee_id=t.employee_id,
            employee_name=emp.name,
            employee_department=emp.department,
            created_by_id=t.created_by_id,
            created_by_name=(
                employees[t.created_by_id].name
                if t.created_by_id in employees
                else ("Manager" if t.assigned_by_role == "Manager" else emp.name)
            ),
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


@router.post("/employees/{employee_id}/tasks", response_model=TaskResponse, status_code=status.HTTP_201_CREATED)
def create_task_api(
    employee_id: int,
    task_in: TaskCreate,
    db: Session = Depends(get_db),
    current_user: Employee = Depends(get_current_user),
):
    """Create a self-owned task for the logged-in employee."""
    emp = ensure_self(employee_id, current_user, db)

    today_str = datetime.now().strftime("%Y-%m-%d")
    new_task = Task(
        employee_id=employee_id,
        created_by_id=employee_id,
        assigned_by_role="Self",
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
        created_by_id=employee_id,
        created_by_name=emp.name,
        assigned_by_role="Self",
        project_id=new_task.project_id,
        project_name=new_task.project_name,
        title=new_task.title,
        description=new_task.description,
        priority=new_task.priority,
        status=new_task.status,
        assigned_date=new_task.assigned_date,
        due_date=new_task.due_date,
    )


@router.patch("/tasks/{task_id}/status", response_model=TaskResponse)
def update_task_status_api(
    task_id: int,
    update: TaskStatusUpdate,
    db: Session = Depends(get_db),
    current_user: Employee = Depends(get_current_user),
):
    """Update task status (allowed for task owner or their direct reporting manager)."""
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    emp = ensure_self_or_direct_manager(task.employee_id, current_user, db)

    task.status = update.status
    db.commit()
    db.refresh(task)

    creator = (
        db.query(Employee).filter(Employee.id == task.created_by_id).first()
        if task.created_by_id
        else None
    )

    return TaskResponse(
        id=task.id,
        employee_id=task.employee_id,
        employee_name=emp.name,
        employee_department=emp.department,
        created_by_id=task.created_by_id,
        created_by_name=creator.name if creator else "Manager",
        assigned_by_role=task.assigned_by_role or "Self",
        project_id=task.project_id,
        project_name=task.project_name or "General",
        title=task.title,
        description=task.description or "",
        priority=task.priority,
        status=task.status,
        assigned_date=task.assigned_date,
        due_date=task.due_date,
    )


@router.delete("/tasks/{task_id}")
def delete_task_api(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: Employee = Depends(get_current_user),
):
    """Delete a task by ID (owner for self-assigned tasks, or their direct manager)."""
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    owner = ensure_self_or_direct_manager(task.employee_id, current_user, db)
    if current_user.id == owner.id and task.assigned_by_role == "Manager":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Manager-assigned tasks cannot be deleted by employees.",
        )

    db.delete(task)
    db.commit()
    return {"message": "Task deleted successfully"}
