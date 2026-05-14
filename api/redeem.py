"""
Redeem code system — grant premium access without Stripe payment.

Admin endpoints (require ADMIN_SECRET header):
  POST /api/redeem/generate   — create one or more codes
  GET  /api/redeem/list       — list all codes + usage stats
  DELETE /api/redeem/{code}   — deactivate a code

User endpoints (public):
  POST /api/redeem/use        — redeem a code with an email address
  GET  /api/redeem/check      — check if a code is valid before redeeming

Set ADMIN_SECRET env var on Railway to protect admin endpoints.
Default (dev only): "kazee-admin"
"""

import logging
import os
import random
import string
from datetime import datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from database.db import get_session, AsyncSessionLocal
from database.models import RedeemCode, RedeemUsage, Subscription

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/redeem", tags=["redeem"])


# ── Auth helper ───────────────────────────────────────────────────────────────

def _require_admin(x_admin_secret: str = Header(default="")):
    secret = os.getenv("ADMIN_SECRET", "kazee-admin")
    if x_admin_secret != secret:
        raise HTTPException(status_code=401, detail="Invalid admin secret")


# ── Schemas ───────────────────────────────────────────────────────────────────

class GenerateRequest(BaseModel):
    count: int = 1                  # how many codes to generate
    duration_days: int | None = 30  # None = lifetime
    max_uses: int = 1               # uses per code
    note: str | None = None         # label e.g. "beta testers May 2026"
    prefix: str = "KAZEE"           # code prefix


class RedeemRequest(BaseModel):
    code: str
    email: str


class CodeOut(BaseModel):
    code: str
    duration_days: int | None
    max_uses: int
    used_count: int
    note: str | None
    is_active: bool
    created_at: str


# ── Helpers ───────────────────────────────────────────────────────────────────

def _generate_code(prefix: str = "KAZEE") -> str:
    chars = string.ascii_uppercase + string.digits
    suffix = "".join(random.choices(chars, k=8))
    return f"{prefix.upper()}-{suffix}"


def _expiry_str(duration_days: int | None) -> str | None:
    if duration_days is None:
        return None
    return (datetime.utcnow() + timedelta(days=duration_days)).isoformat()


async def _get_or_create_sub(session: AsyncSession, email: str) -> Subscription:
    result = await session.execute(
        select(Subscription).where(Subscription.email == email)
    )
    sub = result.scalar_one_or_none()
    if sub is None:
        sub = Subscription(email=email, status="inactive", is_premium=False)
        session.add(sub)
        await session.commit()
        await session.refresh(sub)
    return sub


# ── Admin routes ──────────────────────────────────────────────────────────────

@router.post("/generate", dependencies=[Depends(_require_admin)])
async def generate_codes(
    req: GenerateRequest,
    session: Annotated[AsyncSession, Depends(get_session)],
):
    """Generate one or more redeem codes."""
    if req.count < 1 or req.count > 500:
        raise HTTPException(status_code=400, detail="count must be between 1 and 500")
    if req.duration_days is not None and req.duration_days < 1:
        raise HTTPException(status_code=400, detail="duration_days must be >= 1 or null for lifetime")

    codes = []
    for _ in range(req.count):
        # Ensure uniqueness
        for attempt in range(10):
            code_str = _generate_code(req.prefix)
            existing = await session.execute(
                select(RedeemCode).where(RedeemCode.code == code_str)
            )
            if existing.scalar_one_or_none() is None:
                break
        else:
            raise HTTPException(status_code=500, detail="Could not generate unique code")

        code = RedeemCode(
            code=code_str,
            duration_days=req.duration_days,
            max_uses=req.max_uses,
            note=req.note,
        )
        session.add(code)
        codes.append(code_str)

    await session.commit()
    duration_label = f"{req.duration_days} days" if req.duration_days else "lifetime"
    logger.info("Generated %d redeem codes (%s, %d uses each)", req.count, duration_label, req.max_uses)
    return {
        "generated": len(codes),
        "duration": duration_label,
        "max_uses": req.max_uses,
        "note": req.note,
        "codes": codes,
    }


