import uuid
from datetime import datetime, timezone
from sqlalchemy.orm import Session
from app.models.models import User
from app.core.security import get_password_hash

def seed_database(db: Session):
    """
    Populate realistic, high-fidelity DEMO data for Rakt Setu evaluation.
    """
    # Check if already seeded
    existing_admin = db.query(User).filter(User.email == "admin@lifeshare.org").first()
    if existing_admin:
        return

    now = datetime.now(timezone.utc)

    # 1. Create Core Users
    admin_user = User(
        id=str(uuid.uuid4()),
        email="admin@lifeshare.org",
        hashed_password=get_password_hash("admin123"),
        role="admin",
        full_name="Dr. Rajesh Sharma",
        phone="+91 98230 11223",
        telegram_chat_id="100001",
        preferred_language="en",
        previous_donations_count=12
    )

    organizer_user = User(
        id=str(uuid.uuid4()),
        email="organizer@lifeshare.org",
        hashed_password=get_password_hash("organizer123"),
        role="organizer",
        full_name="Prof. Sunita Deshmukh",
        phone="+91 98220 44556",
        telegram_chat_id="100002",
        preferred_language="en",
        previous_donations_count=8
    )

    volunteer_user = User(
        id=str(uuid.uuid4()),
        email="volunteer@lifeshare.org",
        hashed_password=get_password_hash("volunteer123"),
        role="volunteer",
        full_name="Arjun Verma",
        phone="+91 98110 77889",
        telegram_chat_id="100003",
        preferred_language="en",
        previous_donations_count=3
    )

    all_users = [admin_user, organizer_user, volunteer_user]
    for u in all_users:
        db.add(u)
    db.commit()

    print("Rakt Setu base accounts seeded successfully (admin, organizer, volunteer).")

