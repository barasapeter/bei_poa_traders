"""Application-wide East African time helpers."""

from datetime import datetime
from zoneinfo import ZoneInfo

EAST_AFRICA_TIMEZONE_NAME = "Africa/Nairobi"
EAST_AFRICA_TIMEZONE = ZoneInfo(EAST_AFRICA_TIMEZONE_NAME)


def now_eat() -> datetime:
    """Return the current timezone-aware date and time in East Africa."""
    return datetime.now(EAST_AFRICA_TIMEZONE)


def as_eat(value: datetime) -> datetime:
    """Normalize an aware datetime to East African time.

    Legacy naive values are treated as East African local time because that is
    the application's canonical timezone.
    """
    if value.tzinfo is None:
        return value.replace(tzinfo=EAST_AFRICA_TIMEZONE)
    return value.astimezone(EAST_AFRICA_TIMEZONE)
