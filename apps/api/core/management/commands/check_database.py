"""Verifica a conexão e as migrations sem alterar o banco."""

from config.database import is_loopback
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import DatabaseError, connection
from django.db.migrations.executor import MigrationExecutor


class Command(BaseCommand):
    help = "Valida conexão, schema, TLS remoto e migrations pendentes sem escrever dados."
    requires_system_checks = []

    def handle(self, *args, **options):
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
                cursor.fetchone()
                if connection.vendor == "postgresql":
                    cursor.execute("SELECT current_schema()")
                    schema = cursor.fetchone()[0]
                    if schema != settings.DATABASE_SCHEMA:
                        raise CommandError(
                            "O schema configurado não está ativo. Execute prepare_database "
                            "antes de aplicar as migrations."
                        )
                    if (
                        not is_loopback(connection.settings_dict["HOST"])
                        and not connection.connection.pgconn.ssl_in_use
                    ):
                        raise CommandError("A conexão remota com PostgreSQL precisa usar TLS.")

            executor = MigrationExecutor(connection)
            pending = executor.migration_plan(executor.loader.graph.leaf_nodes())
        except DatabaseError:
            raise CommandError(
                "Não foi possível verificar o banco. Confira a configuração local, "
                "a conectividade e as permissões do usuário do banco."
            ) from None

        if pending:
            raise CommandError(
                f"Conexão estabelecida, mas existem {len(pending)} migrations pendentes. "
                "Execute migrate e repita a verificação."
            )

        backend = "PostgreSQL" if connection.vendor == "postgresql" else "SQLite"
        self.stdout.write(
            self.style.SUCCESS(f"{backend}: conexão válida e migrations atualizadas.")
        )
