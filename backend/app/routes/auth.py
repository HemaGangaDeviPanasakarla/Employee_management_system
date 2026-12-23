"""
File: backend/app/routes/auth.py
Purpose: Authentication API routes (list managers, register with dynamic manager mapping, login).
"""

from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Employee, Project
from app.schemas import (
    RegisterRequest,
    LoginRequest,
    LoginResponse,
    EmployeeResponse,
    ManagerOptionResponse,
)
from app.security import (
    build_employee_response_dict,
    create_access_token,
    hash_password,
    verify_password,
)

router = APIRouter(tags=["Authentication"])


@router.get("/managers", response_model=List[ManagerOptionResponse])
def list_managers_api(db: Session = Depends(get_db)):
    """Return available managers for the employee registration dropdown."""
    managers = (
        db.query(Employee)
        .filter(Employee.role == "Manager")
        .order_by(Employee.name.asc(), Employee.id.asc())
        .all()
    )
    return [
        ManagerOptionResponse(
            id=m.id,
            name=m.name,
            department=m.department or "Management",
            project_name=m.project_name,
        )
        for m in managers
    ]


@router.post("/register", response_model=EmployeeResponse, status_code=status.HTTP_201_CREATED)
def register_api(request: RegisterRequest, db: Session = Depends(get_db)):
    """Register a new Employee or Manager account with dynamic manager-project mapping."""
    if request.confirm_password and request.password != request.confirm_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password and Confirm Password do not match.",
        )

    clean_email = request.email.strip().lower()
    existing = db.query(Employee).filter(Employee.email.ilike(clean_email)).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An account with this email already exists. Please sign in.",
        )

    role = "Manager" if request.role.lower() == "manager" else "Employee"
    department = request.department or ("Management" if role == "Manager" else "Engineering")
    designation = request.designation.strip() if request.designation and request.designation.strip() else None
    requested_project = request.project_name.strip() if request.project_name and request.project_name.strip() else None

    manager_id = None
    assigned_project = requested_project

    if role == "Employee":
        available_managers_count = db.query(Employee).filter(Employee.role == "Manager").count()
        if request.manager_id is not None:
            selected_manager = (
                db.query(Employee)
                .filter(Employee.id == request.manager_id, Employee.role == "Manager")
                .first()
            )
            if not selected_manager:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Selected reporting manager does not exist.",
                )
            manager_id = selected_manager.id
            # Automatically inherit the selected manager's assigned project
            if selected_manager.project_name and selected_manager.project_name.strip():
                assigned_project = selected_manager.project_name.strip()
        elif available_managers_count > 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Please select a reporting manager during registration.",
            )

    new_emp = Employee(
        name=request.name.strip(),
        email=clean_email,
        password=hash_password(request.password),
        department=department,
        role=role,
        designation=designation,
        manager_id=manager_id,
        project_name=assigned_project,
    )
    db.add(new_emp)
    db.commit()
    db.refresh(new_emp)

    # If a Manager registers with a project name, create their Project record with only user-provided fields
    if role == "Manager" and assigned_project:
        start_date = (request.project_start_date or "").strip() or None
        due_date = (request.project_due_date or "").strip() or None
        if start_date and due_date and due_date < start_date:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Project due date cannot be earlier than start date.",
            )
        new_project = Project(
            name=assigned_project,
            description=(request.project_description or "").strip() or None,
            department=(request.project_department or "").strip() or None,
            status=(request.project_status or "").strip() or None,
            progress=request.project_progress if request.project_progress is not None else 0,
            start_date=start_date,
            due_date=due_date,
            manager_id=new_emp.id,
        )
        db.add(new_project)
        db.commit()

    return build_employee_response_dict(new_emp, db)


@router.post("/login", response_model=LoginResponse)
def login_api(request: LoginRequest, db: Session = Depends(get_db)):
    """Authenticate an Employee or Manager by email and password and issue a signed bearer token."""
    clean_email = request.email.strip().lower()
    employee = db.query(Employee).filter(Employee.email.ilike(clean_email)).first()
    if not employee:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid email or password. No account found with '{request.email}'.",
        )

    if employee.password:
        if not request.password or not verify_password(request.password, employee.password):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid credentials. Incorrect password.",
            )
    elif request.password:
        employee.password = hash_password(request.password)
        db.commit()

    token = create_access_token(employee.id, employee.role or "Employee")
    emp_data = build_employee_response_dict(employee, db)
    return LoginResponse(**emp_data, access_token=token, token_type="bearer")
