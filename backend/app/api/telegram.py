from typing import Dict, Any, Optional, List
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.models import Registration, MessageLog, User
from app.schemas.schemas import MessageResponse
from app.api.auth import get_current_user, get_current_organizer
from app.services.telegram_service import telegram_service
from app.services.queue_service import queue_engine
from app.services.audit_service import audit_service
from app.services.ml_service import ml_service

router = APIRouter(prefix="/telegram", tags=["Telegram Bot"])

@router.get("/bot-status")
async def get_bot_status():
    """
    Check active status of the configured Telegram Bot.
    """
    from app.core.config import settings
    default_username = settings.TELEGRAM_BOT_USERNAME.lstrip("@") or "rakt_setu_bot"
    info = await telegram_service.get_bot_info()
    if info:
        uname = info.get("username", default_username)
        return {
            "online": True,
            "bot_name": info.get("first_name", "Rakt Setu"),
            "username": f"@{uname}",
            "bot_id": info.get("id"),
            "link": f"https://t.me/{uname}"
        }
    return {
        "online": False,
        "bot_name": "Rakt Setu Bot",
        "username": f"@{default_username}",
        "link": f"https://t.me/{default_username}"
    }

@router.post("/webhook")
async def telegram_webhook(request: Request, db: Session = Depends(get_db)):
    """
    Handle incoming Telegram Bot updates via Webhook (both messages and callback queries).
    """
    data = await request.json()
    
    # Process asynchronously to return 200 OK immediately
    import asyncio
    asyncio.create_task(telegram_service.handle_incoming_update(data))
    
    return {"status": "ok"}

@router.post("/send-reminder/{registration_id}")
async def send_reminder(
    registration_id: str,
    reminder_type: str = "t_minus_1_reminder",
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_organizer)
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
        actor_id=current_user.id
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
    current_user: User = Depends(get_current_user)
):
    query = db.query(MessageLog)
    if current_user.role == "donor":
        query = query.filter(MessageLog.donor_id == current_user.id)
    else:
        if campaign_id:
            query = query.filter(MessageLog.campaign_id == campaign_id)
        if donor_id:
            query = query.filter(MessageLog.donor_id == donor_id)
            
    logs = query.order_by(MessageLog.sent_at.desc()).limit(100).all()
    return logs
