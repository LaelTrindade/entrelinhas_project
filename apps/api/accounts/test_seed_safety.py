from io import StringIO
from types import SimpleNamespace
from unittest.mock import patch

from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase, override_settings

from accounts.models import Profile


class DemoSeedSafetyTests(TestCase):
    @override_settings(DEBUG=False)
    def test_producao_recusa_demonstracao_sem_consultar_banco(self):
        with self.assertNumQueries(0):
            with self.assertRaisesMessage(CommandError, "desenvolvimento"):
                call_command("seed_demo", stdout=StringIO())

    @override_settings(DEBUG=True)
    def test_banco_remoto_recusa_demonstracao_antes_de_abrir_transacao(self):
        for host in ("aws-1-us-east-1.pooler.supabase.com", "10.0.0.1", "db.example.com"):
            remote_connection = SimpleNamespace(vendor="postgresql", settings_dict={"HOST": host})
            with (
                self.subTest(host=host),
                patch("accounts.management.commands.seed_demo.connection", remote_connection),
                self.assertNumQueries(0),
                self.assertRaisesMessage(CommandError, "Bancos remotos"),
            ):
                call_command("seed_demo", stdout=StringIO())

    @override_settings(DEBUG=True)
    def test_demonstracao_local_e_idempotente_e_preserva_senhas(self):
        output = StringIO()
        call_command("seed_demo", stdout=output)
        self.assertIn("7 contas criadas", output.getvalue())
        self.assertEqual(Profile.objects.count(), 7)

        user = Profile.objects.get(pk="student-1").user
        user.set_password("SenhaAlterada!2026")
        user.save(update_fields=["password"])
        output = StringIO()
        call_command("seed_demo", stdout=output)
        self.assertIn("0 contas criadas", output.getvalue())
        self.assertEqual(Profile.objects.count(), 7)
        user.refresh_from_db()
        self.assertTrue(user.check_password("SenhaAlterada!2026"))
