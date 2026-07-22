# Bei Poa Traders API
Use `pwdlib[argon2]`
A production-ready FastAPI scaffold using Python 3.13+, FastAPI, SQLAlchemy 2.x async ORM, PostgreSQL, Pydantic v2, Alembic, Uvicorn, and AsyncPG.

## Architecture

The project is organized around clear application layers:

- `app/api`: versioned HTTP routers and endpoint functions.
- `app/core`: settings, logging, security helpers, and exception handlers.
- `app/database`: async engine, session factory, declarative base, and local DB initialization.
- `app/models`: SQLAlchemy ORM models only.
- `app/schemas`: Pydantic request and response models only.
- `app/repositories`: database operations only.
- `app/services`: business rules and orchestration.
- `app/middleware`: ASGI/Starlette middleware.
- `migrations`: Alembic async migration environment.
- `tests`: pytest-based test suite.

Routes intentionally stay thin. FastAPI dependencies create repositories and services, so handlers do not instantiate business objects directly. This keeps the app easy to test and extend as modules grow.

## Modern Choices

- FastAPI lifespan is used for startup and shutdown instead of deprecated startup/shutdown event decorators.
- SQLAlchemy uses `create_async_engine`, `async_sessionmaker`, typed `Mapped` columns, and `AsyncSession` throughout application code.
- Pydantic Settings centralizes environment configuration and builds the PostgreSQL async DSN from discrete variables.
- Alembic uses an async migration environment that reads the same application settings.
- Password hashing uses `pwdlib` with the recommended Argon2-based configuration.
- Models can opt into `PropertiesMixin` for a PostgreSQL `JSONB` `properties` column, useful for flexible future attributes that do not deserve first-class columns yet.

## Quick Start

```bash
python -m venv .venv
.venv\Scripts\activate
pip install -e ".[dev]"
copy .env.example .env
```

Create the PostgreSQL database named in `.env`, then run:

```bash
alembic upgrade head
uvicorn app.main:app --reload
```

The API will be available at:

- Health check: `GET http://127.0.0.1:8000/api/v1/health`
- Attendants: `POST/GET/PATCH/DELETE http://127.0.0.1:8000/api/v1/attendants`
- OpenAPI docs: `http://127.0.0.1:8000/docs`

## Configuration

Settings are loaded from environment variables and `.env` via `app/core/config.py`.

Important variables:

- `POSTGRES_HOST`
- `POSTGRES_PORT`
- `POSTGRES_DB`
- `POSTGRES_USER`
- `POSTGRES_PASSWORD`
- `POSTGRES_POOL_SIZE`
- `POSTGRES_MAX_OVERFLOW`
- `POSTGRES_POOL_TIMEOUT`
- `POSTGRES_POOL_RECYCLE`
- `BACKEND_CORS_ORIGINS`
- `LOG_LEVEL`

## Database

The app uses PostgreSQL through `postgresql+asyncpg`.

`app/database/session.py` defines:

- async engine with pool settings and `pool_pre_ping`
- `AsyncSessionLocal` via `async_sessionmaker`
- `get_db_session()` FastAPI dependency
- graceful engine disposal during shutdown

`app/database/base.py` also provides reusable model mixins:

- `UUIDPrimaryKeyMixin`
- `TimestampMixin`
- `PropertiesMixin`, which adds a mutable JSONB `properties` column with a `{}` default

`app/database/init_db.py` exists for local experiments only. Prefer Alembic migrations for real environments.

## Example Attendant Flow

Create an attendant:

```bash
curl -X POST http://127.0.0.1:8000/api/v1/attendants ^
  -H "Content-Type: application/json" ^
  -d "{\"name\":\"Jane Doe\",\"id_number\":\"12345678\",\"role\":\"cashier\"}"
```

List attendants:

```bash
curl http://127.0.0.1:8000/api/v1/attendants
```

## Migrations

Generate a new migration after model changes:

```bash
alembic revision --autogenerate -m "describe change"
alembic upgrade head
```

The initial migration creates the `attendants` table.

## Tests and Quality

```bash
pytest
ruff check .
```

The starter test verifies the versioned health endpoint without requiring a live database.
