from io import StringIO
from unittest import skipUnless
from unittest.mock import patch
from uuid import uuid4

from django.core.management import call_command
from django.core.management.base import CommandError
from django.db import OperationalError, connection
from django.test import TestCase, override_settings


class DatabaseCommandTests(TestCase):
    def test_check_confirma_migrations_aplicadas(self):
        output = StringIO()
        call_command("check_database", stdout=output)
        self.assertIn("conexão válida e migrations atualizadas", output.getvalue())

    def test_check_informa_migrations_pendentes(self):
        with patch(
            "core.management.commands.check_database.MigrationExecutor.migration_plan",
            return_value=[object()],
        ):
            with self.assertRaisesMessage(CommandError, "1 migrations pendentes"):
                call_command("check_database", stdout=StringIO())

    def test_erro_de_conexao_nao_expoe_credenciais(self):
        with patch.object(connection, "cursor", side_effect=OperationalError("senha-confidencial")):
            for command in ("check_database", "prepare_database"):
                if command == "prepare_database" and connection.vendor == "sqlite":
                    continue
                with self.subTest(command=command), self.assertRaises(CommandError) as error:
                    call_command(command, stdout=StringIO())
                self.assertNotIn("senha-confidencial", str(error.exception))

    @skipUnless(connection.vendor == "sqlite", "Verificação específica de SQLite")
    def test_prepare_sqlite_nao_executa_sql(self):
        output = StringIO()
        with self.assertNumQueries(0):
            call_command("prepare_database", stdout=output)
        self.assertIn("nenhuma preparação", output.getvalue())


@skipUnless(connection.vendor == "postgresql", "Executado no job PostgreSQL")
class PostgreSQLCommandTests(TestCase):
    def test_prepare_cria_schema_sem_acesso_publico_e_pode_repetir(self):
        schema = f"entrelinhas_test_{uuid4().hex}"
        with connection.cursor() as cursor:
            cursor.execute(f"SET LOCAL search_path TO {connection.ops.quote_name(schema)}")
        with override_settings(DATABASE_SCHEMA=schema):
            call_command("prepare_database", stdout=StringIO())
            call_command("prepare_database", stdout=StringIO())
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT count(*) FROM pg_namespace n, "
                "LATERAL aclexplode(COALESCE(n.nspacl, acldefault('n', n.nspowner))) acl "
                "WHERE n.nspname = %s AND acl.grantee = 0",
                [schema],
            )
            self.assertEqual(cursor.fetchone()[0], 0)
            cursor.execute("SELECT count(*) FROM pg_namespace WHERE nspname = %s", [schema])
            self.assertEqual(cursor.fetchone()[0], 1)

    def test_prepare_recusa_search_path_diferente_e_reverte_criacao(self):
        schema = f"entrelinhas_test_{uuid4().hex}"
        with override_settings(DATABASE_SCHEMA=schema):
            with self.assertRaisesMessage(CommandError, "não ativou o schema configurado"):
                call_command("prepare_database", stdout=StringIO())
        with connection.cursor() as cursor:
            cursor.execute("SELECT count(*) FROM pg_namespace WHERE nspname = %s", [schema])
            self.assertEqual(cursor.fetchone()[0], 0)

    def test_prepare_nao_altera_schemas_da_plataforma(self):
        for schema in ("public", "auth", "storage", "information_schema"):
            with self.subTest(schema=schema), override_settings(DATABASE_SCHEMA=schema):
                with self.assertRaisesMessage(CommandError, "schema privado"):
                    call_command("prepare_database", stdout=StringIO())

    def test_check_identifica_schema_diferente(self):
        with override_settings(DATABASE_SCHEMA="schema_ausente"):
            with self.assertRaisesMessage(CommandError, "schema configurado não está ativo"):
                call_command("check_database", stdout=StringIO())
