from typing import Optional
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.config import settings
from app.models.models import User, PushSubscription
from app.api.auth import get_current_user

router = APIRouter(prefix="/push", tags=["Web Push Notifications"])


class PushKeys(BaseModel):
    p256dh: str = Field(..., min_length=10)
    auth: str = Field(..., min_length=6)


class PushSubscribeRequest(BaseModel):
    endpoint: str = Field(..., min_length=10)
    keys: PushKeys


class PushUnsubscribeRequest(BaseModel):
    endpoint: str = Field(..., min_length=10)


@router.get("/status")
def get_push_status():
    configured = bool(settings.VAPID_PUBLIC_KEY and settings.VAPID_PRIVATE_KEY)
    return {
        "configured": configured,
        "has_public_key": bool(settings.VAPID_PUBLIC_KEY),
        "message": (
            "Web Push is configured with VAPID keys."
            if configured
            else "VAPID keys are not configured. Subscriptions can be stored, but real browser push delivery requires VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY."
        ),
    }


@router.get("/vapid-public-key")
def get_vapid_public_key():
    if not settings.VAPID_PUBLIC_KEY:
        return {"configured": False, "public_key": None}
    return {"configured": True, "public_key": settings.VAPID_PUBLIC_KEY}


@router.post("/subscribe")
def subscribe_push(
    payload: PushSubscribeRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    existing = db.query(PushSubscription).filter(PushSubscription.endpoint == payload.endpoint).first()
    if existing:
        existing.user_id = current_user.id
        existing.p256dh = payload.keys.p256dh
        existing.auth = payload.keys.auth
        existing.is_active = True
        existing.updated_at = datetime.now(timezone.utc)
        db.commit()
        return {"status": "updated", "subscription_id": existing.id}

    sub = PushSubscription(
        user_id=current_user.id,
        endpoint=payload.endpoint,
        p256dh=payload.keys.p256dh,
        auth=payload.keys.auth,
        is_active=True,
    )
    db.add(sub)
    db.commit()
    db.refresh(sub)
    return {"status": "subscribed", "subscription_id": sub.id}


@router.post("/unsubscribe")
def unsubscribe_push(
    payload: PushUnsubscribeRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    sub = db.query(PushSubscription).filter(
        PushSubscription.endpoint == payload.endpoint,
        PushSubscription.user_id == current_user.id,
    ).first()
    if not sub:
        raise HTTPException(status_code=404, detail="Subscription not found.")
    sub.is_active = False
    sub.updated_at = datetime.now(timezone.utc)
    db.commit()
    return {"status": "unsubscribed"}


@router.get("/my-subscriptions")
def get_my_subscriptions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    subs = db.query(PushSubscription).filter(
        PushSubscription.user_id == current_user.id,
        PushSubscription.is_active == True,
    ).all()
    return {
        "active_count": len(subs),
        "subscriptions": [
            {"id": s.id, "created_at": s.created_at, "is_active": s.is_active}
            for s in subs
        ],
    }
