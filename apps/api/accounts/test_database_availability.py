from unittest.mock import patch

from django.conf import settings
from django.db import InterfaceError, OperationalError
from django.test import TestCase

from .tests import account


class SessionDatabaseAvailabilityTests(TestCase):
    def test_banco_indisponivel_preserva_sessao_e_permite_nova_tentativa(self):
        profile = account("sessao-indisponivel@example.com")
        self.client.force_login(profile.user)
        cookie = self.client.cookies[settings.SESSION_COOKIE_NAME].value
        for exception in (OperationalError, InterfaceError):
            with (
                self.subTest(exception=exception.__name__),
                patch(
                    "django.contrib.sessions.backends.db.SessionStore.load",
                    side_effect=exception("Detalhe privado da conexão"),
                ),
            ):
                response = self.client.get("/api/auth/me")
                self.assertEqual(response.status_code, 503)
                self.assertEqual(response.headers["Retry-After"], "5")
                self.assertEqual(
                    response.json(),
                    {
                        "error": "Não foi possível acessar seus dados agora. "
                        "Tente novamente em instantes."
                    },
                )
                self.assertNotIn("Detalhe privado", response.content.decode())
                self.assertEqual(self.client.cookies[settings.SESSION_COOKIE_NAME].value, cookie)
        response = self.client.get("/api/auth/me")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["user"]["id"], profile.pk)
