import logging
from datetime import datetime, timezone
from typing import Iterable, Optional

from sqlalchemy.orm import Session

from infrastructure.models.notification import Notification
from infrastructure.models.role import Role
from infrastructure.models.subscription import Subscription
from infrastructure.models.user_role import UserRole

logger = logging.getLogger(__name__)


class NotificationService:
    """
    Minimal notifications service (DB-backed).

    This service only writes to the `notification` table. Delivery is via polling
    (frontend fetches `/notifications`).
    """

    def __init__(self, session: Session):
        self.session = session

    def notify_user(
        self,
        user_id: int,
        type: str,
        title: str,
        body: str,
        ref_entity: Optional[str] = None,
        ref_id: Optional[str] = None,
    ) -> Notification:
        noti = Notification(
            user_id=user_id,
            type=type,
            title=title,
            body=body,
            ref_entity=ref_entity,
            ref_id=ref_id,
            is_read=False,
            created_at=datetime.now(timezone.utc),
        )
        self.session.add(noti)
        return noti

    def notify_users(
        self,
        user_ids: Iterable[int],
        type: str,
        title: str,
        body: str,
        ref_entity: Optional[str] = None,
        ref_id: Optional[str] = None,
    ) -> int:
        count = 0
        for uid in user_ids:
            if not uid:
                continue
            self.notify_user(
                user_id=uid,
                type=type,
                title=title,
                body=body,
                ref_entity=ref_entity,
                ref_id=ref_id,
            )
            count += 1
        return count

    def notify_role(
        self,
        role_code: str,
        type: str,
        title: str,
        body: str,
        ref_entity: Optional[str] = None,
        ref_id: Optional[str] = None,
    ) -> int:
        # Get all user_ids having role
        user_ids = [
            row.user_id
            for row in (
                self.session.query(UserRole)
                .join(Role, Role.role_id == UserRole.role_id)
                .filter(Role.role_name == role_code)
                .all()
            )
        ]
        return self.notify_users(
            user_ids=user_ids,
            type=type,
            title=title,
            body=body,
            ref_entity=ref_entity,
            ref_id=ref_id,
        )

    def notify_subscribers(
        self,
        syllabus_id: int,
        type: str,
        title: str,
        body: str,
        ref_entity: Optional[str] = "syllabus",
        ref_id: Optional[str] = None,
    ) -> int:
        user_ids = [
            s.user_id
            for s in self.session.query(Subscription).filter_by(syllabus_id=syllabus_id).all()
        ]
        return self.notify_users(
            user_ids=user_ids,
            type=type,
            title=title,
            body=body,
            ref_entity=ref_entity,
            ref_id=ref_id if ref_id is not None else str(syllabus_id),
        )

