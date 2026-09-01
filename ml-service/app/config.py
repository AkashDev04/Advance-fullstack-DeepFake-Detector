import os
from functools import lru_cache

import torch
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    model_path: str = os.getenv("MODEL_PATH", "./models/balanced_retrained_fast_model.pt")
    default_threshold: float = 0.5
    device: str = "cuda" if torch.cuda.is_available() else "cpu"

    class Config:
        env_file = ".env"


@lru_cache
def get_settings() -> Settings:
    return Settings()
