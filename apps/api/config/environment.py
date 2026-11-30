"""Validação das opções que variam entre ambientes."""

from collections.abc import Mapping

from django.core.exceptions import ImproperlyConfigured

LOCAL_SECRET_KEY = "django-insecure-entrelinhas-chave-local-apenas-para-desenvolvimento"


def read_environment(env: Mapping[str, str]) -> tuple[bool, str, list[str]]:
    raw_debug = env.get("DJANGO_DEBUG", "true").strip().lower()
    if raw_debug not in {"true", "false", "1", "0"}:
        raise ImproperlyConfigured("DJANGO_DEBUG deve ser true, false, 1 ou 0.")
    debug = raw_debug in {"true", "1"}
    secret_key = env.get("DJANGO_SECRET_KEY", LOCAL_SECRET_KEY).strip()
    if not secret_key:
        raise ImproperlyConfigured("DJANGO_SECRET_KEY não pode estar vazia.")
    if not debug and (len(secret_key) < 50 or secret_key.startswith("django-insecure-")):
        raise ImproperlyConfigured(
            "Com DEBUG=false, forneça DJANGO_SECRET_KEY aleatória, privada e com "
            "pelo menos 50 caracteres. A chave local de exemplo não pode ser usada."
        )
    allowed_hosts = [
        host.strip()
        for host in env.get("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1,[::1]").split(",")
        if host.strip()
    ]
    if not allowed_hosts or "*" in allowed_hosts:
        raise ImproperlyConfigured(
            "DJANGO_ALLOWED_HOSTS deve listar os hosts permitidos, sem curinga."
        )
    return debug, secret_key, allowed_hosts
