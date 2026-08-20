"""Shared schema types."""

from datetime import datetime
from typing import Annotated

from pydantic import AfterValidator

from app.core.timezone import as_eat

EastAfricaDateTime = Annotated[datetime, AfterValidator(as_eat)]
