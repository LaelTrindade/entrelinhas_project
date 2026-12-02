"""Regressões que impediriam abrir páginas diretamente no deploy."""

from pathlib import Path
from tempfile import TemporaryDirectory

from django.test import SimpleTestCase, override_settings


@override_settings(ROOT_URLCONF="config.production_urls")
class ProductionRoutesTests(SimpleTestCase):
    def test_paginas_servem_frontend_sem_cache(self):
        with TemporaryDirectory() as directory:
            Path(directory, "index.html").write_text('<div id="root">Entrelinhas</div>')
            with self.settings(WEB_DIST=Path(directory)):
                for path in (
                    "/",
                    "/login",
                    "/cadastro",
                    "/aluno/dashboard",
                    "/professor/redacoes/1",
                ):
                    with self.subTest(path=path):
                        response = self.client.get(path)
                        self.assertEqual(response.status_code, 200)
                        self.assertIn(b"Entrelinhas", b"".join(response.streaming_content))
                        self.assertIn("no-store", response.headers["Cache-Control"])

    def test_api_e_arquivos_ausentes_nao_retornam_html_do_react(self):
        for path in ("/api/inexistente", "/assets/inexistente.js", "/.env", "/aluno/arquivo.js"):
            with self.subTest(path=path):
                self.assertEqual(self.client.get(path).status_code, 404)

    def test_post_em_pagina_nao_e_aceito(self):
        self.assertEqual(self.client.post("/login").status_code, 405)
