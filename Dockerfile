# Single-service multi-stage production build for ResQ-Nova
# Builds React+Vite frontend AND serves it together with FastAPI + WebSockets + SQLite
# Compatible with Render, Railway, Fly.io, and Google Cloud Run.

FROM node:22-alpine AS frontend-build
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm install --no-audit --no-fund
COPY frontend ./
RUN npm run build

FROM python:3.12-slim
WORKDIR /app
COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt
COPY backend ./backend
COPY machine-learning ./machine-learning
COPY --from=frontend-build /app/frontend/dist ./frontend/dist

ENV APP_ENV=development \
    DEMO_MODE=true \
    DEMO_AUTH_ENABLED=true \
    DATABASE_URL=sqlite:///./resq_nova.db \
    PORT=8000

WORKDIR /app/backend
EXPOSE 8000
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
