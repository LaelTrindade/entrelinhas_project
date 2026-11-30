from django.test import RequestFactory, SimpleTestCase, override_settings
from django.views.debug import ExceptionReporter, get_exception_reporter_filter


class DatabaseErrorReportingTests(SimpleTestCase):
    def test_relatorio_nao_expoe_uri_do_ambiente_wsgi(self):
        request = RequestFactory().get("/api/health")
        request.META["DATABASE_URL"] = (
            "postgresql://usuario:senha-confidencial-do-banco@db.example.com/postgres"
        )
        for debug in (True, False):
            with self.subTest(debug=debug), override_settings(DEBUG=debug):
                reporter = ExceptionReporter(
                    request, RuntimeError, RuntimeError("Falha simulada"), None
                )
                for output in (reporter.get_traceback_text(), reporter.get_traceback_html()):
                    self.assertIn("DATABASE_URL", output)
                    self.assertNotIn("senha-confidencial-do-banco", output)
                    self.assertNotIn("db.example.com", output)

    def test_preserva_mascaras_padrao_e_metadados_uteis(self):
        request = RequestFactory().get("/api/health")
        request.META.update(
            DATABASE_URL="postgresql://usuario:segredo@db.example.com/postgres",
            HTTP_AUTHORIZATION="Bearer token-confidencial",
            HTTP_COOKIE="sessionid=sessao-confidencial",
        )
        filtered = get_exception_reporter_filter(request).get_safe_request_meta(request)
        self.assertEqual(filtered["PATH_INFO"], "/api/health")
        for key in ("DATABASE_URL", "HTTP_AUTHORIZATION", "HTTP_COOKIE"):
            with self.subTest(key=key):
                self.assertEqual(filtered[key], "********************")
