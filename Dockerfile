FROM node:24-bookworm-slim AS web
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/package.json
RUN npm ci
COPY apps/web apps/web
RUN npm run build

FROM python:3.12-slim-bookworm
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    DJANGO_SETTINGS_MODULE=config.production
WORKDIR /app
COPY requirements-prod.txt ./
RUN pip install --no-cache-dir -r requirements-prod.txt
COPY apps/api apps/api
COPY --from=web /app/apps/web/dist apps/web/dist
COPY scripts/render-start.sh scripts/render-start.sh
# Coleta arquivos do admin sem conectar ao banco ou incluir segredos no build.
RUN DJANGO_SETTINGS_MODULE=config.settings DJANGO_DEBUG=true DATABASE_URL='' \
    python apps/api/manage.py collectstatic --noinput
RUN useradd --create-home appuser && chown -R appuser:appuser /app
USER appuser
CMD ["sh", "scripts/render-start.sh"]
