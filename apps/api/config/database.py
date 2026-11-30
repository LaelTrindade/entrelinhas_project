"""Seleção e validação do banco, sem expor credenciais em mensagens de erro."""

import ipaddress
import re
from collections.abc import Mapping
from pathlib import Path
from typing import Any

from django.core.exceptions import ImproperlyConfigured
from psycopg import ProgrammingError
from psycopg.conninfo import conninfo_to_dict

PRIVATE_SCHEMA = "entrelinhas"
CONNECTION_FIELDS = {"host", "port", "dbname", "user", "password", "sslmode", "sslrootcert"}
RESERVED_SCHEMAS = {
    "auth",
    "extensions",
    "graphql",
    "graphql_public",
    "information_schema",
    "realtime",
    "storage",
    "supabase_functions",
    "supabase_migrations",
    "vault",
}


def is_loopback(host: str) -> bool:
    if host == "localhost":
        return True
    try:
        return ipaddress.ip_address(host).is_loopback
    except ValueError:
        return False


def read_database(env: Mapping[str, str], base_dir: Path) -> tuple[dict[str, Any], str | None]:
    """Retorna a configuração Django e o schema PostgreSQL, quando aplicável."""
    url = env.get("DATABASE_URL", "").strip()
    if not url:
        return {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": env.get("DJANGO_DB_PATH") or str(base_dir / "db.sqlite3"),
            # Reserva a escrita no início da transação, evitando disputa ao salvar.
            "OPTIONS": {"transaction_mode": "IMMEDIATE"},
        }, None

    if not url.startswith(("postgres://", "postgresql://")):
        raise ImproperlyConfigured("DATABASE_URL deve ser uma URL PostgreSQL válida.")
    try:
        values = conninfo_to_dict(url)
    except (ProgrammingError, ValueError):
        raise ImproperlyConfigured("DATABASE_URL deve ser uma URL PostgreSQL válida.") from None
    if set(values) - CONNECTION_FIELDS:
        raise ImproperlyConfigured(
            "DATABASE_URL aceita apenas host, porta, banco, usuário, senha, sslmode e sslrootcert."
        )

    host = str(values.get("host", "")).lower()
    if not host or any(character in host for character in "/, \t\r\n"):
        raise ImproperlyConfigured("DATABASE_URL deve informar um único host PostgreSQL.")
    local = is_loopback(host)
    if not values.get("dbname") or not values.get("user"):
        raise ImproperlyConfigured("DATABASE_URL deve informar banco e usuário.")
    if not local and not values.get("password"):
        raise ImproperlyConfigured("DATABASE_URL deve incluir a senha do banco remoto.")
    try:
        port = int(str(values.get("port", "5432")))
        if not 1 <= port <= 65535:
            raise ValueError
    except ValueError:
        raise ImproperlyConfigured("DATABASE_URL contém uma porta inválida.") from None
    if host.endswith(".supabase.com") and port == 6543:
        raise ImproperlyConfigured(
            "Use o Session pooler do Supabase na porta 5432; o Transaction pooler não é suportado."
        )

    schema = env.get("DJANGO_DB_SCHEMA", PRIVATE_SCHEMA).strip()
    if (
        not re.fullmatch(r"[a-z_][a-z0-9_]{0,62}", schema)
        or schema.startswith("pg_")
        or schema in RESERVED_SCHEMAS
        or (schema == "public" and not local)
    ):
        raise ImproperlyConfigured(
            "DJANGO_DB_SCHEMA deve nomear um schema privado, com letras minúsculas, "
            "números e sublinhados, com até 63 caracteres. public é permitido apenas em loopback."
        )

    sslmode = str(values.get("sslmode", "require"))
    if sslmode not in {"require", "verify-ca", "verify-full"} and not (
        local and sslmode == "disable"
    ):
        raise ImproperlyConfigured(
            "Conexões remotas exigem sslmode=require, verify-ca ou verify-full. "
            "sslmode=disable é permitido apenas em loopback."
        )
    try:
        pool_size = int(env.get("DJANGO_DB_POOL_MAX_SIZE", "4"))
        if not 1 <= pool_size <= 50:
            raise ValueError
    except ValueError:
        raise ImproperlyConfigured(
            "DJANGO_DB_POOL_MAX_SIZE deve ser um inteiro entre 1 e 50."
        ) from None
    options: dict[str, Any] = {
        "sslmode": sslmode,
        "connect_timeout": 10,
        "options": f"-c search_path={schema}",
        "application_name": "entrelinhas-api",
        "prepare_threshold": None,
        "pool": {"min_size": 0, "max_size": pool_size, "timeout": 5, "max_idle": 30},
    }
    if values.get("sslrootcert"):
        options["sslrootcert"] = values["sslrootcert"]
    return {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": values["dbname"],
        "USER": values["user"],
        "PASSWORD": values.get("password", ""),
        "HOST": host,
        "PORT": port,
        # Devolve a conexão ao pool ao terminar cada requisição, inclusive com HTTP keep-alive.
        "CONN_MAX_AGE": 0,
        "CONN_HEALTH_CHECKS": True,
        "DISABLE_SERVER_SIDE_CURSORS": True,
        "OPTIONS": options,
    }, schema
