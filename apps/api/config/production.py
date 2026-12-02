"""React e Django na mesma origem, atrás do proxy HTTPS do Render."""

import os

from django.core.exceptions import ImproperlyConfigured

os.environ.setdefault("DJANGO_DEBUG", "false")
if os.environ.get("RENDER_EXTERNAL_HOSTNAME"):
    os.environ.setdefault("DJANGO_ALLOWED_HOSTS", os.environ["RENDER_EXTERNAL_HOSTNAME"])

from .settings import *  # noqa: E402,F403

if DEBUG:  # noqa: F405
    raise ImproperlyConfigured("Produção exige DJANGO_DEBUG=false.")
if DATABASE_SCHEMA is None:  # noqa: F405
    raise ImproperlyConfigured("Produção exige DATABASE_URL PostgreSQL persistente.")

WEB_DIST = BASE_DIR.parent / "web" / "dist"  # noqa: F405
ROOT_URLCONF = "config.production_urls"
MIDDLEWARE.insert(1, "whitenoise.middleware.WhiteNoiseMiddleware")  # noqa: F405
WHITENOISE_ROOT = WEB_DIST
WHITENOISE_MAX_AGE = 300
STATIC_URL = "/static/"
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"},
}

# O Render termina TLS e define este cabeçalho antes de encaminhar a requisição.
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_SSL_REDIRECT = True
SECURE_HSTS_SECONDS = 31536000
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SECURE_HSTS_PRELOAD = True
CSRF_TRUSTED_ORIGINS = [f"https://{host}" for host in ALLOWED_HOSTS]  # noqa: F405
