from config.environment import LOCAL_SECRET_KEY, read_environment
from django.core.exceptions import ImproperlyConfigured
from django.test import SimpleTestCase
from django.urls import reverse


class HealthTests(SimpleTestCase):
    def test_health_responde_com_estado_da_api(self):
        response = self.client.get(reverse("health"))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok", "service": "entrelinhas-api"})

    def test_rota_desconhecida_retorna_404(self):
        response = self.client.get("/api/inexistente")
        self.assertEqual(response.status_code, 404)

    def test_health_aceita_apenas_get(self):
        for method in ("post", "put", "patch", "delete", "head"):
            with self.subTest(method=method):
                response = getattr(self.client, method)(reverse("health"))
                self.assertEqual(response.status_code, 405)
                self.assertEqual(response.headers["Allow"], "GET")


class EnvironmentTests(SimpleTestCase):
    def test_configuracao_local_padrao(self):
        debug, secret_key, allowed_hosts = read_environment({})
        self.assertTrue(debug)
        self.assertEqual(secret_key, LOCAL_SECRET_KEY)
        self.assertIn("127.0.0.1", allowed_hosts)

    def test_debug_false_rejeita_chave_local_ou_curta(self):
        for secret_key in (LOCAL_SECRET_KEY, "curta", ""):
            with self.subTest(secret_key=secret_key):
                with self.assertRaises(ImproperlyConfigured):
                    read_environment({"DJANGO_DEBUG": "false", "DJANGO_SECRET_KEY": secret_key})
        with self.assertRaises(ImproperlyConfigured):
            read_environment({"DJANGO_DEBUG": "false"})

    def test_debug_false_aceita_chave_configurada(self):
        secret_key = "chave-exclusiva-de-teste-sem-uso-real-" + "abc123XYZ!" * 4
        debug, actual_key, allowed_hosts = read_environment(
            {
                "DJANGO_DEBUG": "false",
                "DJANGO_SECRET_KEY": secret_key,
                "DJANGO_ALLOWED_HOSTS": "api.example.com",
            }
        )
        self.assertFalse(debug)
        self.assertEqual(actual_key, secret_key)
        self.assertEqual(allowed_hosts, ["api.example.com"])

    def test_configuracoes_invalidas_sao_rejeitadas(self):
        for env in (
            {"DJANGO_DEBUG": "talvez"},
            {"DJANGO_ALLOWED_HOSTS": "*"},
            {"DJANGO_ALLOWED_HOSTS": "  "},
        ):
            with self.subTest(env=env):
                with self.assertRaises(ImproperlyConfigured):
                    read_environment(env)
