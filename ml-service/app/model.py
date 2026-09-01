"""Model loading and preprocessing.

The trained checkpoint has a single-output sigmoid head: an output close to
1.0 means REAL, close to 0.0 means FAKE (this was verified against the
ImageFolder label ordering used at training time). This mapping must not be
swapped for a generic two-class softmax without re-verifying that ordering
against the actual training data — doing so silently would flip every
prediction.
"""

import logging
from pathlib import Path
from typing import Optional

import torch
from torch import nn
from torchvision import models, transforms
from PIL import Image

logger = logging.getLogger(__name__)

IMAGE_SIZE = (224, 224)
IMAGENET_MEAN = [0.485, 0.456, 0.406]
IMAGENET_STD = [0.229, 0.224, 0.225]


class ModelLoadError(RuntimeError):
    """Raised when the checkpoint is missing or malformed. Callers must
    surface this (e.g. as a 503 from /health or /predict) rather than
    silently returning None, which was the behavior in the original
    Streamlit prototype."""


class DeepfakeModel:
    def __init__(self, checkpoint_path: str, device: Optional[str] = None):
        self.device = torch.device(device or ("cuda" if torch.cuda.is_available() else "cpu"))
        self.checkpoint_path = Path(checkpoint_path)
        self.model, self.output_dim = self._load(self.checkpoint_path)
        self.transform = transforms.Compose(
            [
                transforms.Resize(IMAGE_SIZE),
                transforms.ToTensor(),
                transforms.Normalize(IMAGENET_MEAN, IMAGENET_STD),
            ]
        )

    def _load(self, path: Path):
        if not path.exists():
            raise ModelLoadError(
                f"Checkpoint not found at {path}. Place your trained .pt/.pth file there "
                f"or set the MODEL_PATH environment variable."
            )
        try:
            state_dict = torch.load(path, map_location=self.device)
            output_dim = state_dict["classifier.1.weight"].shape[0]
            model = models.efficientnet_b3(weights=None)
            model.classifier[1] = nn.Linear(1536, output_dim)
            model.load_state_dict(state_dict)
            model.to(self.device)
            model.eval()
            return model, output_dim
        except Exception as exc:
            logger.exception("Failed to load model checkpoint at %s", path)
            raise ModelLoadError(str(exc)) from exc

    def preprocess(self, image: Image.Image) -> torch.Tensor:
        return self.transform(image.convert("RGB")).unsqueeze(0).to(self.device)

    def forward_logits(self, tensor: torch.Tensor) -> torch.Tensor:
        return self.model(tensor)
