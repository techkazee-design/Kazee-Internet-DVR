"""
Stripe payment routes for Kazee Premium subscriptions.

Environment variables required:
  STRIPE_SECRET_KEY       — sk_test_... or sk_live_...
  STRIPE_PUBLISHABLE_KEY  — pk_test_... or pk_live_...
  STRIPE_WEBHOOK_SECRET   — whsec_... (from Stripe dashboard → Webhooks)
  STRIPE_MONTHLY_PRICE_ID — price_... (Monthly plan price ID)
  STRIPE_YEARLY_PRICE_ID  — price_... (Yearly plan price ID)
  APP_URL                 — https://your-railway-domain.up.railway.app
"""

import logging
import os
from datetime import datetime
from typing import Annotated

import stripe
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from database.db import get_session, AsyncSessionLocal
from database.models import Subscription

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/payments", tags=["payments"])

# ── Stripe config ─────────────────────────────────────────────────────────────
# Read lazily so Railway env vars are available at request time
def _stripe_key():
    key = os.getenv("STRIPE_SECRET_KEY", "")
    if key:
        stripe.api_key = key
    return key

def _get(var: str) -> str:
    return os.getenv(var, "")


# ── Schemas ───────────────────────────────────────────────────────────────────

class CheckoutRequest(BaseModel):
    email: str
    plan: str   # "monthly" | "yearly"


class SubscriptionStatus(BaseModel):
    email: str
    is_premium: bool
    plan: str | None
    status: str
    current_period_end: str | None


# ── Helpers ───────────────────────────────────────────────────────────────────

async def _get_or_create_sub(session: AsyncSession, email: str) -> Subscription:
    result = await session.execute(select(Subscription).where(Subscription.email == email))
    sub = result.scalar_one_or_none()
    if sub is None:
        sub = Subscription(email=email, status="inactive", is_premium=False)
        session.add(sub)
        await session.commit()
        await session.refresh(sub)
    return sub


# ── Routes ────────────────────────────────────────────────────────────────────

@router.get("/debug-env")
async def debug_env():
    """Check which env vars are set (values hidden)."""
    from cookies import get_cookies_path
    from pathlib import Path as _Path
    cookies_path = get_cookies_path()
    cookies_ok = bool(cookies_path and _Path(cookies_path).exists())
    import os as _os
    db_url = _os.getenv("DATABASE_URL", "")
    return {
        "STRIPE_SECRET_KEY":        "✅ set" if os.getenv("STRIPE_SECRET_KEY") else "❌ missing",
        "STRIPE_PUBLISHABLE_KEY":   "✅ set" if os.getenv("STRIPE_PUBLISHABLE_KEY") else "❌ missing",
        "STRIPE_WEBHOOK_SECRET":    "✅ set" if os.getenv("STRIPE_WEBHOOK_SECRET") else "❌ missing",
        "STRIPE_MONTHLY_PRICE_ID":  os.getenv("STRIPE_MONTHLY_PRICE_ID", "❌ missing"),
        "STRIPE_YEARLY_PRICE_ID":   os.getenv("STRIPE_YEARLY_PRICE_ID", "❌ missing"),
        "APP_URL":                  os.getenv("APP_URL", "❌ missing"),
        "YOUTUBE_COOKIES":          "✅ set" if os.getenv("YOUTUBE_COOKIES") else "❌ missing",
        "DVR_COOKIES_FILE":         os.getenv("DVR_COOKIES_FILE", "❌ missing"),
        "cookies_resolved":         f"✅ {cookies_path}" if cookies_ok else "❌ no valid cookies.txt found",
        "DATABASE_URL":             "✅ PostgreSQL" if "postgres" in db_url else ("✅ SQLite" if db_url else "❌ missing (using default SQLite)"),
    }


@router.get("/config")
async def get_config():
    """Return public Stripe key to the frontend."""
    return {"publishable_key": _get("STRIPE_PUBLISHABLE_KEY")}


@router.post("/create-checkout")
async def create_checkout(
    req: CheckoutRequest,
    session: Annotated[AsyncSession, Depends(get_session)],
):
    secret_key = _stripe_key()
    if not secret_key:
        raise HTTPException(status_code=503, detail="Stripe not configured. Set STRIPE_SECRET_KEY.")

    price_id = _get("STRIPE_MONTHLY_PRICE_ID") if req.plan == "monthly" else _get("STRIPE_YEARLY_PRICE_ID")
    if not price_id or not price_id.startswith("price_"):
        # Fallback: if yearly not configured, use monthly price
        fallback = _get("STRIPE_MONTHLY_PRICE_ID")
        if fallback and fallback.startswith("price_"):
            price_id = fallback
            logger.warning("Yearly price not configured, falling back to monthly price")
        else:
            raise HTTPException(
                status_code=503,
                detail=f"Stripe price ID for '{req.plan}' not configured. Set STRIPE_MONTHLY_PRICE_ID or STRIPE_YEARLY_PRICE_ID in Railway Variables."
            )

    app_url = _get("APP_URL") or "http://127.0.0.1:8000"
    sub = await _get_or_create_sub(session, req.email)

    try:
        if sub.stripe_customer_id:
            customer_id = sub.stripe_customer_id
        else:
            customer = stripe.Customer.create(email=req.email)
            customer_id = customer.id
            sub.stripe_customer_id = customer_id
            await session.commit()

        checkout = stripe.checkout.Session.create(
            customer=customer_id,
            payment_method_types=["card"],
            line_items=[{"price": price_id, "quantity": 1}],
            mode="subscription",
            success_url=f"{app_url}/payment/success?session_id={{CHECKOUT_SESSION_ID}}",
            cancel_url=f"{app_url}/payment/cancel",
            metadata={"email": req.email, "plan": req.plan},
        )
        return {"checkout_url": checkout.url, "session_id": checkout.id}

    except stripe.StripeError as e:
        logger.exception("Stripe error: %s", e)
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/status")
async def get_status(
    email: str,
    session: Annotated[AsyncSession, Depends(get_session)],
):
    """Check premium status for an email address."""
    result = await session.execute(select(Subscription).where(Subscription.email == email))
    sub = result.scalar_one_or_none()
    if sub is None:
        return SubscriptionStatus(email=email, is_premium=False, plan=None, status="inactive", current_period_end=None)
    return SubscriptionStatus(
        email=sub.email,
        is_premium=sub.is_premium,
        plan=sub.plan,
        status=sub.status,
        current_period_end=sub.current_period_end,
    )