@router.get("/list", dependencies=[Depends(_require_admin)])
async def list_codes(session: Annotated[AsyncSession, Depends(get_session)]):
    """List all redeem codes with usage stats."""
    result = await session.execute(
        select(RedeemCode).order_by(RedeemCode.created_at.desc())
    )
    codes = result.scalars().all()

    out = []
    for c in codes:
        # Fetch usage records
        usage_result = await session.execute(
            select(RedeemUsage).where(RedeemUsage.code == c.code)
        )
        usages = usage_result.scalars().all()
        out.append({
            "code": c.code,
            "duration_days": c.duration_days,
            "duration_label": f"{c.duration_days} days" if c.duration_days else "lifetime",
            "max_uses": c.max_uses,
            "used_count": c.used_count,
            "remaining": c.max_uses - c.used_count,
            "note": c.note,
            "is_active": c.is_active,
            "created_at": c.created_at,
            "used_by": [{"email": u.email, "redeemed_at": u.redeemed_at, "expires_at": u.expires_at} for u in usages],
        })
    return out


@router.delete("/{code}", dependencies=[Depends(_require_admin)])
async def deactivate_code(
    code: str,
    session: Annotated[AsyncSession, Depends(get_session)],
):
    """Deactivate a redeem code so it can no longer be used."""
    result = await session.execute(
        select(RedeemCode).where(RedeemCode.code == code.upper())
    )
    rc = result.scalar_one_or_none()
    if rc is None:
        raise HTTPException(status_code=404, detail="Code not found")
    rc.is_active = False
    await session.commit()
    return {"status": "deactivated", "code": code.upper()}


# ── User routes ───────────────────────────────────────────────────────────────

@router.get("/check")
async def check_code(
    code: str,
    session: Annotated[AsyncSession, Depends(get_session)],
):
    """Check if a code is valid without redeeming it."""
    result = await session.execute(
        select(RedeemCode).where(RedeemCode.code == code.upper().strip())
    )
    rc = result.scalar_one_or_none()
    if rc is None or not rc.is_active or rc.used_count >= rc.max_uses:
        return {"valid": False, "reason": "Code is invalid or already used"}
    return {
        "valid": True,
        "duration_days": rc.duration_days,
        "duration_label": f"{rc.duration_days} days" if rc.duration_days else "lifetime",
        "uses_remaining": rc.max_uses - rc.used_count,
    }


@router.post("/use")
async def use_code(
    req: RedeemRequest,
    session: Annotated[AsyncSession, Depends(get_session)],
):
    """
    Redeem a code for an email address.
    Grants premium access for the code's duration.
    """
    email = req.email.strip().lower()
    code_str = req.code.upper().strip()

    if not email or "@" not in email:
        raise HTTPException(status_code=400, detail="Valid email required")

    # Fetch the code
    result = await session.execute(
        select(RedeemCode).where(RedeemCode.code == code_str)
    )
    rc = result.scalar_one_or_none()

    if rc is None:
        raise HTTPException(status_code=404, detail="Code not found")
    if not rc.is_active:
        raise HTTPException(status_code=400, detail="This code has been deactivated")
    if rc.used_count >= rc.max_uses:
        raise HTTPException(status_code=400, detail="This code has already been fully used")

    # Check if this email already used this code
    usage_result = await session.execute(
        select(RedeemUsage).where(
            RedeemUsage.code == code_str,
            RedeemUsage.email == email,
        )
    )
    if usage_result.scalar_one_or_none() is not None:
        raise HTTPException(status_code=400, detail="You have already used this code")

    # Calculate expiry
    expires_at = _expiry_str(rc.duration_days)

    # Record usage
    usage = RedeemUsage(code=code_str, email=email, expires_at=expires_at)
    session.add(usage)
    rc.used_count += 1

    # Grant / extend premium on the subscription
    sub = await _get_or_create_sub(session, email)

    # If already premium with a later expiry, extend from that date instead
    if sub.is_premium and sub.current_period_end and rc.duration_days:
        try:
            existing_end = datetime.fromisoformat(sub.current_period_end)
            new_end = max(existing_end, datetime.utcnow()) + timedelta(days=rc.duration_days)
            expires_at = new_end.isoformat()
        except Exception:
            pass

    sub.is_premium = True
    sub.status = "active"
    sub.plan = "redeem"
    sub.current_period_end = expires_at
    sub.updated_at = datetime.utcnow().isoformat()

    await session.commit()

    duration_label = f"{rc.duration_days} days" if rc.duration_days else "lifetime"
    logger.info("Code %s redeemed by %s — premium until %s", code_str, email, expires_at or "forever")

    return {
        "success": True,
        "email": email,
        "duration": duration_label,
        "expires_at": expires_at,
        "message": f"🎉 Premium activated for {duration_label}{'!' if rc.duration_days else ' (lifetime)!'}",
    }
