"""
File: backend/app/routes/tasks.py
Purpose: Task management API routes.
"""

from datetime import datetime
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Employee, Task
from app.schemas import TaskResponse, TaskCreate, TaskStatusUpdate

router = APIRouter(tags=["Tasks"])


@router.get("/employees/{employee_id}/tasks", response_model=List[TaskResponse])
def get_employee_tasks_api(employee_id: int, db: Session = Depends(get_db)):
    """Get all tasks for an employee."""
    tasks = db.query(Task).filter(Task.employee_id == employee_id).order_by(Task.id.desc()).all()
    emp = db.query(Employee).filter(Employee.id == employee_id).first()
    employees = {e.id: e for e in db.query(Employee).all()}

    return [
        TaskResponse(
            id=t.id,
            employee_id=t.employee_id,
            employee_name=emp.name if emp else "Unknown",
            employee_department=emp.department if emp else "",
            created_by_id=t.created_by_id,
            created_by_name=(
                employees[t.created_by_id].name
                if t.created_by_id in employees
                else ("Manager" if t.assigned_by_role == "Manager" else emp.name if emp else "Self")
            ),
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
        for t in tasks
    ]


@router.post("/employees/{employee_id}/tasks", response_model=TaskResponse, status_code=status.HTTP_201_CREATED)
def create_task_api(employee_id: int, task_in: TaskCreate, db: Session = Depends(get_db)):
    """Create a self-owned task for an employee."""
    emp = db.query(Employee).filter(Employee.id == employee_id).first()
    if not emp:
        raise HTTPException(status_code=404, detail="Employee not found")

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
def update_task_status_api(task_id: int, update: TaskStatusUpdate, db: Session = Depends(get_db)):
    """Update task status (Pending -> In Progress -> Completed)."""
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    task.status = update.status
    db.commit()
    db.refresh(task)

    emp = db.query(Employee).filter(Employee.id == task.employee_id).first()
    creator = (
        db.query(Employee).filter(Employee.id == task.created_by_id).first()
        if task.created_by_id
        else None
    )

    return TaskResponse(
        id=task.id,
        employee_id=task.employee_id,
        employee_name=emp.name if emp else "Unknown",
        employee_department=emp.department if emp else "",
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
def delete_task_api(task_id: int, db: Session = Depends(get_db)):
    """Delete a task by ID."""
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    db.delete(task)
    db.commit()
    return {"message": "Task deleted successfully"}
