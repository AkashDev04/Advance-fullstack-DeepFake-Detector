import os
from functools import lru_cache

import torch
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_path: str = os.getenv("MODEL_PATH", "./models/balanced_retrained_fast_model.pt")
    default_threshold: float = 0.5
    device: str = "cuda" if torch.cuda.is_available() else "cpu"

    # pydantic reserves the "model_" prefix for its own namespace by default;
    # model_path is our own field, not a pydantic internal, so this silences
    # a spurious UserWarning without renaming a perfectly good field name.
    model_config = SettingsConfigDict(env_file=".env", protected_namespaces=())


@lru_cache
def get_settings() -> Settings:
    return Settings()
