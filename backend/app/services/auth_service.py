from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.user import User
from app.repositories.user_repository import UserRepository
from app.schemas.auth import LoginRequest, TokenResponse, UserRegisterRequest, UserResponse
from app.security import create_access_token, hash_password, verify_password


class AuthService:
    def __init__(self, db: Session):
        self.db = db
        self.repo = UserRepository(db)

    def register(self, payload: UserRegisterRequest) -> User:
        normalized_email = payload.email.lower().strip()
        if self.repo.get_by_email(normalized_email):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email already exists.",
            )
        hashed = hash_password(payload.password)
        try:
            return self.repo.create(
                name=payload.name.strip(),
                email=normalized_email,
                password_hash=hashed,
                role=payload.role,
            )
        except IntegrityError:
            self.db.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email already exists.",
            )

    def login(self, payload: LoginRequest) -> TokenResponse:
        normalized_email = payload.email.lower().strip()
        user = self.repo.get_by_email(normalized_email)
        if not user or not verify_password(payload.password, user.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password.",
            )
        token = create_access_token(user.id, user.role)
        return TokenResponse(access_token=token, user=UserResponse.model_validate(user))
