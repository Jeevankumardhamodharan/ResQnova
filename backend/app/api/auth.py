"""Authentication & user management routes."""
from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.core.config import settings
from app.core.deps import get_current_user, require_roles
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.database.session import get_db
from app.models.entities import Rider, Role, User
from app.schemas.dto import DemoLoginRequest, LoginRequest, RefreshRequest, RegisterRequest
from app.services.audit_service import record_audit

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _serialize_user(user: User) -> dict:
    return {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "phone": user.phone,
        "role": user.role.name if user.role else "rider",
        "role_display": user.role.display_name if user.role else "Rider",
        "hospital_id": user.hospital_id,
        "is_active": user.is_active,
        "is_demo": user.is_demo,
        "last_login_at": user.last_login_at.isoformat() if user.last_login_at else None,
        "created_at": user.created_at.isoformat() if user.created_at else None,
    }


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=409, detail="An account with this email already exists.")

    allowed_self_roles = {"rider", "dispatcher", "ambulance_driver", "hospital_admin"}
    role_name = payload.role if payload.role in allowed_self_roles else "rider"
    role = db.query(Role).filter(Role.name == role_name).first()
    if not role:
        raise HTTPException(status_code=400, detail="Invalid role.")

    user = User(
        email=email,
        full_name=payload.full_name.strip(),
        phone=payload.phone,
        password_hash=hash_password(payload.password),
        role_id=role.id,
        is_active=True,
        is_demo=False,
    )
    db.add(user)
    db.flush()

    if role_name == "rider":
        count = db.query(Rider).count() + 1
        db.add(
            Rider(
                user_id=user.id,
                rider_code=f"RDR-U{count:03d}",
                full_name=user.full_name,
                phone=user.phone or "",
                is_demo=False,
            )
        )

    record_audit(db, "auth.register", "user", user.id, {"role": role_name}, actor=user)
    db.commit()
    db.refresh(user)
    user = db.query(User).options(joinedload(User.role)).filter(User.id == user.id).first()

    access = create_access_token(user.id, role_name)
    refresh = create_refresh_token(user.id, role_name)
    return {
        "access_token": access,
        "refresh_token": refresh,
        "token_type": "bearer",
        "user": _serialize_user(user),
    }


@router.post("/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    user = db.query(User).options(joinedload(User.role)).filter(User.email == email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is disabled.")

    user.last_login_at = datetime.now(timezone.utc)
    role_name = user.role.name if user.role else "rider"
    record_audit(db, "auth.login", "user", user.id, {"method": "password"}, actor=user)
    db.commit()

    return {
        "access_token": create_access_token(user.id, role_name),
        "refresh_token": create_refresh_token(user.id, role_name),
        "token_type": "bearer",
        "user": _serialize_user(user),
    }


@router.post("/demo-login")
def demo_login(payload: DemoLoginRequest, db: Session = Depends(get_db)):
    if not settings.effective_demo_auth_enabled:
        raise HTTPException(
            status_code=403,
            detail="Demo authentication is disabled in production mode.",
        )

    role_name = payload.role.strip().lower()
    role = db.query(Role).filter(Role.name == role_name).first()
    if not role:
        raise HTTPException(status_code=400, detail=f"Unknown role '{role_name}'.")

    user = (
        db.query(User)
        .options(joinedload(User.role))
        .filter(User.role_id == role.id, User.is_demo == True)
        .first()
    )
    if not user:
        raise HTTPException(status_code=404, detail=f"No demo account found for role '{role_name}'.")

    user.last_login_at = datetime.now(timezone.utc)
    record_audit(db, "auth.demo_login", "user", user.id, {"role": role_name}, actor=user)
    db.commit()

    return {
        "access_token": create_access_token(user.id, role_name),
        "refresh_token": create_refresh_token(user.id, role_name),
        "token_type": "bearer",
        "demo_mode": True,
        "user": _serialize_user(user),
    }


@router.post("/refresh")
def refresh_token(payload: RefreshRequest, db: Session = Depends(get_db)):
    try:
        decoded = decode_token(payload.refresh_token)
        if decoded.get("type") != "refresh":
            raise ValueError("Invalid token type")
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid or expired refresh token.")

    user = db.query(User).options(joinedload(User.role)).filter(User.id == decoded.get("sub")).first()
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="User not found or inactive.")
    role_name = user.role.name if user.role else "rider"
    return {
        "access_token": create_access_token(user.id, role_name),
        "refresh_token": create_refresh_token(user.id, role_name),
        "token_type": "bearer",
        "user": _serialize_user(user),
    }


@router.post("/logout")
def logout(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    record_audit(db, "auth.logout", "user", user.id, {}, actor=user)
    db.commit()
    return {"status": "ok", "message": "Logged out successfully."}


@router.get("/me")
def get_me(user: User = Depends(get_current_user)):
    return {
        "user": _serialize_user(user),
        "demo_auth_enabled": settings.effective_demo_auth_enabled,
    }


@router.get("/users")
def list_users(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("system_admin", "dispatcher")),
):
    users = db.query(User).options(joinedload(User.role)).order_by(User.created_at.desc()).all()
    return {"items": [_serialize_user(u) for u in users], "total": len(users)}


@router.get("/demo-accounts")
def list_demo_accounts(db: Session = Depends(get_db)):
    if not settings.effective_demo_auth_enabled:
        return {"enabled": False, "accounts": []}
    users = db.query(User).options(joinedload(User.role)).filter(User.is_demo == True).all()
    return {
        "enabled": True,
        "password_hint": "DemoPassword@2027",
        "accounts": [_serialize_user(u) for u in users],
    }
