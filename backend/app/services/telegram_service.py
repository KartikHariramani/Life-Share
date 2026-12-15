import asyncio
import httpx
import logging
import secrets
from datetime import datetime, timezone, timedelta
from typing import Optional, Dict, Any, Tuple
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.database import SessionLocal
from app.models.models import (
    MessageLog,
    User,
    Campaign,
    Registration,
    TelegramLinkToken,
    NotificationPreference,
)
from app.services.consent_service import consent_service
from app.services.audit_service import audit_service
from app.services.ollama_service import ollama_service
from app.services.ml_service import ml_service

logger = logging.getLogger(__name__)


def _ensure_aware_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def get_or_create_preferences(db: Session, user_id: str) -> NotificationPreference:
    prefs = db.query(NotificationPreference).filter(NotificationPreference.user_id == user_id).first()
    if not prefs:
        prefs = NotificationPreference(user_id=user_id)
        db.add(prefs)
        db.commit()
        db.refresh(prefs)
    return prefs


class TelegramService:
    def __init__(self):
        self.bot_token = settings.TELEGRAM_BOT_TOKEN
        self.base_url = f"https://api.telegram.org/bot{self.bot_token}" if self.bot_token else None
        self._is_polling = False
        self._last_update_id = 0

    async def get_bot_info(self) -> Optional[Dict[str, Any]]:
        if not self.base_url:
            return None
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                res = await client.get(f"{self.base_url}/getMe")
                if res.status_code == 200:
                    return res.json().get("result")
        except Exception as e:
            logger.error(f"Error checking Telegram Bot: {e}")
        return None

    async def send_raw_message_with_retry(
        self,
        chat_id: str | int,
        text: str,
        reply_markup: Optional[dict] = None,
        max_attempts: int = 3,
    ) -> Tuple[bool, Optional[str]]:
        """
        Send a message via Telegram Bot API with retry and backoff. Never fakes success.
        """
        if not self.base_url:
            return False, "TELEGRAM_BOT_TOKEN is not configured."
        if not chat_id:
            return False, "No Telegram chat_id linked."

        payload: Dict[str, Any] = {
            "chat_id": chat_id,
            "text": text,
            "parse_mode": "HTML",
        }
        if reply_markup:
            payload["reply_markup"] = reply_markup

        last_err: Optional[str] = None
        for attempt in range(1, max_attempts + 1):
            try:
                async with httpx.AsyncClient(timeout=6.0) as client:
                    resp = await client.post(f"{self.base_url}/sendMessage", json=payload)
                    if resp.status_code == 200:
                        return True, None
                    last_err = f"Telegram HTTP {resp.status_code}"
                    # Do not retry permanent 4xx errors (e.g. blocked by user / invalid chat)
                    if 400 <= resp.status_code < 500 and resp.status_code != 429:
                        break
            except Exception as e:
                last_err = str(e)
            if attempt < max_attempts:
                await asyncio.sleep(0.4 * attempt)

        logger.warning(f"Telegram delivery failed after {max_attempts} attempts: {last_err}")
        return False, last_err

    async def send_raw_message(self, chat_id: str | int, text: str, reply_markup: Optional[dict] = None) -> bool:
        ok, _ = await self.send_raw_message_with_retry(chat_id, text, reply_markup)
        return ok

    def create_link_token(self, db: Session, user_id: str, ttl_minutes: int = 10) -> TelegramLinkToken:
        # Invalidate previous unused tokens for this user
        db.query(TelegramLinkToken).filter(
            TelegramLinkToken.user_id == user_id,
            TelegramLinkToken.used == False,
        ).update({"used": True})

        tok = TelegramLinkToken(
            user_id=user_id,
            token=secrets.token_urlsafe(18),
            expires_at=datetime.now(timezone.utc) + timedelta(minutes=ttl_minutes),
            used=False,
        )
        db.add(tok)
        db.commit()
        db.refresh(tok)
        return tok

    def redeem_link_token(self, db: Session, token_str: str, chat_id: str) -> Tuple[bool, str, Optional[User]]:
        tok = db.query(TelegramLinkToken).filter(TelegramLinkToken.token == token_str.strip()).first()
        if not tok:
            return False, "Invalid linking token. Please generate a fresh link from Rakt Setu.", None
        if tok.used:
            return False, "This linking token has already been used. Please generate a new one in Rakt Setu.", None
        if _ensure_aware_utc(tok.expires_at) < datetime.now(timezone.utc):
            return False, "This linking token has expired. Please generate a new one in Rakt Setu.", None

        # Prevent duplicate linking of the same chat_id to another account
        existing_other = db.query(User).filter(
            User.telegram_chat_id == str(chat_id),
            User.id != tok.user_id,
        ).first()
        if existing_other:
            return False, "This Telegram account is already linked to another Rakt Setu account. Disconnect it first with /disconnect.", None

        user = db.query(User).filter(User.id == tok.user_id).first()
        if not user:
            return False, "Account no longer exists.", None

        user.telegram_chat_id = str(chat_id)
        tok.used = True
        get_or_create_preferences(db, user.id)
        db.commit()

        audit_service.log_event(
            db=db,
            action="telegram.linked",
            entity_type="user",
            entity_id=user.id,
            actor_id=user.id,
            actor_role=user.role,
            before_state=None,
            after_state={"telegram_linked": True},
        )
        return True, f"Your Rakt Setu account ({user.full_name}) is now securely linked to Telegram!", user

    def _is_preference_enabled(self, db: Session, user_id: str, message_type: str) -> bool:
        prefs = get_or_create_preferences(db, user_id)
        if "emergency" in message_type:
            return bool(prefs.emergency_alerts)
        if "reminder" in message_type:
            return bool(prefs.donation_reminders)
        if "request" in message_type:
            return bool(prefs.request_updates)
        return bool(prefs.campaign_notifications)

    async def send_mobilisation_message(
        self,
        db: Session,
        donor_id: str,
        message_type: str,
        campaign_id: Optional[str] = None,
        registration_id: Optional[str] = None,
        custom_content: Optional[str] = None,
        actor_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        Send a notification to a donor with consent gate, preference check, real retry, and honest logging.
        """
        # 1. Mandatory Consent Gate Check
        has_consent = consent_service.can_message(db, donor_id, campaign_id, message_type)
        if not has_consent:
            log_entry = MessageLog(
                registration_id=registration_id,
                donor_id=donor_id,
                campaign_id=campaign_id,
                channel="telegram",
                message_type=message_type,
                content="[Message blocked: No explicit consent granted by donor]",
                generated_by="consent_guard",
                delivery_status="skipped_no_consent",
            )
            db.add(log_entry)
            db.commit()
            db.refresh(log_entry)
            return {
                "success": False,
                "status": "skipped_no_consent",
                "message": "Message blocked because donor has not granted explicit communication consent.",
                "log_id": log_entry.id,
            }

        # 2. Check User Notification Preferences
        if not self._is_preference_enabled(db, donor_id, message_type):
            log_entry = MessageLog(
                registration_id=registration_id,
                donor_id=donor_id,
                campaign_id=campaign_id,
                channel="telegram",
                message_type=message_type,
                content="[Message skipped: Disabled in user notification preferences]",
                generated_by="preference_guard",
                delivery_status="skipped_preference",
            )
            db.add(log_entry)
            db.commit()
            db.refresh(log_entry)
            return {
                "success": False,
                "status": "skipped_preference",
                "message": "User has opted out of this notification category.",
                "log_id": log_entry.id,
            }

        # 3. Gather context
        donor = db.query(User).filter(User.id == donor_id).first()
        campaign = db.query(Campaign).filter(Campaign.id == campaign_id).first() if campaign_id else None
        registration = db.query(Registration).filter(Registration.id == registration_id).first() if registration_id else None

        slot_time = registration.slot_time if registration else "General Slot"
        language = donor.preferred_language if donor else "en"

        # 4. Generate message content
        if custom_content:
            content = custom_content
            generated_by = "custom_or_organizer"
        else:
            time_remaining = "Upcoming"
            if campaign and campaign.drive_date:
                try:
                    drive_dt = datetime.strptime(f"{campaign.drive_date} {campaign.start_time}", "%Y-%m-%d %H:%M")
                    delta = drive_dt - datetime.now()
                    time_remaining = f"{delta.days} days" if delta.days > 0 else f"{int(delta.total_seconds() / 3600)} hours"
                except Exception:
                    pass

            previous_response = "Checked in" if (registration and registration.qr_used) else "None"
            status = registration.status if registration else "unknown"

            msg_res = await ollama_service.generate_message(
                donor=donor,
                campaign=campaign,
                communication_stage=message_type,
                time_remaining=time_remaining,
                previous_response=previous_response,
                confirmation_status=status,
                slot_time=slot_time,
                preferred_language=language,
            )
            content = msg_res["content"]
            generated_by = msg_res["generated_by"]

        # 5. Inline keyboard
        inline_keyboard = []
        if registration_id and message_type in ["registration_confirmation", "slot_confirmation", "t_minus_1_reminder", "t_minus_3_reminder"]:
            inline_keyboard.append([
                {"text": "Confirm Attendance", "callback_data": f"confirm_{registration_id}"},
                {"text": "Cancel Slot", "callback_data": f"cancel_{registration_id}"},
            ])
        reply_markup = {"inline_keyboard": inline_keyboard} if inline_keyboard else None

        # 6. Real delivery attempt (never simulated)
        chat_id = donor.telegram_chat_id if donor else None
        if not self.base_url:
            delivery_status = "not_configured"
            sent_ok = False
        elif not chat_id:
            delivery_status = "not_linked"
            sent_ok = False
        else:
            sent_ok, _ = await self.send_raw_message_with_retry(chat_id, content, reply_markup)
            delivery_status = "delivered" if sent_ok else "failed"

        # 7. Record Message Log
        log_entry = MessageLog(
            registration_id=registration_id,
            donor_id=donor_id,
            campaign_id=campaign_id,
            channel="telegram",
            message_type=message_type,
            content=content,
            generated_by=generated_by,
            delivery_status=delivery_status,
        )
        db.add(log_entry)
        db.commit()
        db.refresh(log_entry)

        audit_service.log_event(
            db=db,
            action="reminder.sent" if "reminder" in message_type else "notification.sent",
            entity_type="message",
            entity_id=log_entry.id,
            actor_id=actor_id or "system",
            actor_role="system",
            before_state=None,
            after_state={
                "donor_id": donor_id,
                "message_type": message_type,
                "delivery_status": delivery_status,
                "generated_by": generated_by,
            },
        )

        return {
            "success": sent_ok,
            "status": delivery_status,
            "message_type": message_type,
            "content": content,
            "generated_by": generated_by,
            "log_id": log_entry.id,
        }

    async def handle_incoming_update(self, update: Dict[str, Any]):
        """
        Process incoming Telegram update (Message or Callback Query) securely.
        """
        from app.services.queue_service import queue_engine

        db = SessionLocal()
        try:
            if "message" in update:
                msg = update["message"]
                chat_id = str(msg["chat"]["id"])
                user_first_name = msg.get("from", {}).get("first_name", "Friend")
                text = (msg.get("text") or "").strip()

                linked_user = db.query(User).filter(User.telegram_chat_id == chat_id).first()

                # /start [optional_token]
                if text.startswith("/start"):
                    parts = text.split(maxsplit=1)
                    if len(parts) > 1 and parts[1].strip():
                        ok, msg_text, linked_user = self.redeem_link_token(db, parts[1], chat_id)
                        await self.send_raw_message(
                            chat_id,
                            f"{'✅' if ok else '⚠️'} <b>Rakt Setu Account Linking</b>\n\n{msg_text}\n\nUse /help to view all commands.",
                        )
                        return

                    welcome = (
                        f"👋 <b>Welcome to Rakt Setu, {user_first_name}!</b>\n"
                        f"<i>“Connecting Lives, One Drop at a Time”</i>\n\n"
                        + (
                            f"✅ Linked to your Rakt Setu account.\n\n"
                            if linked_user
                            else "ℹ️ Your Telegram is not yet linked to a Rakt Setu account.\n"
                            "Log into Rakt Setu, open your Dashboard → <b>Connect Telegram</b>, and tap the link (or send <code>/connect &lt;token&gt;</code>).\n\n"
                        )
                        + "<b>Commands:</b>\n"
                        "/status — Connection &amp; registration summary\n"
                        "/connect — Link your Rakt Setu account\n"
                        "/disconnect — Unlink your Telegram account\n"
                        "/notifications — View notification preferences\n"
                        "/stop — Pause all Telegram alerts\n"
                        "/drives — View verified upcoming drives\n"
                        "/help — Show command guide"
                    )
                    await self.send_raw_message(chat_id, welcome)
                    return

                if text.startswith("/connect"):
                    parts = text.split(maxsplit=1)
                    if len(parts) < 2 or not parts[1].strip():
                        await self.send_raw_message(
                            chat_id,
                            "🔗 <b>How to Connect Rakt Setu</b>\n\n"
                            "1. Sign in to the Rakt Setu web app.\n"
                            "2. Open your Dashboard and click <b>Connect Telegram</b>.\n"
                            "3. Tap the generated button, or paste <code>/connect &lt;token&gt;</code> here.",
                        )
                        return
                    ok, msg_text, _ = self.redeem_link_token(db, parts[1], chat_id)
                    await self.send_raw_message(chat_id, f"{'✅' if ok else '⚠️'} {msg_text}")
                    return

                if text == "/disconnect":
                    if not linked_user:
                        await self.send_raw_message(chat_id, "ℹ️ This Telegram account is not currently linked to any Rakt Setu profile.")
                        return
                    linked_user.telegram_chat_id = None
                    db.commit()
                    audit_service.log_event(
                        db=db,
                        action="telegram.disconnected",
                        entity_type="user",
                        entity_id=linked_user.id,
                        actor_id=linked_user.id,
                        actor_role=linked_user.role,
                        before_state=None,
                        after_state={"via": "telegram_command"},
                    )
                    await self.send_raw_message(chat_id, "✅ Your Telegram account has been disconnected from Rakt Setu.")
                    return

                if text == "/status":
                    if not linked_user:
                        await self.send_raw_message(
                            chat_id,
                            "🔒 <b>Not Connected</b>\nSign in to Rakt Setu and click <b>Connect Telegram</b> to link your account.",
                        )
                        return
                    prefs = get_or_create_preferences(db, linked_user.id)
                    active_regs = (
                        db.query(Registration)
                        .filter(
                            Registration.donor_id == linked_user.id,
                            Registration.status.in_(["confirmed", "registered", "waitlisted"]),
                        )
                        .all()
                    )
                    summary = (
                        f"📋 <b>Rakt Setu Connection Status</b>\n\n"
                        f"• <b>Status:</b> Connected\n"
                        f"• <b>Role:</b> {linked_user.role.title()}\n"
                        f"• <b>Active Registrations:</b> {len(active_regs)}\n"
                        f"• <b>Campaign Alerts:</b> {'On' if prefs.campaign_notifications else 'Off'}\n"
                        f"• <b>Donation Reminders:</b> {'On' if prefs.donation_reminders else 'Off'}\n"
                    )
                    if active_regs:
                        first_reg = active_regs[0]
                        camp = db.query(Campaign).filter(Campaign.id == first_reg.campaign_id).first()
                        summary += (
                            f"\n<b>Next Slot:</b> {camp.name if camp else 'Drive'} — {first_reg.slot_time} "
                            f"({first_reg.status.upper()})"
                        )
                    await self.send_raw_message(chat_id, summary)
                    return

                if text == "/notifications":
                    if not linked_user:
                        await self.send_raw_message(chat_id, "🔒 Please link your Rakt Setu account first using /connect.")
                        return
                    prefs = get_or_create_preferences(db, linked_user.id)
                    msg_txt = (
                        "🔔 <b>Your Notification Preferences</b>\n\n"
                        f"• Emergency Alerts: {'✅ On' if prefs.emergency_alerts else '⏸️ Off'}\n"
                        f"• Campaign Notifications: {'✅ On' if prefs.campaign_notifications else '⏸️ Off'}\n"
                        f"• Donation Reminders: {'✅ On' if prefs.donation_reminders else '⏸️ Off'}\n"
                        f"• Request Updates: {'✅ On' if prefs.request_updates else '⏸️ Off'}\n\n"
                        "Manage these anytime in your Rakt Setu Dashboard or send /stop to pause all alerts."
                    )
                    await self.send_raw_message(chat_id, msg_txt)
                    return

                if text == "/stop":
                    if not linked_user:
                        await self.send_raw_message(chat_id, "ℹ️ Your Telegram account is not linked to Rakt Setu.")
                        return
                    prefs = get_or_create_preferences(db, linked_user.id)
                    prefs.emergency_alerts = False
                    prefs.campaign_notifications = False
                    prefs.donation_reminders = False
                    prefs.request_updates = False
                    db.commit()
                    await self.send_raw_message(
                        chat_id,
                        "⏸️ All Rakt Setu Telegram notifications have been paused. You can re-enable them anytime in your Rakt Setu dashboard.",
                    )
                    return

                if text == "/drives":
                    campaigns = db.query(Campaign).filter(Campaign.status.in_(["live", "approved"])).all()
                    if not campaigns:
                        await self.send_raw_message(chat_id, "ℹ️ No live blood donation drives are scheduled right now.")
                        return
                    drives_msg = "🩸 <b>Active Verified Blood Donation Drives:</b>\n\n"
                    for c in campaigns[:5]:
                        drives_msg += f"• <b>{c.name}</b>\n  📅 {c.drive_date} | ⏰ {c.start_time}-{c.end_time}\n  📍 {c.venue}\n\n"
                    await self.send_raw_message(chat_id, drives_msg)
                    return

                # Default /help
                help_text = (
                    "🩸 <b>Rakt Setu Bot Help</b>\n\n"
                    "/start — Welcome &amp; overview\n"
                    "/connect &lt;token&gt; — Link your Rakt Setu account\n"
                    "/disconnect — Unlink Telegram from your account\n"
                    "/status — View connection &amp; active slot summary\n"
                    "/notifications — View alert preferences\n"
                    "/stop — Pause all Telegram notifications\n"
                    "/drives — View verified upcoming drives\n"
                    "/help — Show this message"
                )
                await self.send_raw_message(chat_id, help_text)

            elif "callback_query" in update:
                cb = update["callback_query"]
                chat_id = str(cb["from"]["id"])
                data = cb.get("data", "")
                cb_id = cb["id"]

                try:
                    async with httpx.AsyncClient(timeout=3.0) as client:
                        await client.post(f"{self.base_url}/answerCallbackQuery", json={"callback_query_id": cb_id})
                except Exception:
                    pass

                linked_user = db.query(User).filter(User.telegram_chat_id == chat_id).first()
                if not linked_user:
                    await self.send_raw_message(chat_id, "🔒 Please link your Rakt Setu account first.")
                    return

                if data.startswith("confirm_"):
                    reg_id = data.replace("confirm_", "")
                    reg = db.query(Registration).filter(Registration.id == reg_id, Registration.donor_id == linked_user.id).first()
                    if reg:
                        reg.status = "confirmed"
                        score, explanation, _ = ml_service.predict_score(reg, linked_user, reg.campaign)
                        reg.predicted_attendance_score = score
                        reg.prediction_explanation = explanation
                        db.commit()
                        await self.send_raw_message(chat_id, f"✅ <b>Attendance Confirmed!</b>\nYour slot for <b>{reg.slot_time}</b> is confirmed.")
                elif data.startswith("cancel_"):
                    reg_id = data.replace("cancel_", "")
                    reg = db.query(Registration).filter(Registration.id == reg_id, Registration.donor_id == linked_user.id).first()
                    if reg:
                        camp_id = reg.campaign_id
                        slot_time = reg.slot_time
                        reg.status = "cancelled"
                        reg.predicted_attendance_score = 0.05
                        db.commit()
                        await self.send_raw_message(chat_id, f"❌ <b>Slot Cancelled</b>\nYour slot for {slot_time} has been released.")
                        await queue_engine.rebalance_and_promote(db, camp_id, slot_time, actor_id=linked_user.id)

        except Exception as e:
            logger.error(f"Error processing Telegram update: {e}", exc_info=True)
        finally:
            db.close()

    async def start_polling_loop(self):
        if not self.base_url:
            return
        self._is_polling = True
        logger.info(f"Telegram Bot Polling Worker started for @{settings.TELEGRAM_BOT_USERNAME}")
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                await client.post(f"{self.base_url}/deleteWebhook")
        except Exception:
            pass

        while self._is_polling:
            try:
                async with httpx.AsyncClient(timeout=12.0) as client:
                    resp = await client.get(
                        f"{self.base_url}/getUpdates",
                        params={"offset": self._last_update_id + 1, "timeout": 8},
                    )
                    if resp.status_code == 200:
                        for update in resp.json().get("result", []):
                            self._last_update_id = update["update_id"]
                            await self.handle_incoming_update(update)
            except Exception:
                await asyncio.sleep(2.0)
            await asyncio.sleep(0.5)

    def stop_polling(self):
        self._is_polling = False


telegram_service = TelegramService()
