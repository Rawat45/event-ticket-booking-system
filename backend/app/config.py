import os

JWT_SECRET = os.getenv(
    "JWT_SECRET",
    "dev-secret-key-with-at-least-32-bytes-for-hs256-signing",
)
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "1440"))
