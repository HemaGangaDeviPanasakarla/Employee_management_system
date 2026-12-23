"""
File: backend/app/routes/employees.py
Purpose: Employee directory API routes.
"""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Employee
from app.schemas import EmployeeResponse

router = APIRouter(tags=["Employees"])


@router.get("/employees/{employee_id}", response_model=EmployeeResponse)
def get_employee_by_id_api(employee_id: int, db: Session = Depends(get_db)):
    """Get a single employee by ID."""
    employee = db.query(Employee).filter(Employee.id == employee_id).first()
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")
    return employee
