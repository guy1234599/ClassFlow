FROM python:3.12-slim
WORKDIR /app
ENV PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1 CLASSFLOW_HEAD_MODEL_PATH=/models/v8s-head.pt
RUN apt-get update && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 && rm -rf /var/lib/apt/lists/*
COPY server/requirements.txt ./server/requirements.txt
RUN pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu && pip install -r server/requirements.txt
COPY server ./server
RUN useradd --create-home appuser && mkdir -p /models && chown appuser:appuser /models
USER appuser
EXPOSE 8000
CMD ["sh", "-c", "exec uvicorn server.hosted_ai:app --host 0.0.0.0 --port ${PORT:-8000}"]
