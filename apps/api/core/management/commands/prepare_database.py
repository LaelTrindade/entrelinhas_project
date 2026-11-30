"""Prepara somente o schema usado pela aplicação, antes das migrations."""

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import DatabaseError, connection, transaction


class Command(BaseCommand):
    help = "Cria e restringe o schema privado do Django no PostgreSQL."
    requires_system_checks = []

    def handle(self, *args, **options):
        if connection.vendor == "sqlite":
            self.stdout.write("SQLite local: nenhuma preparação de schema necessária.")
            return

        schema = settings.DATABASE_SCHEMA
        if not schema or schema in {"public", "auth", "storage", "information_schema"}:
            raise CommandError("A preparação exige um schema privado da aplicação.")

        quoted_schema = connection.ops.quote_name(schema)
        try:
            with transaction.atomic(), connection.cursor() as cursor:
                cursor.execute(f"CREATE SCHEMA IF NOT EXISTS {quoted_schema}")
                cursor.execute("SELECT current_schema()")
                if cursor.fetchone()[0] != schema:
                    raise CommandError(
                        "A conexão não ativou o schema configurado. Confira o search_path "
                        "e use conexão direta ou Session pooler antes das migrations."
                    )
                cursor.execute(f"REVOKE ALL ON SCHEMA {quoted_schema} FROM PUBLIC")
                cursor.execute(
                    "SELECT rolname FROM pg_roles WHERE rolname IN (%s, %s, %s)",
                    ["anon", "authenticated", "service_role"],
                )
                for (role,) in cursor.fetchall():
                    quoted_role = connection.ops.quote_name(role)
                    cursor.execute(f"REVOKE ALL ON SCHEMA {quoted_schema} FROM {quoted_role}")
        except DatabaseError:
            raise CommandError(
                "Não foi possível preparar o schema. Confira a conexão e a permissão "
                "de criar ou administrar o schema configurado."
            ) from None

        self.stdout.write(self.style.SUCCESS(f"Schema {schema} preparado para as migrations."))
