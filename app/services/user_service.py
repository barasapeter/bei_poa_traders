from uuid import UUID

from app.core.exceptions import ConflictError, NotFoundError
from app.core.security import hash_password
from app.models.user import User
from app.repositories.user_repository import UserRepository
from app.schemas.user import UserCreate, UserUpdate


class UserService:
    def __init__(self, user_repository: UserRepository) -> None:
        self.user_repository = user_repository

    async def create_user(self, payload: UserCreate) -> User:
        existing_user = await self.user_repository.get_by_email(payload.email)
        if existing_user is not None:
            raise ConflictError("A user with this email already exists.")

        user = User(
            email=payload.email,
            full_name=payload.full_name,
            hashed_password=hash_password(payload.password),
            is_active=payload.is_active,
        )
        return await self.user_repository.create(user)

    async def get_user(self, user_id: UUID) -> User:
        user = await self.user_repository.get(user_id)
        if user is None:
            raise NotFoundError("User not found.")
        return user

    async def list_users(self, *, limit: int, offset: int) -> list[User]:
        return await self.user_repository.list(limit=limit, offset=offset)

    async def update_user(self, user_id: UUID, payload: UserUpdate) -> User:
        user = await self.get_user(user_id)
        update_data = payload.model_dump(exclude_unset=True)

        if "email" in update_data and update_data["email"] != user.email:
            existing_user = await self.user_repository.get_by_email(update_data["email"])
            if existing_user is not None:
                raise ConflictError("A user with this email already exists.")

        if password := update_data.pop("password", None):
            user.hashed_password = hash_password(password)

        for field, value in update_data.items():
            setattr(user, field, value)

        return await self.user_repository.update(user)

    async def delete_user(self, user_id: UUID) -> None:
        user = await self.get_user(user_id)
        await self.user_repository.delete(user)
