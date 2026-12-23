"""
File: backend/app/routes/auth.py
Purpose: Authentication API routes (register & login).
"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

try:
    from app.database import get_db
    from app.models import Employee
    from app.schemas import RegisterRequest, LoginRequest, EmployeeResponse
    from app.security import hash_password, verify_password
except ImportError:
    from database import get_db
    from models import Employee
    from schemas import RegisterRequest, LoginRequest, EmployeeResponse
    from security import hash_password, verify_password

router = APIRouter(tags=["Authentication"])


@router.post("/register", response_model=EmployeeResponse, status_code=status.HTTP_201_CREATED)
def register_api(request: RegisterRequest, db: Session = Depends(get_db)):
    """Register a new Employee or Manager account."""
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
    designation = request.designation or ("Engineering Manager" if role == "Manager" else f"{department} Developer")

    mgr = db.query(Employee).filter(Employee.role == "Manager").first()
    manager_id = mgr.id if (mgr and role == "Employee") else None

    new_emp = Employee(
        name=request.name.strip(),
        email=clean_email,
        password=hash_password(request.password),
        department=department,
        role=role,
        designation=designation,
        manager_id=manager_id,
        project_name=request.project_name,
    )
    db.add(new_emp)
    db.commit()
    db.refresh(new_emp)
    return new_emp


@router.post("/login", response_model=EmployeeResponse)
def login_api(request: LoginRequest, db: Session = Depends(get_db)):
    """Authenticate an Employee or Manager by email and password."""
    clean_email = request.email.strip().lower()
    employee = db.query(Employee).filter(Employee.email.ilike(clean_email)).first()
    if not employee:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid email or password. No account found with '{request.email}'.",
        )

    if request.password and employee.password:
        if not verify_password(request.password, employee.password):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid credentials. Incorrect password.",
            )
    elif request.password and not employee.password:
        employee.password = hash_password(request.password)
        db.commit()

    return employee
