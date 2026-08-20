"""Application package for the Bei Poa Traders API."""

from pathlib import Path

from fastapi.templating import Jinja2Templates

from app.core.timezone import as_eat

templates = Jinja2Templates(directory=Path(__file__).parent / "templates")
templates.env.filters["eat"] = as_eat
