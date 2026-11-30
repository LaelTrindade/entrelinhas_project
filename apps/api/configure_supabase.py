"""Salva a conexão local sem exibir a senha ou colocá-la no histórico do terminal."""

import os
import sys
from getpass import getpass
from pathlib import Path
from urllib.parse import quote, unquote, urlsplit

from config.database import read_database
from django.core.exceptions import ImproperlyConfigured
from dotenv import set_key

BASE_DIR = Path(__file__).resolve().parent


def fill_password(template: str, password: str) -> str:
    """Codifica caracteres reservados da senha antes de compor a URI PostgreSQL."""
    try:
        scheme, separator, remainder = template.partition("://")
        userinfo, at, location = remainder.rpartition("@")
        username = userinfo.partition(":")[0]
        if not separator or not at or not username or not password:
            raise ValueError
        credentials = f"{quote(unquote(username), safe='')}:{quote(password, safe='')}"
        database_url = f"{scheme}://{credentials}@{location}"
        url = urlsplit(database_url)
        if not url.hostname or not url.port:
            raise ValueError
        return database_url
    except ValueError:
        raise ImproperlyConfigured("A URI de conexão ou a senha está incompleta.") from None


def save_connection(env_path: Path, database_url: str) -> None:
    read_database({"DATABASE_URL": database_url, "DJANGO_DB_SCHEMA": "entrelinhas"}, BASE_DIR)
    if env_path.is_symlink():
        raise ImproperlyConfigured("O arquivo .env deve ser um arquivo local, sem link simbólico.")
    env_path.touch(mode=0o600, exist_ok=True)
    os.chmod(env_path, 0o600)
    set_key(env_path, "DATABASE_URL", database_url)
    set_key(env_path, "DJANGO_DB_SCHEMA", "entrelinhas")
    os.chmod(env_path, 0o600)


def main() -> int:
    if not sys.stdin.isatty():
        print(
            "Execute este comando em um terminal interativo para ocultar a senha.", file=sys.stderr
        )
        return 1
    print("No Supabase, abra Connect e escolha Session pooler (porta 5432).")
    print("Cole a URI exibida. A entrada e a senha ficarão ocultas.")
    try:
        template = getpass("URI de conexão: ").strip()
        password = getpass("Senha do banco PostgreSQL: ")
        database_url = fill_password(template, password)
        save_connection(BASE_DIR / ".env", database_url)
    except (ImproperlyConfigured, OSError):
        print(
            "Não foi possível salvar. Confira a URI PostgreSQL, a senha e a permissão do .env.",
            file=sys.stderr,
        )
        return 1
    except (EOFError, KeyboardInterrupt):
        print("\nConfiguração cancelada.", file=sys.stderr)
        return 1
    print("Conexão salva em apps/api/.env, com acesso restrito ao seu usuário e fora do Git.")
    print("Execute npm run db:prepare, npm run db:migrate e npm run db:check para validar.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