@router.post("/cancel")
async def cancel_subscription(
    body: dict,
    session: Annotated[AsyncSession, Depends(get_session)],
):
    """Cancel a subscription at period end."""
    email = body.get("email")
    if not email:
        raise HTTPException(status_code=400, detail="email required")

    result = await session.execute(select(Subscription).where(Subscription.email == email))
    sub = result.scalar_one_or_none()
    if not sub or not sub.stripe_subscription_id:
        raise HTTPException(status_code=404, detail="No active subscription found")

    try:
        stripe.Subscription.modify(sub.stripe_subscription_id, cancel_at_period_end=True)
        sub.status = "cancelling"
        sub.updated_at = datetime.utcnow().isoformat()
        await session.commit()
        return {"message": "Subscription will cancel at period end"}
    except stripe.StripeError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/webhook")
async def stripe_webhook(request: Request):
    """
    Stripe sends events here when payments succeed/fail/subscriptions change.
    Must be registered in Stripe Dashboard → Webhooks.
    """
    payload = await request.body()
    sig_header = request.headers.get("stripe-signature", "")
    webhook_secret = _get("STRIPE_WEBHOOK_SECRET")

    try:
        event = stripe.Webhook.construct_event(payload, sig_header, webhook_secret)
    except stripe.errors.SignatureVerificationError:
        raise HTTPException(status_code=400, detail="Invalid webhook signature")
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

    async with AsyncSessionLocal() as session:
        await _handle_event(session, event)

    return {"status": "ok"}


async def _handle_event(session: AsyncSession, event: dict):
    """Process Stripe webhook events."""
    etype = event["type"]
    data  = event["data"]["object"]

    logger.info("Stripe event: %s", etype)

    if etype == "checkout.session.completed":
        email = data.get("metadata", {}).get("email") or data.get("customer_details", {}).get("email")
        plan  = data.get("metadata", {}).get("plan", "monthly")
        stripe_sub_id = data.get("subscription")

        if not email:
            return

        # Fetch subscription details from Stripe
        period_end = None
        if stripe_sub_id:
            try:
                stripe_sub = stripe.Subscription.retrieve(stripe_sub_id)
                period_end = datetime.fromtimestamp(stripe_sub["current_period_end"]).isoformat()
            except Exception:
                pass

        result = await session.execute(select(Subscription).where(Subscription.email == email))
        sub = result.scalar_one_or_none()
        if sub is None:
            sub = Subscription(email=email)
            session.add(sub)

        sub.stripe_subscription_id = stripe_sub_id
        sub.plan = plan
        sub.status = "active"
        sub.is_premium = True
        sub.current_period_end = period_end
        sub.updated_at = datetime.utcnow().isoformat()
        await session.commit()
        logger.info("Premium activated for %s (%s)", email, plan)

    elif etype in ("customer.subscription.deleted", "customer.subscription.updated"):
        stripe_sub_id = data.get("id")
        status = data.get("status")  # active, past_due, canceled, etc.

        result = await session.execute(
            select(Subscription).where(Subscription.stripe_subscription_id == stripe_sub_id)
        )
        sub = result.scalar_one_or_none()
        if sub:
            sub.status = status
            sub.is_premium = status == "active"
            if data.get("current_period_end"):
                sub.current_period_end = datetime.fromtimestamp(data["current_period_end"]).isoformat()
            sub.updated_at = datetime.utcnow().isoformat()
            await session.commit()
            logger.info("Subscription %s → %s for %s", stripe_sub_id, status, sub.email)

    elif etype == "invoice.payment_failed":
        customer_id = data.get("customer")
        result = await session.execute(
            select(Subscription).where(Subscription.stripe_customer_id == customer_id)
        )
        sub = result.scalar_one_or_none()
        if sub:
            sub.status = "past_due"
            sub.is_premium = False
            sub.updated_at = datetime.utcnow().isoformat()
            await session.commit()
            logger.warning("Payment failed for customer %s", customer_id)
