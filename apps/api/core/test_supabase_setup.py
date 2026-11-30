from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import unquote, urlsplit

from configure_supabase import fill_password, save_connection
from django.core.exceptions import ImproperlyConfigured
from django.test import SimpleTestCase
from dotenv import dotenv_values


class SupabaseSetupTests(SimpleTestCase):
    def test_senha_com_caracteres_reservados_preserva_valor(self):
        password = "senha-local/@:#?&'% segura"
        url = fill_password(
            "postgresql://postgres.projeto:[YOUR-PASSWORD]@host.pooler.supabase.com:5432/postgres",
            password,
        )
        self.assertEqual(unquote(urlsplit(url).password), password)
        self.assertEqual(urlsplit(url).hostname, "host.pooler.supabase.com")

    def test_arquivo_preserva_opcoes_e_restringe_acesso(self):
        with TemporaryDirectory() as directory:
            path = Path(directory) / ".env"
            path.write_text("DJANGO_DEBUG=true\n# configuração local\n")
            url = "postgresql://p:senha-local@host.pooler.supabase.com:5432/postgres"
            save_connection(path, url)
            values = dotenv_values(path)
            self.assertEqual(values["DATABASE_URL"], url)
            self.assertEqual(values["DJANGO_DB_SCHEMA"], "entrelinhas")
            self.assertEqual(values["DJANGO_DEBUG"], "true")
            self.assertEqual(path.stat().st_mode & 0o777, 0o600)
            self.assertIn("# configuração local", path.read_text())

    def test_uri_invalida_nao_altera_arquivo(self):
        with TemporaryDirectory() as directory:
            path = Path(directory) / ".env"
            path.write_text("DJANGO_DEBUG=true\n")
            with self.assertRaises(ImproperlyConfigured):
                save_connection(path, "https://example.com")
            self.assertEqual(path.read_text(), "DJANGO_DEBUG=true\n")

    def test_senha_vazia_e_rejeitada(self):
        with self.assertRaises(ImproperlyConfigured):
            fill_password("postgresql://p@host.pooler.supabase.com/postgres", "")
