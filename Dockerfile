# 1. Build the frontend
FROM node:22-slim AS frontend
WORKDIR /build
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# 2. Run the API and serve the built frontend
FROM python:3.13-slim
WORKDIR /app
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
COPY requirements-api.txt ./
RUN pip install --no-cache-dir -r requirements-api.txt
COPY backend/ backend/
COPY dataset/ dataset/
COPY models/best_churn_model.joblib models/
COPY --from=frontend /build/dist frontend/dist
RUN useradd --no-create-home app
USER app
EXPOSE 8000
# Hosts such as Render set PORT themselves.
CMD ["sh", "-c", "exec uvicorn backend.serve:site --host 0.0.0.0 --port ${PORT:-8000}"]
