from functools import lru_cache

from .config import get_settings
from .model import DeepfakeModel


@lru_cache
def get_model() -> DeepfakeModel:
    settings = get_settings()
    return DeepfakeModel(checkpoint_path=settings.model_path)
