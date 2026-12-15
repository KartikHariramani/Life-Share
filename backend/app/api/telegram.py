from typing import Optional, List
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.database import get_db
from app.models.models import Registration, MessageLog, User
from app.schemas.schemas import MessageResponse
from app.api.auth import get_current_user, get_current_organizer
from app.services.telegram_service import telegram_service, get_or_create_preferences
from app.services.audit_service import audit_service

router = APIRouter(prefix="/telegram", tags=["Telegram Bot"])


class NotificationPreferencesUpdate(BaseModel):
    emergency_alerts: Optional[bool] = None
    campaign_notifications: Optional[bool] = None
    donation_reminders: Optional[bool] = None
    request_updates: Optional[bool] = None


@router.get("/bot-status")
async def get_bot_status():
    """
    Check active status of the configured Telegram Bot (never exposes bot token).
    """
    default_username = settings.TELEGRAM_BOT_USERNAME.lstrip("@") or "raktsetuubot"
    info = await telegram_service.get_bot_info()
    if info:
        uname = info.get("username", default_username)
        return {
            "online": True,
            "configured": True,
            "bot_name": info.get("first_name", "Rakt Setu"),
            "username": f"@{uname}",
            "bot_id": info.get("id"),
            "link": f"https://t.me/{uname}",
        }
    return {
        "online": False,
        "configured": bool(settings.TELEGRAM_BOT_TOKEN),
        "bot_name": "Rakt Setu Bot",
        "username": f"@{default_username}",
        "link": f"https://t.me/{default_username}",
    }


@router.get("/connection-status")
async def get_connection_status(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    prefs = get_or_create_preferences(db, current_user.id)
    default_username = settings.TELEGRAM_BOT_USERNAME.lstrip("@") or "raktsetuubot"
    return {
        "connected": bool(current_user.telegram_chat_id),
        "bot_configured": bool(settings.TELEGRAM_BOT_TOKEN),
        "bot_username": f"@{default_username}",
        "bot_link": f"https://t.me/{default_username}",
        "preferences": {
            "emergency_alerts": prefs.emergency_alerts,
            "campaign_notifications": prefs.campaign_notifications,
            "donation_reminders": prefs.donation_reminders,
            "request_updates": prefs.request_updates,
        },
    }


@router.post("/link-token")
def generate_telegram_link_token(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Generate a short-lived, single-use token to securely link the authenticated user's Telegram account.
    """
    tok = telegram_service.create_link_token(db, current_user.id, ttl_minutes=10)
    bot_username = settings.TELEGRAM_BOT_USERNAME.lstrip("@") or "raktsetuubot"
    return {
        "token": tok.token,
        "expires_at": tok.expires_at.isoformat(),
        "bot_username": f"@{bot_username}",
        "deep_link": f"https://t.me/{bot_username}?start={tok.token}",
    }


@router.post("/disconnect")
def disconnect_telegram(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    current_user.telegram_chat_id = None
    db.commit()
    audit_service.log_event(
        db=db,
        action="telegram.disconnected",
        entity_type="user",
        entity_id=current_user.id,
        actor_id=current_user.id,
        actor_role=current_user.role,
        before_state=None,
        after_state={"via": "web_dashboard"},
    )
    return {"connected": False, "message": "Telegram account disconnected."}


@router.get("/preferences")
def get_preferences(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    prefs = get_or_create_preferences(db, current_user.id)
    return {
        "emergency_alerts": prefs.emergency_alerts,
        "campaign_notifications": prefs.campaign_notifications,
        "donation_reminders": prefs.donation_reminders,
        "request_updates": prefs.request_updates,
    }


@router.put("/preferences")
def update_preferences(
    payload: NotificationPreferencesUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    prefs = get_or_create_preferences(db, current_user.id)
    if payload.emergency_alerts is not None:
        prefs.emergency_alerts = payload.emergency_alerts
    if payload.campaign_notifications is not None:
        prefs.campaign_notifications = payload.campaign_notifications
    if payload.donation_reminders is not None:
        prefs.donation_reminders = payload.donation_reminders
    if payload.request_updates is not None:
        prefs.request_updates = payload.request_updates
    prefs.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(prefs)
    return {
        "emergency_alerts": prefs.emergency_alerts,
        "campaign_notifications": prefs.campaign_notifications,
        "donation_reminders": prefs.donation_reminders,
        "request_updates": prefs.request_updates,
    }


@router.post("/test-notification")
async def send_test_notification(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not current_user.telegram_chat_id:
        raise HTTPException(status_code=400, detail="Please connect your Telegram account first.")
    ok, err = await telegram_service.send_raw_message_with_retry(
        current_user.telegram_chat_id,
        "🩸 <b>Rakt Setu Test Alert</b>\n\nYour Telegram notifications are active and connected.",
    )
    if not ok:
        raise HTTPException(status_code=502, detail=f"Telegram delivery failed: {err}")
    return {"delivered": True, "message": "Test notification delivered to your Telegram."}


@router.post("/webhook")
async def telegram_webhook(request: Request):
    """
    Handle incoming Telegram Bot updates via Webhook with secret token validation.
    """
    if settings.TELEGRAM_WEBHOOK_SECRET:
        header_secret = request.headers.get("X-Telegram-Bot-Api-Secret-Token", "")
        if header_secret != settings.TELEGRAM_WEBHOOK_SECRET:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid Telegram webhook secret.")

    data = await request.json()
    import asyncio
    asyncio.create_task(telegram_service.handle_incoming_update(data))
    return {"status": "ok"}


@router.post("/send-reminder/{registration_id}")
async def send_reminder(
    registration_id: str,
    reminder_type: str = "t_minus_1_reminder",
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_organizer),
):
    reg = db.query(Registration).filter(Registration.id == registration_id).first()
    if not reg:
        raise HTTPException(status_code=404, detail="Registration not found")

    res = await telegram_service.send_mobilisation_message(
        db=db,
        donor_id=reg.donor_id,
        message_type=reminder_type,
        campaign_id=reg.campaign_id,
        registration_id=reg.id,
        actor_id=current_user.id,
    )

    if res.get("success"):
        reg.reminder_stage = "t_minus_1" if "1" in reminder_type else "t_minus_3"
        db.commit()

    return res


@router.get("/logs", response_model=List[MessageResponse])
def get_message_logs(
    campaign_id: Optional[str] = None,
    donor_id: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(MessageLog)
    if current_user.role == "donor":
        query = query.filter(MessageLog.donor_id == current_user.id)
    elif current_user.role not in ("admin", "organizer"):
        raise HTTPException(status_code=403, detail="Insufficient permissions to view message logs.")
    else:
        if campaign_id:
            query = query.filter(MessageLog.campaign_id == campaign_id)
        if donor_id:
            query = query.filter(MessageLog.donor_id == donor_id)

    return query.order_by(MessageLog.sent_at.desc()).limit(100).all()
