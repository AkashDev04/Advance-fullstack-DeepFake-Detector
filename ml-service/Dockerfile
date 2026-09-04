FROM python:3.11-slim
WORKDIR /app

# opencv-python-headless still needs a couple of shared libs on slim Debian.
RUN apt-get update && apt-get install -y --no-install-recommends \
    libglib2.0-0 libsm6 libxext6 libxrender1 \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
# CPU-only torch build — this compose setup has no GPU/CUDA runtime configured,
# and the CPU wheels are a fraction of the size of the default CUDA ones.
RUN pip install --no-cache-dir --extra-index-url https://download.pytorch.org/whl/cpu \
    torch==2.3.1 torchvision==0.18.1 \
    && pip install --no-cache-dir -r requirements.txt

COPY app ./app
# models/ is bind-mounted at runtime (see docker-compose.yml) — a 40MB+
# checkpoint binary doesn't belong baked into an image layer.
RUN mkdir -p models

EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8000/health')" || exit 1

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
