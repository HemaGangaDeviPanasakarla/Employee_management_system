"""
File: backend/app/routes/employees.py
Purpose: Employee directory API routes.
"""

from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

try:
    from app.database import get_db
    from app.models import Employee
    from app.schemas import EmployeeResponse
except ImportError:
    from database import get_db
    from models import Employee
    from schemas import EmployeeResponse

router = APIRouter(tags=["Employees"])


@router.get("/employees", response_model=List[EmployeeResponse])
def get_all_employees_api(
    department: Optional[str] = None,
    role: Optional[str] = None,
    db: Session = Depends(get_db),
):
    """Get all employees with optional department and role filters."""
    query = db.query(Employee)
    if department and department != "All":
        query = query.filter(Employee.department.ilike(department))
    if role and role != "All":
        query = query.filter(Employee.role == role)
    return query.order_by(Employee.id).all()


@router.get("/employees/{employee_id}", response_model=EmployeeResponse)
def get_employee_by_id_api(employee_id: int, db: Session = Depends(get_db)):
    """Get a single employee by ID."""
    employee = db.query(Employee).filter(Employee.id == employee_id).first()
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")
    return employee
