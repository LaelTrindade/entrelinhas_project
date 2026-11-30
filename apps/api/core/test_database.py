from pathlib import Path

from config.database import read_database
from django.core.exceptions import ImproperlyConfigured
from django.test import SimpleTestCase


class DatabaseConfigurationTests(SimpleTestCase):
    base_dir = Path("/app/api")
    remote_url = (
        "postgresql://postgres.exemplo:senha@aws-0-region.pooler.supabase.com:5432/postgres"
    )

    def configure(self, **env):
        return read_database(env, self.base_dir)

    def test_sqlite_sem_url_respeita_caminho_local(self):
        database, schema = self.configure()
        self.assertEqual(database["ENGINE"], "django.db.backends.sqlite3")
        self.assertEqual(database["NAME"], "/app/api/db.sqlite3")
        self.assertIsNone(schema)
        database, _ = self.configure(DATABASE_URL="", DJANGO_DB_PATH="/tmp/teste.sqlite3")
        self.assertEqual(database["NAME"], "/tmp/teste.sqlite3")

    def test_postgresql_usa_schema_privado_tls_e_timeout(self):
        database, schema = self.configure(
            DATABASE_URL=self.remote_url, DJANGO_DB_PATH="/tmp/nao-usar.sqlite3"
        )
        self.assertEqual(database["ENGINE"], "django.db.backends.postgresql")
        self.assertEqual(database["NAME"], "postgres")
        self.assertEqual(database["USER"], "postgres.exemplo")
        self.assertEqual(database["PORT"], 5432)
        self.assertEqual(schema, "entrelinhas")
        self.assertEqual(database["OPTIONS"]["options"], "-c search_path=entrelinhas")
        self.assertEqual(database["OPTIONS"]["sslmode"], "require")
        self.assertEqual(database["OPTIONS"]["connect_timeout"], 10)
        self.assertTrue(database["CONN_HEALTH_CHECKS"])

    def test_pool_limita_conexoes_e_devolve_ao_fim_da_requisicao(self):
        database, _ = self.configure(DATABASE_URL=self.remote_url)
        self.assertEqual(database["CONN_MAX_AGE"], 0)
        self.assertEqual(
            database["OPTIONS"]["pool"],
            {"min_size": 0, "max_size": 4, "timeout": 5, "max_idle": 30},
        )
        database, _ = self.configure(DATABASE_URL=self.remote_url, DJANGO_DB_POOL_MAX_SIZE="2")
        self.assertEqual(database["OPTIONS"]["pool"]["max_size"], 2)

    def test_tamanho_invalido_do_pool_e_rejeitado(self):
        for value in ("", "zero", "0", "-1", "1.5", "51"):
            with self.subTest(value=value), self.assertRaises(ImproperlyConfigured):
                self.configure(DATABASE_URL=self.remote_url, DJANGO_DB_POOL_MAX_SIZE=value)

    def test_decodifica_senha_sem_alterar_seus_caracteres(self):
        database, _ = self.configure(
            DATABASE_URL="postgres://usuario:p%40ss%3A%2F%23%25%20word@db.example.com/banco"
        )
        self.assertEqual(database["PASSWORD"], "p@ss:/#% word")

    def test_schema_customizado_nao_inclui_public_no_search_path(self):
        database, schema = self.configure(
            DATABASE_URL=self.remote_url, DJANGO_DB_SCHEMA="entrelinhas_homologacao"
        )
        self.assertEqual(schema, "entrelinhas_homologacao")
        self.assertEqual(database["OPTIONS"]["options"], "-c search_path=entrelinhas_homologacao")

    def test_schema_public_e_ssl_desligado_somente_em_loopback(self):
        for host in ("localhost", "127.0.0.1", "[::1]"):
            with self.subTest(host=host):
                database, schema = self.configure(
                    DATABASE_URL=f"postgresql://usuario:senha@{host}/teste?sslmode=disable",
                    DJANGO_DB_SCHEMA="public",
                )
                self.assertEqual(schema, "public")
                self.assertEqual(database["OPTIONS"]["sslmode"], "disable")
        with self.assertRaises(ImproperlyConfigured):
            self.configure(DATABASE_URL=self.remote_url, DJANGO_DB_SCHEMA="public")
        with self.assertRaises(ImproperlyConfigured):
            self.configure(DATABASE_URL=self.remote_url + "?sslmode=disable")

    def test_tls_verificado_preserva_certificado(self):
        database, _ = self.configure(
            DATABASE_URL=self.remote_url + "?sslmode=verify-full&sslrootcert=%2Ftmp%2Fca.crt"
        )
        self.assertEqual(database["OPTIONS"]["sslmode"], "verify-full")
        self.assertEqual(database["OPTIONS"]["sslrootcert"], "/tmp/ca.crt")

    def test_rejeita_fallback_de_tls_remoto(self):
        for mode in ("disable", "prefer", "allow", "invalido"):
            with self.subTest(mode=mode), self.assertRaises(ImproperlyConfigured):
                self.configure(DATABASE_URL=self.remote_url + f"?sslmode={mode}")

    def test_rejeita_transaction_pooler_supabase(self):
        with self.assertRaisesMessage(ImproperlyConfigured, "Session pooler"):
            self.configure(DATABASE_URL=self.remote_url.replace(":5432/", ":6543/"))

    def test_rejeita_schemas_reservados_e_injecao_de_options(self):
        for schema in (
            "",
            "auth",
            "storage",
            "information_schema",
            "pg_catalog",
            "a" * 64,
            "entrelinhas,public",
            "entrelinhas -c log_statement=all",
            'schema"',
        ):
            with self.subTest(schema=schema), self.assertRaises(ImproperlyConfigured):
                self.configure(DATABASE_URL=self.remote_url, DJANGO_DB_SCHEMA=schema)
        with self.assertRaises(ImproperlyConfigured):
            self.configure(DATABASE_URL=self.remote_url + "?options=-c%20search_path%3Dpublic")

    def test_rejeita_urls_incompletas_e_portas_invalidas(self):
        urls = (
            "sqlite:///banco.sqlite3",
            "postgresql:///postgres",
            "postgresql://usuario:senha@host/",
            "postgresql://host/banco",
            "postgresql://usuario@host/banco",
            "postgresql://usuario:senha@host:abc/banco",
            "postgresql://usuario:senha@host:0/banco",
            "postgresql://usuario:senha@host:65536/banco",
            "postgresql://usuario:senha@host,other/banco",
        )
        for url in urls:
            with self.subTest(url=url), self.assertRaises(ImproperlyConfigured):
                self.configure(DATABASE_URL=url)

    def test_erros_de_parser_nao_expoem_senha_ou_url(self):
        secret = "segredo-que-nao-pode-sair-em-erros"
        url = f"postgresql://usuario:{secret}@host/banco?parametro_invalido={secret}"
        with self.assertRaises(ImproperlyConfigured) as raised:
            self.configure(DATABASE_URL=url)
        self.assertNotIn(secret, str(raised.exception))
        self.assertNotIn(url, str(raised.exception))
        self.assertTrue(raised.exception.__suppress_context__)
